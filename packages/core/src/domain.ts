// Utilidades de dominios: extraer el host de una dirección o URL, pasarlo a
// Unicode y aproximar el «dominio registrable» sin la Public Suffix List.

import { domainToUnicode } from "./punycode.ts";

/** Pasa un host a Unicode, minúsculas y sin punto final. */
export function normalizeHost(host: string): string {
  return domainToUnicode(host.trim().replace(/\.$/, "").toLowerCase()).normalize("NFKC").toLowerCase();
}

/** Host de una dirección de correo, o "" si no tiene «@». */
export function hostFromAddress(address: string): string {
  const at = address.lastIndexOf("@");
  if (at < 0) return "";
  return normalizeHost(address.slice(at + 1).replace(/>.*$/, ""));
}

/** Host de una URL http(s), o "" si no es una URL web válida. */
export function hostFromUrl(href: string): string {
  try {
    const url = new URL(href);
    if (url.protocol !== "http:" && url.protocol !== "https:") return "";
    return normalizeHost(url.hostname);
  } catch {
    return "";
  }
}

const DOMAIN_IN_TEXT =
  /^(?:https?:\/\/)?(?:[^\s/?#@]*@)?((?:[\p{L}\p{N}\p{M}-]+\.)+(?:[a-z]{2,24}|xn--[a-z0-9-]+))\.?(?::\d+)?(?:[/?#].*)?$/iu;

/** Si el texto visible de un enlace es un dominio o URL, devuelve su host. */
export function hostFromLinkText(text: string): string {
  const m = DOMAIN_IN_TEXT.exec(text.trim());
  return m?.[1] ? normalizeHost(m[1]) : "";
}

/**
 * Sufijos de segundo nivel comunes en la región. Aproximación deliberada: el
 * MVP no incluye la Public Suffix List completa (ver docs/decisions).
 */
const TWO_LEVEL_SUFFIXES = new Set([
  "com.co", "net.co", "org.co", "edu.co", "gov.co", "mil.co", "nom.co",
  "com.mx", "org.mx", "gob.mx", "edu.mx", "net.mx",
  "com.ar", "gob.ar", "org.ar", "net.ar",
  "com.br", "gov.br", "org.br", "net.br",
  "com.pe", "gob.pe", "org.pe", "com.ec", "gob.ec", "com.ve", "gob.ve",
  "com.uy", "gub.uy", "com.py", "gov.py", "com.bo", "gob.bo",
  "com.pa", "gob.pa", "co.cr", "go.cr", "com.gt", "gob.gt", "com.do", "gob.do",
  "com.sv", "gob.sv", "com.hn", "gob.hn", "com.ni", "gob.ni", "gob.cl",
  "co.uk", "org.uk", "gov.uk", "ac.uk", "com.au", "co.jp", "co.in", "com.es",
]);

/** Dominio «registrable» aproximado: ejemplo.com.co, ejemplo.com. */
export function baseDomain(host: string): string {
  const labels = host.split(".").filter(Boolean);
  if (labels.length <= 2) return labels.join(".");
  const lastTwo = labels.slice(-2).join(".");
  return labels.slice(TWO_LEVEL_SUFFIXES.has(lastTwo) ? -3 : -2).join(".");
}

/** true si host es domain o un subdominio suyo. */
export function isSameOrSubdomain(host: string, domain: string): boolean {
  return host === domain || host.endsWith("." + domain);
}

/**
 * Proveedores de correo gratuito: cualquiera abre una cuenta ahí, así que
 * nunca pueden ser el dominio oficial de una marca.
 */
const FREE_MAIL = new Set([
  "gmail.com", "googlemail.com", "outlook.com", "hotmail.com", "live.com", "msn.com",
  "yahoo.com", "ymail.com", "icloud.com", "me.com", "mac.com", "aol.com", "proton.me",
  "protonmail.com", "pm.me", "gmx.com", "gmx.net", "gmx.de", "mail.com", "zoho.com",
  "yandex.com", "yandex.ru", "mail.ru", "tutanota.com", "tuta.io", "hey.com", "fastmail.com",
]);

export function isFreeMailDomain(host: string): boolean {
  const base = baseDomain(host);
  return FREE_MAIL.has(base) || /^(yahoo|hotmail|outlook|live)\.[a-z.]+$/.test(base);
}
