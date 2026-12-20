import { gmailAdapter } from "./gmail/read.ts";
import { outlookAdapter } from "./outlook/read.ts";
import type { MailAdapter } from "./types.ts";
import { yahooAdapter } from "./yahoo/read.ts";

export const ADAPTERS: readonly MailAdapter[] = [gmailAdapter, outlookAdapter, yahooAdapter];
export { MAIL_MATCHES } from "./hosts.ts";

/** Adaptador para una URL, según los match patterns de cada proveedor. */
export function adapterForUrl(url: string): MailAdapter | undefined {
  let host = "";
  try {
    const u = new URL(url);
    if (u.protocol !== "https:") return undefined;
    host = u.hostname;
  } catch {
    return undefined;
  }
  return ADAPTERS.find((a) => a.matches.some((m) => new URL(m.replace("*", "")).hostname === host));
}
