// Explicaciones legibles de cada señal, en español e inglés.

import { DEFAULT_BRANDS } from "./brands.ts";
import type { Brand, RiskLevel, Signal } from "./types.ts";

export type Lang = "es" | "en";

const FIELD: Record<Lang, Record<Signal["field"], string>> = {
  es: {
    "display-name": "el nombre del remitente",
    "from-domain": "el dominio del remitente",
    "reply-to": "la dirección de respuesta",
    "link-text": "el texto de un enlace",
    "link-href": "el destino de un enlace",
    "auth-results": "la autenticación del correo",
    url: "la dirección de esta página",
  },
  en: {
    "display-name": "the sender name",
    "from-domain": "the sender domain",
    "reply-to": "the reply-to address",
    "link-text": "a link's text",
    "link-href": "a link's destination",
    "auth-results": "the email authentication",
    url: "this page's address",
  },
};

export const LEVEL_LABEL: Record<Lang, Record<RiskLevel, string>> = {
  es: { none: "Sin señales de suplantación", caution: "Revisa con cuidado", danger: "Posible suplantación" },
  en: { none: "No impersonation signals", caution: "Check carefully", danger: "Possible impersonation" },
};

const SCRIPT_ES: Record<string, string> = {
  Latin: "latino", Cyrillic: "cirílico", Greek: "griego", Armenian: "armenio", Arabic: "árabe",
  Hebrew: "hebreo", Han: "chino", Hiragana: "hiragana", Katakana: "katakana", Hangul: "coreano",
  Cherokee: "cheroqui", Georgian: "georgiano", Unknown: "desconocido",
};
const scriptName = (s: string, lang: Lang) => (lang === "es" ? SCRIPT_ES[s] ?? s : s);

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

export function describeSignal(s: Signal, lang: Lang = "es", brands: readonly Brand[] = DEFAULT_BRANDS): string {
  const where = FIELD[lang][s.field];
  const brand = brands.find((b) => b.id === s.brandId)?.name ?? s.brandId ?? "";
  if (lang === "es") {
    switch (s.kind) {
      case "brand-impersonation":
        if (s.homoglyph) return `«${s.evidence}» en ${where} imita a ${brand} con caracteres que solo se le parecen.`;
        if (s.field === "display-name") return `El remitente se presenta como «${s.evidence}», pero el correo no viene de un dominio oficial de ${brand}.`;
        if (s.field === "link-text") return `Un enlace muestra «${s.evidence}», de ${brand}, pero lleva a otro sitio.`;
        return `${cap(where)} usa el nombre de ${brand}, pero no es un dominio oficial de ${brand}.`;
      case "mixed-script":
        return `«${s.evidence}» en ${where} mezcla alfabetos (${s.scripts?.map((x) => scriptName(x, lang)).join(" + ")}).`;
      case "link-mismatch":
        return `Un enlace muestra ${s.expected} pero lleva a ${s.actual}.`;
      case "reply-to-mismatch":
        return `Las respuestas irían a ${s.actual}, no a ${s.expected}.`;
      case "invisible-chars":
        return `${cap(where)} tiene caracteres invisibles: ${s.evidence}`;
      case "dmarc-fail":
        return "El correo no pasó la verificación DMARC de su dominio.";
    }
  }
  switch (s.kind) {
    case "brand-impersonation":
      if (s.homoglyph) return `"${s.evidence}" in ${where} imitates ${brand} with look-alike characters.`;
      if (s.field === "display-name") return `The sender calls itself "${s.evidence}", but the email does not come from an official ${brand} domain.`;
      if (s.field === "link-text") return `A link shows "${s.evidence}", a ${brand} address, but goes somewhere else.`;
      return `${cap(where)} uses the ${brand} name but is not an official ${brand} domain.`;
    case "mixed-script":
      return `"${s.evidence}" in ${where} mixes alphabets (${s.scripts?.join(" + ")}).`;
    case "link-mismatch":
      return `A link shows ${s.expected} but goes to ${s.actual}.`;
    case "reply-to-mismatch":
      return `Replies would go to ${s.actual}, not ${s.expected}.`;
    case "invisible-chars":
      return `${cap(where)} contains invisible characters: ${s.evidence}`;
    case "dmarc-fail":
      return "The email failed its domain's DMARC check.";
  }
}
