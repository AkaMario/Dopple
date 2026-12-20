// Utilidades compartidas por los adaptadores: enlaces del cuerpo y una
// búsqueda heurística del remitente para proveedores con clases ofuscadas.

import type { EmailLink } from "@doppel/core";

export const BANNER_SELECTOR = "[data-doppel-banner]";
const MAX_LINKS = 200;
export const EMAIL_RE = /[A-Za-z0-9._%+'-]+@[A-Za-z0-9\p{L}.-]+\.[A-Za-z\p{L}]{2,}/u;

export function readLinks(body: HTMLElement): EmailLink[] {
  const links: EmailLink[] = [];
  for (const a of body.querySelectorAll<HTMLAnchorElement>("a[href]")) {
    if (a.closest(BANNER_SELECTOR)) continue;
    // Outlook guarda el destino original en data-* cuando reescribe el enlace con SafeLinks.
    const href = a.getAttribute("originalsrc") ?? a.getAttribute("data-original-href") ?? a.getAttribute("href") ?? "";
    if (!/^https?:/i.test(href)) continue;
    // El texto visible incluye el de las imágenes (alt), que también engaña.
    const text =
      (a.textContent ?? "").trim() ||
      [...a.querySelectorAll("img[alt]")].map((i) => i.getAttribute("alt")).join(" ").trim();
    links.push({ text, href: unwrapSafeLinks(href) });
    if (links.length >= MAX_LINKS) break;
  }
  return links;
}

/** Microsoft Defender «Safe Links» envuelve el destino en ?url=...; se analiza el destino real. */
export function unwrapSafeLinks(href: string): string {
  try {
    const u = new URL(href);
    if (/\.safelinks\.protection\.outlook\.com$/i.test(u.hostname)) return u.searchParams.get("url") ?? href;
  } catch {
    /* no es una URL válida: se deja igual */
  }
  return href;
}

const SENDER_ATTRS = ["email", "data-email", "title", "aria-label", "data-hovercard-id"] as const;

/**
 * Busca el remitente en la cabecera de un mensaje: el primer elemento, antes
 * del cuerpo y en orden del documento, que tenga una dirección de correo en un
 * atributo o en su propio texto. El nombre visible es el texto que la acompaña.
 */
export function findSenderHeuristic(container: HTMLElement, body: HTMLElement): { displayName: string; address: string } | undefined {
  const walker = container.ownerDocument.createTreeWalker(container, NodeFilter.SHOW_ELEMENT);
  for (let node = walker.nextNode() as HTMLElement | null; node; node = walker.nextNode() as HTMLElement | null) {
    if (node === body || body.contains(node) || node.closest(BANNER_SELECTOR)) continue;
    // Solo lo que está antes del cuerpo.
    if (body.compareDocumentPosition(node) & Node.DOCUMENT_POSITION_FOLLOWING) break;

    for (const attr of SENDER_ATTRS) {
      const m = EMAIL_RE.exec(node.getAttribute(attr) ?? "");
      if (m) {
        const own = (node.textContent ?? "").replace(m[0], "").replace(/[<>()"]/g, "").trim();
        const fromLabel = (node.getAttribute("aria-label") ?? "").replace(m[0], "").replace(/^(from|de|desde)\s*:?\s*/i, "").replace(/[<>()"]/g, "").trim();
        return { displayName: own || fromLabel, address: m[0] };
      }
    }
    const ownText = [...node.childNodes].filter((c) => c.nodeType === Node.TEXT_NODE).map((c) => c.textContent).join("");
    const m = EMAIL_RE.exec(ownText);
    if (m) {
      // «Nombre <dir@dominio>»: el nombre puede estar en el mismo elemento o en el hermano anterior.
      const parentText = (node.parentElement?.textContent ?? "").replace(/\s+/g, " ");
      const before = parentText.slice(0, parentText.indexOf(m[0])).replace(/[<>()"]/g, "").replace(/^(from|de|desde)\s*:\s*/i, "").trim();
      return { displayName: before.slice(-120), address: m[0] };
    }
  }
  return undefined;
}
