import type { Verdict } from "@doppel/core";

/** Estado del correo abierto en una pestaña, que el content script envía al fondo. */
export interface MailStatus {
  type: "mail-status";
  provider: string;
  /** Correos abiertos que el adaptador pudo leer. */
  messages: number;
  /** Veredicto más grave entre los correos abiertos, o null si no hay ninguno. */
  verdict: Verdict | null;
  /** Remitente del correo con el veredicto más grave, para mostrarlo en el popup. */
  sender: { displayName: string; address: string } | null;
  /** Error del content script, si lo hubo, para mostrarlo en el popup. */
  error?: string;
}

/** El popup pregunta al content script de la pestaña si está corriendo. */
export interface Ping {
  type: "doppel-ping";
}

export const isPing = (m: unknown): m is Ping => typeof m === "object" && m !== null && (m as Ping).type === "doppel-ping";

export const statusKey = (tabId: number) => `tab:${tabId}`;
