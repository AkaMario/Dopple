// Lector mínimo de .eml para el corpus: cabeceras con palabras codificadas
// (RFC 2047), cuerpo text/html o text/plain (también dentro de un
// multipart/alternative), y enlaces del HTML. No pretende ser un parser MIME
// completo: solo lo necesario para convertir el corpus en EmailEnvelope.

import type { EmailEnvelope, EmailLink } from "@doppel/core";

export interface ParsedEml {
  headers: Map<string, string[]>;
  envelope: EmailEnvelope;
}

function decodeBytes(bytes: Uint8Array, charset: string): string {
  try {
    return new TextDecoder(charset.toLowerCase()).decode(bytes);
  } catch {
    return new TextDecoder("utf-8").decode(bytes);
  }
}

function qpToBytes(s: string, header: boolean): Uint8Array {
  const out: number[] = [];
  const src = header ? s.replace(/_/g, " ") : s.replace(/=\r?\n/g, "");
  for (let i = 0; i < src.length; i++) {
    if (src[i] === "=" && /^[0-9A-F]{2}$/i.test(src.slice(i + 1, i + 3))) {
      out.push(Number.parseInt(src.slice(i + 1, i + 3), 16));
      i += 2;
    } else {
      out.push(...new TextEncoder().encode(src[i]!));
    }
  }
  return new Uint8Array(out);
}

/** Decodifica =?charset?B|Q?...?= en una cabecera. */
export function decodeEncodedWords(value: string): string {
  return value
    .replace(/(=\?[^?]+\?[BbQq]\?[^?]*\?=)\s+(?==\?)/g, "$1")
    .replace(/=\?([^?]+)\?([BbQq])\?([^?]*)\?=/g, (_, charset: string, enc: string, data: string) => {
      const bytes = enc.toUpperCase() === "B" ? Uint8Array.from(Buffer.from(data, "base64")) : qpToBytes(data, true);
      return decodeBytes(bytes, charset);
    });
}

function splitHeaders(raw: string): { headers: Map<string, string[]>; body: string } {
  const sep = raw.search(/\r?\n\r?\n/);
  const head = sep < 0 ? raw : raw.slice(0, sep);
  const body = sep < 0 ? "" : raw.slice(sep).replace(/^\r?\n\r?\n/, "");
  const headers = new Map<string, string[]>();
  for (const line of head.replace(/\r?\n[ \t]+/g, " ").split(/\r?\n/)) {
    const i = line.indexOf(":");
    if (i <= 0) continue;
    const name = line.slice(0, i).trim().toLowerCase();
    const list = headers.get(name) ?? [];
    list.push(line.slice(i + 1).trim());
    headers.set(name, list);
  }
  return { headers, body };
}

function param(contentType: string, name: string): string | undefined {
  const m = new RegExp(`${name}\\s*=\\s*"?([^";]+)"?`, "i").exec(contentType);
  return m?.[1];
}

function decodeBody(body: string, headers: Map<string, string[]>): string {
  const cte = (headers.get("content-transfer-encoding")?.[0] ?? "").toLowerCase();
  const charset = param(headers.get("content-type")?.[0] ?? "", "charset") ?? "utf-8";
  if (cte === "base64") return decodeBytes(Uint8Array.from(Buffer.from(body.replace(/\s+/g, ""), "base64")), charset);
  if (cte === "quoted-printable") return decodeBytes(qpToBytes(body, false), charset);
  return body;
}

/** Devuelve { html, text } del cuerpo, recorriendo multipart si hace falta. */
function extractBodies(body: string, headers: Map<string, string[]>): { html: string; text: string } {
  const ct = headers.get("content-type")?.[0] ?? "text/plain";
  if (/^multipart\//i.test(ct)) {
    const boundary = param(ct, "boundary");
    if (!boundary) return { html: "", text: "" };
    const out = { html: "", text: "" };
    for (const part of body.split(`--${boundary}`).slice(1)) {
      if (part.startsWith("--")) break;
      const p = splitHeaders(part.replace(/^\r?\n/, ""));
      const sub = extractBodies(p.body, p.headers);
      out.html ||= sub.html;
      out.text ||= sub.text;
    }
    return out;
  }
  const decoded = decodeBody(body, headers);
  return /text\/html/i.test(ct) ? { html: decoded, text: "" } : { html: "", text: decoded };
}

const ENTITIES: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " " };

export function decodeEntities(s: string): string {
  return s.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (m, e: string) => {
    if (e[0] === "#") {
      const cp = e[1]?.toLowerCase() === "x" ? Number.parseInt(e.slice(2), 16) : Number.parseInt(e.slice(1), 10);
      return Number.isFinite(cp) && cp <= 0x10ffff ? String.fromCodePoint(cp) : m;
    }
    return ENTITIES[e.toLowerCase()] ?? m;
  });
}

export function extractLinks(html: string): EmailLink[] {
  const links: EmailLink[] = [];
  const re = /<a\b([^>]*)>([\s\S]*?)<\/a>/gi;
  for (const m of html.matchAll(re)) {
    const href = /\bhref\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/i.exec(m[1]!);
    if (!href) continue;
    const inner = m[2]!;
    const alt = [...inner.matchAll(/\balt\s*=\s*"([^"]*)"/gi)].map((a) => a[1]).join(" ");
    const text = decodeEntities(inner.replace(/<[^>]+>/g, "")).replace(/\s+/g, " ").trim() || decodeEntities(alt);
    links.push({ text, href: decodeEntities(href[1] ?? href[2] ?? href[3] ?? "") });
  }
  return links;
}

/** «Nombre» <dir@dominio> → { name, address }. */
export function parseAddress(value: string): { name: string; address: string } {
  const decoded = decodeEncodedWords(value).trim();
  const m = /^(.*?)<([^>]+)>\s*$/.exec(decoded);
  if (!m) return { name: "", address: decoded };
  const name = m[1]!.trim().replace(/^"(.*)"$/, "$1").replace(/\\(.)/g, "$1");
  return { name, address: m[2]!.trim() };
}

function splitAddressList(value: string): string[] {
  // Separa por comas que no estén entre comillas ni dentro de <>.
  const out: string[] = [];
  let cur = "";
  let quoted = false;
  let angle = false;
  for (const ch of value) {
    if (ch === '"') quoted = !quoted;
    if (ch === "<") angle = true;
    if (ch === ">") angle = false;
    if (ch === "," && !quoted && !angle) {
      out.push(cur);
      cur = "";
    } else cur += ch;
  }
  if (cur.trim()) out.push(cur);
  return out;
}

export function parseEml(raw: string): ParsedEml {
  const { headers, body } = splitHeaders(raw);
  const from = parseAddress(headers.get("from")?.[0] ?? "");
  const replyTo = (headers.get("reply-to") ?? []).flatMap(splitAddressList).map((a) => parseAddress(a).address).filter(Boolean);
  const auth = headers.get("authentication-results")?.join("; ");
  const { html } = extractBodies(body, headers);
  return {
    headers,
    envelope: {
      version: 1,
      from: { displayName: from.name, address: from.address },
      ...(replyTo.length ? { replyTo } : {}),
      ...(auth ? { authResults: auth } : {}),
      links: extractLinks(html),
    },
  };
}
