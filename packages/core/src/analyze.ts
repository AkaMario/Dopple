// Pasos 5 a 7 del motor: reglas, puntaje y nivel.

import { DEFAULT_BRANDS, brandOfHost, findBrandMentions, isOfficialHost } from "./brands.ts";
import { UNICODE_VERSION } from "./data/unicode.generated.ts";
import { baseDomain, hostFromAddress, hostFromLinkText, hostFromUrl, isSameOrSubdomain, normalizeHost } from "./domain.ts";
import { countSuspiciousInvisible, revealInvisible } from "./normalize.ts";
import { isSuspiciousMix, scriptsIn } from "./scripts.ts";
import { tokenize } from "./tokens.ts";
import type { Brand, EmailEnvelope, RiskLevel, Signal, SignalField, SignalKind, Verdict } from "./types.ts";

/** Peso de cada señal y tope de su suma (un enlace engañoso cuenta por enlace). */
export const WEIGHTS: Readonly<Record<SignalKind, { weight: number; cap: number }>> = {
  "brand-impersonation": { weight: 60, cap: 60 },
  "mixed-script": { weight: 30, cap: 30 },
  "link-mismatch": { weight: 25, cap: 50 },
  "reply-to-mismatch": { weight: 15, cap: 15 },
  "invisible-chars": { weight: 15, cap: 15 },
  "dmarc-fail": { weight: 20, cap: 20 },
};

/**
 * Peso de «la marca del nombre visible no coincide con el dominio» cuando el
 * proveedor verificó al remitente: sola no basta para alertar (el dominio
 * suele ser uno nuevo de la propia marca), pero sigue sumando si hay más señales.
 */
export const VERIFIED_SENDER_BRAND_WEIGHT = 20;

export const LEVEL_THRESHOLDS = { caution: 30, danger: 60 } as const;

export interface AnalyzeOptions {
  /** Marcas protegidas; por defecto la lista incluida más las del usuario. */
  brands?: readonly Brand[];
}

type SignalInput = Omit<Signal, "weight">;

class SignalSet {
  readonly list: Signal[] = [];
  add(s: SignalInput): void {
    const dup = this.list.some(
      (x) => x.kind === s.kind && x.field === s.field && x.evidence === s.evidence && x.brandId === s.brandId,
    );
    if (!dup) this.list.push({ ...s, weight: WEIGHTS[s.kind].weight });
  }
}

function checkText(
  out: SignalSet,
  text: string,
  field: SignalField,
  brands: readonly Brand[],
  isLegitFor: (b: Brand) => boolean,
  opts: { brandOnlyIfHomoglyph?: boolean } = {},
): void {
  if (!text) return;
  const tokens = tokenize(text);

  for (const m of findBrandMentions(tokens, brands)) {
    if (isLegitFor(m.brand)) continue;
    if (opts.brandOnlyIfHomoglyph && !m.homoglyph) continue;
    out.add({ kind: "brand-impersonation", field, evidence: m.evidence, brandId: m.brand.id, homoglyph: m.homoglyph });
  }

  for (const t of tokens) {
    const scripts = scriptsIn(t.original);
    if (isSuspiciousMix(scripts)) {
      out.add({ kind: "mixed-script", field, evidence: t.original, scripts: [...scripts].sort() });
    }
  }

  if (countSuspiciousInvisible(text) > 0) {
    out.add({ kind: "invisible-chars", field, evidence: revealInvisible(text.normalize("NFC")) });
  }
}

/**
 * Dominio oficial incrustado en otro: «bancolombia.com.co.pagos.xyz» o
 * «bancolombia.com-seguro.net». El host no es oficial pero contiene un dominio
 * oficial entero entre separadores, para que la vista rápida lea la marca.
 */
function checkEmbeddedDomain(out: SignalSet, host: string, field: SignalField, brands: readonly Brand[]) {
  if (!host) return;
  for (const b of brands) {
    if (isOfficialHost(host, b)) continue;
    const d = b.domains.find((x) => new RegExp(`(^|[.-])${x.replace(/[.]/g, "\\.")}([.-]|$)`).test(host));
    if (d) out.add({ kind: "brand-impersonation", field, evidence: host, brandId: b.id, homoglyph: false });
  }
}

/** Una marca es legítima para un host si el host es uno de sus dominios oficiales. */
const officialFor = (host: string) => (b: Brand) => host !== "" && isOfficialHost(host, b);

