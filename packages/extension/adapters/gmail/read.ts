// Adaptador de Gmail: lee un mensaje abierto del DOM y produce un EmailEnvelope.
// Solo lectura; no modifica la página.

import type { EmailEnvelope, EmailLink } from "@doppel/core";
import { GMAIL, REPLY_TO_LABEL } from "./selectors.ts";

export interface GmailMessage {
  element: HTMLElement;
  /** Contenedor del cuerpo, donde se monta el banner. */
  body: HTMLElement;
  envelope: EmailEnvelope;
}

const MAX_LINKS = 200;

/** Mensajes abiertos (expandidos) en la vista actual. */
export function readOpenMessages(root: ParentNode): GmailMessage[] {
  const out: GmailMessage[] = [];
  for (const el of root.querySelectorAll<HTMLElement>(GMAIL.message)) {
    const msg = readMessage(el);
    if (msg) out.push(msg);
  }
  return out;
}

export function readMessage(el: HTMLElement): GmailMessage | undefined {
  const body = el.querySelector<HTMLElement>(GMAIL.body);
  const sender = findSender(el);
  if (!body || !sender) return undefined;

  const address = sender.getAttribute("email") ?? "";
  // El atributo name es lo que Gmail muestra; el texto visible es el respaldo.
  const displayName = sender.getAttribute("name") ?? sender.textContent ?? "";
  const replyTo = readReplyTo(el);

  return {
    element: el,
    body,
    envelope: {
      version: 1,
      from: { displayName: displayName.trim(), address: address.trim() },
      ...(replyTo.length ? { replyTo } : {}),
      links: readLinks(body),
    },
  };
}

function findSender(el: HTMLElement): HTMLElement | null {
  for (const header of el.querySelectorAll<HTMLElement>(GMAIL.header)) {
    const s = header.querySelector<HTMLElement>(GMAIL.sender);
    if (s) return s;
  }
  return el.querySelector<HTMLElement>(GMAIL.sender);
}

function readReplyTo(el: HTMLElement): string[] {
  const out: string[] = [];
  for (const row of el.querySelectorAll<HTMLElement>(GMAIL.detailsRow)) {
    const label = row.querySelector(GMAIL.detailsLabel)?.textContent ?? "";
    if (!REPLY_TO_LABEL.test(label)) continue;
    for (const a of row.querySelectorAll(GMAIL.detailsAddress)) {
      const email = a.getAttribute("email");
      if (email) out.push(email.trim());
    }
  }
  return out;
}

function readLinks(body: HTMLElement): EmailLink[] {
  const links: EmailLink[] = [];
  for (const a of body.querySelectorAll<HTMLAnchorElement>("a[href]")) {
    if (a.closest("[data-doppel-banner]")) continue;
    const href = a.getAttribute("href") ?? "";
    if (!/^https?:/i.test(href)) continue;
    // El texto visible incluye el de las imágenes (alt), que también engaña.
    const text = (a.textContent ?? "").trim() || [...a.querySelectorAll("img[alt]")].map((i) => i.getAttribute("alt")).join(" ").trim();
    links.push({ text, href });
    if (links.length >= MAX_LINKS) break;
  }
  return links;
}
