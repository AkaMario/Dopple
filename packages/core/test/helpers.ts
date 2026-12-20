import type { EmailEnvelope } from "../src/index.ts";

export function envelope(p: {
  name?: string;
  from?: string;
  replyTo?: string[];
  links?: [text: string, href: string][];
  auth?: string;
}): EmailEnvelope {
  return {
    version: 1,
    from: { displayName: p.name ?? "", address: p.from ?? "alguien@ejemplo.com" },
    ...(p.replyTo ? { replyTo: p.replyTo } : {}),
    ...(p.auth ? { authResults: p.auth } : {}),
    links: (p.links ?? []).map(([text, href]) => ({ text, href })),
  };
}

/** Escribe la cadena con escapes explícitos para que el test no dependa de verla. */
export const CYR_A = "а"; // а cirílica
export const CYR_O = "о"; // о cirílica
export const CYR_E = "е"; // е cirílica
export const CYR_P = "р"; // р cirílica
export const ZWSP = "​";
