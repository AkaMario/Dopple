// Evidencia de que un dominio pertenece a una organización, sin depender de lo
// que diga el propio dominio: certificados emitidos por una CA que validó a la
// empresa (VMC de BIMI, o TLS con organización: OV/EV) y DNS.
// Solo para mantenimiento: la extensión no hace nada de esto.

import { resolveMx, resolveNs, resolveTxt, resolve4 } from "node:dns/promises";
import { X509Certificate } from "node:crypto";
import { connect } from "node:tls";

export interface CertInfo {
  org: string | undefined;
  /** Dominios (SAN) del certificado. */
  names: string[];
  issuer: string;
}

const txt = async (host: string) => {
  try {
    return (await resolveTxt(host)).map((p) => p.join(""));
  } catch {
    return [];
  }
};

/** ¿Existe el dominio? (tiene NS, A o MX). */
export async function exists(domain: string): Promise<boolean> {
  const ok = await Promise.allSettled([resolveNs(domain), resolve4(domain), resolveMx(domain)]);
  return ok.some((r) => r.status === "fulfilled" && r.value.length > 0);
}

export async function mx(domain: string): Promise<string[]> {
  try {
    return (await resolveMx(domain)).map((m) => m.exchange.toLowerCase());
  } catch {
    return [];
  }
}

export async function dmarc(domain: string): Promise<string | undefined> {
  return (await txt(`_dmarc.${domain}`)).find((t) => /^v=DMARC1/i.test(t));
}

export async function spf(domain: string): Promise<string | undefined> {
  return (await txt(domain)).find((t) => /^v=spf1/i.test(t));
}

/** Registro BIMI del dominio o de sus padres (como lo busca Gmail). */
export async function bimi(domain: string): Promise<string | undefined> {
  const labels = domain.split(".");
  for (let i = 0; i < labels.length - 1; i++) {
    const rec = (await txt(`default._bimi.${labels.slice(i).join(".")}`)).find((t) => /^v=BIMI1/i.test(t));
    if (rec) return rec;
  }
  return undefined;
}

function parse(cert: X509Certificate): CertInfo {
  const field = (dn: string, k: string) => dn.split("\n").find((l) => l.startsWith(`${k}=`))?.slice(k.length + 1);
  return {
    org: field(cert.subject, "O"),
    names: (cert.subjectAltName ?? "")
      .split(/,\s*/)
      .filter((x) => x.startsWith("DNS:"))
      .map((x) => x.slice(4).replace(/^\*\./, "").toLowerCase()),
    issuer: field(cert.issuer, "CN") ?? field(cert.issuer, "O") ?? "",
  };
}

/** Certificado VMC (marca verificada) del registro BIMI. */
export async function vmc(record: string | undefined): Promise<CertInfo | undefined> {
  const url = record && /(?:^|;)\s*a=([^;]+)/.exec(record)?.[1]?.trim();
  if (!url || !url.startsWith("https://")) return undefined;
  try {
    const res = await fetch(url, { signal: AbortSignal.timeout(15_000) });
    const pem = /-----BEGIN CERTIFICATE-----[\s\S]+?-----END CERTIFICATE-----/.exec(await res.text())?.[0];
    return pem ? parse(new X509Certificate(pem)) : undefined;
  } catch {
    return undefined;
  }
}

/** Certificado TLS del sitio web (puerto 443). */
export function tlsCert(host: string): Promise<CertInfo | undefined> {
  return new Promise((resolve) => {
    const sock = connect({ host, port: 443, servername: host, rejectUnauthorized: false, timeout: 8000 }, () => {
      const raw = sock.getPeerX509Certificate();
      sock.end();
      resolve(raw ? parse(raw) : undefined);
    });
    sock.on("error", () => resolve(undefined));
    sock.on("timeout", () => {
      sock.destroy();
      resolve(undefined);
    });
  });
}

/** Nombre de organización comparable: sin tildes, puntuación ni formas societarias. */
export function orgKey(org: string): string {
  return org
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .replace(/[^a-z0-9 ]+/g, " ")
    .split(/\s+/)
    .filter((w) => w && !["s", "a", "sa", "sas", "bic", "ltda", "inc", "llc", "ltd", "co", "colombia", "de", "y", "the", "e", "esp"].includes(w))
    .join(" ");
}

/**
 * Organizaciones de hosting y CDN: su certificado en un sitio solo dice quién
 * lo aloja, no de quién es. Nunca cuentan como dueñas de la marca.
 */
const HOSTING = /\b(microsoft|cloudflare|akamai|amazon|google|fastly|incapsula|imperva|sucuri|automattic|wix|squarespace|shopify|salesforce|oracle|ibm|vercel|netlify|godaddy|hubspot|zendesk)\b/i;
export const isHostingOrg = (org: string | undefined) => !!org && HOSTING.test(org);

export function sameOrg(a: string | undefined, b: string | undefined): boolean {
  if (!a || !b || isHostingOrg(a) || isHostingOrg(b)) return false;
  const ka = orgKey(a);
  const kb = orgKey(b);
  return ka !== "" && (ka === kb || ka.startsWith(`${kb} `) || kb.startsWith(`${ka} `));
}

export interface Tenant {
  id: string;
  brand: string | undefined;
}

/**
 * Inquilino de Microsoft 365 al que pertenece el dominio. Para agregar un
 * dominio a un inquilino, el dueño debe probar que lo controla (registro DNS),
 * así que dos dominios en el mismo inquilino son de la misma organización.
 */
export async function m365Tenant(domain: string): Promise<Tenant | undefined> {
  try {
    const conf = (await (await fetch(`https://login.microsoftonline.com/${domain}/.well-known/openid-configuration`, { signal: AbortSignal.timeout(10_000) })).json()) as { issuer?: string };
    const id = /sts\.windows\.net\/([0-9a-f-]{36})\//.exec(conf.issuer ?? "")?.[1];
    if (!id) return undefined;
    const realm = await (await fetch(`https://login.microsoftonline.com/getuserrealm.srf?login=x@${domain}&xml=1`, { signal: AbortSignal.timeout(10_000) })).text();
    const brand = /<FederationBrandName>([^<]*)<\/FederationBrandName>/.exec(realm)?.[1];
    return { id, brand };
  } catch {
    return undefined;
  }
}

/** Subdominios típicos de envío masivo donde suele estar el registro BIMI. */
export const SENDING_SUBDOMAINS = ["mercadeo", "comunicaciones", "notificaciones", "info", "news", "mail", "email", "alertas", "marketing"];
