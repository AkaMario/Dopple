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
}

export const statusKey = (tabId: number) => `tab:${tabId}`;
