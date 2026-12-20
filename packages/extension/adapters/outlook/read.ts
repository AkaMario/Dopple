// Adaptador de Outlook en la web (Outlook.com/Hotmail y Microsoft 365).
// Outlook ofusca sus clases CSS, así que se usan atributos de accesibilidad
// (aria-label del cuerpo) y una búsqueda heurística del remitente.

import { findSenderHeuristic, readLinks } from "../common.ts";
import { OUTLOOK_MATCHES } from "../hosts.ts";
import type { MailAdapter, OpenMessage } from "../types.ts";

/** Cuerpo del mensaje en el panel de lectura, en varios idiomas. */
export const OUTLOOK_BODY = [
  "#UniqueMessageBody",
  '[aria-label="Message body"]',
  '[aria-label="Cuerpo del mensaje"]',
  '[aria-label="Corpo da mensagem"]',
  '[aria-label="Corps du message"]',
  '[aria-label="Nachrichtentext"]',
].join(", ");

/** Contenedores que agrupan cabecera y cuerpo de un mensaje. */
const CONTAINERS = '[data-app-section="ConversationContainer"] [role="listitem"], [aria-label="Reading Pane"], [aria-label="Panel de lectura"], [role="main"]';

function containerFor(body: HTMLElement): HTMLElement | null {
  // El contenedor más cercano que tenga cabecera (algo antes del cuerpo).
  let el = body.parentElement;
  for (let depth = 0; el && depth < 12; depth++, el = el.parentElement) {
    if (el.matches(CONTAINERS) || el.querySelector("[title*='@'], [aria-label*='@']")) return el;
  }
  return body.closest<HTMLElement>(CONTAINERS);
}

export function readOutlookMessages(root: ParentNode): OpenMessage[] {
  const out: OpenMessage[] = [];
  const bodies = [...root.querySelectorAll<HTMLElement>(OUTLOOK_BODY)].filter(
    (b, _, all) => !all.some((o) => o !== b && o.contains(b)),
  );
  for (const body of bodies) {
    const element = containerFor(body);
    if (!element) continue;
    const sender = findSenderHeuristic(element, body);
    if (!sender) continue;
    out.push({ element, body, envelope: { version: 1, from: sender, links: readLinks(body) } });
  }
  return out;
}

export const outlookAdapter: MailAdapter = {
  id: "outlook",
  name: "Outlook",
  matches: OUTLOOK_MATCHES,
  readOpenMessages: readOutlookMessages,
};
