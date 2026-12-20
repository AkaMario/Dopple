// Hosts de correo web donde corre Doppel. Se importa también desde
// wxt.config.ts, así que no puede depender de nada del navegador.
export const GMAIL_MATCHES = ["https://mail.google.com/*"] as const;
export const OUTLOOK_MATCHES = ["https://outlook.live.com/*", "https://outlook.office.com/*", "https://outlook.office365.com/*", "https://outlook.cloud.microsoft/*"] as const;
export const YAHOO_MATCHES = ["https://mail.yahoo.com/*"] as const;
export const MAIL_MATCHES: string[] = [...GMAIL_MATCHES, ...OUTLOOK_MATCHES, ...YAHOO_MATCHES];
