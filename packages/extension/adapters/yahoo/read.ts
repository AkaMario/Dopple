// Adaptador de Yahoo Mail. Yahoo marca sus componentes con data-test-id.

import { findSenderHeuristic, readLinks } from "../common.ts";
import { YAHOO_MATCHES } from "../hosts.ts";
import type { MailAdapter, OpenMessage } from "../types.ts";

export const YAHOO = {
  message: '[data-test-id="message-view"], [data-test-id="message-group-view"] li, [data-test-id="message-view-body"]',
  body: '[data-test-id="message-view-body-content"], [data-test-id="message-view-body"]',
  from: '[data-test-id="message-from"]',
} as const;

export function readYahooMessages(root: ParentNode): OpenMessage[] {
  const out: OpenMessage[] = [];
  const bodies = [...root.querySelectorAll<HTMLElement>(YAHOO.body)].filter((b, _, all) => !all.some((o) => o !== b && o.contains(b)));
  for (const body of bodies) {
    let element = body.parentElement;
    while (element && !element.querySelector(YAHOO.from) && element !== document.body) element = element.parentElement;
    if (!element || element === document.body) continue;
    const fromEl = element.querySelector<HTMLElement>(YAHOO.from);
    const sender = (fromEl && findSenderHeuristic(fromEl.parentElement ?? element, body)) ?? findSenderHeuristic(element, body);
    if (!sender) continue;
    out.push({ element, body, envelope: { version: 1, from: sender, links: readLinks(body) } });
  }
  return out;
}

export const yahooAdapter: MailAdapter = {
  id: "yahoo",
  name: "Yahoo Mail",
  matches: YAHOO_MATCHES,
  readOpenMessages: readYahooMessages,
};