function score(signals: readonly Signal[]): number {
  const byKind = new Map<SignalKind, number>();
  for (const s of signals) byKind.set(s.kind, (byKind.get(s.kind) ?? 0) + s.weight);
  let total = 0;
  for (const [kind, sum] of byKind) total += Math.min(sum, WEIGHTS[kind].cap);
  return Math.min(total, 100);
}

export function levelFor(points: number): RiskLevel {
  if (points >= LEVEL_THRESHOLDS.danger) return "danger";
  if (points >= LEVEL_THRESHOLDS.caution) return "caution";
  return "none";
}

function verdict(signals: readonly Signal[], providerVerified = false): Verdict {
  const points = score(signals);
  return { version: 1, score: points, level: levelFor(points), signals, unicodeVersion: UNICODE_VERSION, ...(providerVerified ? { providerVerified } : {}) };
}

/** Analiza un correo. Función pura: no toca el DOM ni la red. */
export function analyze(envelope: EmailEnvelope, options: AnalyzeOptions = {}): Verdict {
  const brands = options.brands ?? DEFAULT_BRANDS;
  const out = new SignalSet();
  const fromHost = hostFromAddress(envelope.from.address);

  // Nombre visible y dominio del remitente.
  checkText(out, envelope.from.displayName, "display-name", brands, officialFor(fromHost));
  checkText(out, fromHost, "from-domain", brands, officialFor(fromHost));
  checkEmbeddedDomain(out, fromHost, "from-domain", brands);

  // Reply-To.
  for (const addr of envelope.replyTo ?? []) {
    const host = hostFromAddress(addr);
    if (!host) continue;
    checkText(out, host, "reply-to", brands, officialFor(host));
    checkEmbeddedDomain(out, host, "reply-to", brands);
    if (fromHost && baseDomain(host) !== baseDomain(fromHost)) {
      out.add({ kind: "reply-to-mismatch", field: "reply-to", evidence: addr, expected: fromHost, actual: host });
    }
  }

  // Enlaces.
  const senderBrand = brandOfHost(fromHost, brands);
  for (const link of envelope.links) {
    const hrefHost = hostFromUrl(link.href);
    if (!hrefHost) continue;
    checkText(out, hrefHost, "link-href", brands, officialFor(hrefHost));
    checkEmbeddedDomain(out, hrefHost, "link-href", brands);
    // En el texto del enlace solo alertan las marcas escritas con homóglifos:
    // «Paga con PayPal» en la tienda de un comercio es normal.
    checkText(out, link.text, "link-text", brands, officialFor(hrefHost), { brandOnlyIfHomoglyph: true });

    const textHost = hostFromLinkText(link.text);
    if (textHost && baseDomain(textHost) !== baseDomain(hrefHost) && !isSameOrSubdomain(hrefHost, textHost)) {
      out.add({ kind: "link-mismatch", field: "link-text", evidence: link.text.trim(), expected: textHost, actual: hrefHost });
      // El texto muestra un dominio oficial de una marca, pero el enlace va a otro
      // sitio: es suplantación, salvo que el correo venga de la propia marca
      // (sus enlaces pasan por dominios de seguimiento de clics).
      const shown = brandOfHost(textHost, brands);
      if (shown && shown !== senderBrand) {
        out.add({ kind: "brand-impersonation", field: "link-text", evidence: link.text.trim(), brandId: shown.id, homoglyph: false });
      }
    }
  }

  // DMARC.
  if (envelope.authResults && /\bdmarc\s*=\s*fail\b/i.test(envelope.authResults)) {
    out.add({ kind: "dmarc-fail", field: "auth-results", evidence: "dmarc=fail" });
  }

  // Remitente verificado por el proveedor: baja el peso de la marca en el nombre
  // visible escrita normal. Un homóglifo, un enlace engañoso o un DMARC fallido
  // siguen contando completos.
  const verified = envelope.providerVerified === true;
  const signals = verified
    ? out.list.map((s) => (s.kind === "brand-impersonation" && s.field === "display-name" && !s.homoglyph ? { ...s, weight: VERIFIED_SENDER_BRAND_WEIGHT } : s))
    : out.list;
  return verdict(signals, verified);
}

/** Analiza solo el dominio de una URL (p. ej. la pestaña activa). */
export function analyzeUrl(url: string, options: AnalyzeOptions = {}): Verdict {
  const brands = options.brands ?? DEFAULT_BRANDS;
  const out = new SignalSet();
  const host = hostFromUrl(url) || normalizeHost(url);
  checkText(out, host, "url", brands, officialFor(host));
  checkEmbeddedDomain(out, host, "url", brands);
  return verdict(out.list);
}
