// Adaptador de Gmail: lee los mensajes abiertos del DOM y produce un
// EmailEnvelope por mensaje. Solo lectura; no modifica la página.

import { findSenderHeuristic, readLinks } from "../common.ts";
import { GMAIL_MATCHES } from "../hosts.ts";
import type { MailAdapter, OpenMessage } from "../types.ts";
import { GMAIL, REPLY_TO_LABEL } from "./selectors.ts";

export type GmailMessage = OpenMessage;

/** Mensajes abiertos (expandidos) en la vista actual. */
export function readOpenMessages(root: ParentNode): OpenMessage[] {
  const out: OpenMessage[] = [];
  const seen = new Set<HTMLElement>();
  for (const el of root.querySelectorAll<HTMLElement>(GMAIL.message)) {
    // div.adn y [data-message-id] pueden ser el mismo nodo o estar anidados.
    if ([...seen].some((s) => s.contains(el) || el.contains(s))) continue;
    const msg = readMessage(el);
    if (msg) {
      out.push(msg);
      seen.add(el);
    }
  }
  return out;
}

export function readMessage(el: HTMLElement): OpenMessage | undefined {
  const body = GMAIL.body.map((sel) => el.querySelector<HTMLElement>(sel)).find((b) => b !== null);
  if (!body) return undefined;
  const sender = findSender(el, body);
  if (!sender) return undefined;
  const replyTo = readReplyTo(el);
  return {
    element: el,
    body,
    envelope: {
      version: 1,
      from: sender,
      ...(replyTo.length ? { replyTo } : {}),
      links: readLinks(body),
    },
  };
}

function findSender(el: HTMLElement, body: HTMLElement): { displayName: string; address: string } | undefined {
  for (const header of el.querySelectorAll<HTMLElement>(GMAIL.header)) {
    const s = header.querySelector<HTMLElement>(GMAIL.sender);
    if (s) {
      // El atributo name es lo que Gmail muestra; el texto visible es el respaldo.
      return { displayName: (s.getAttribute("name") ?? s.textContent ?? "").trim(), address: (s.getAttribute("email") ?? "").trim() };
    }
  }
  return findSenderHeuristic(el, body);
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

export const gmailAdapter: MailAdapter = {
  id: "gmail",
  name: "Gmail",
  matches: GMAIL_MATCHES,
  readOpenMessages,
};
