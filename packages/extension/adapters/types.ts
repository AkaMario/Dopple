import type { EmailEnvelope } from "@doppel/core";

/** Un correo abierto en un proveedor de correo web. */
export interface OpenMessage {
  /** Contenedor del mensaje (estable mientras siga abierto). */
  element: HTMLElement;
  /** Cuerpo del mensaje: el banner se monta justo antes. */
  body: HTMLElement;
  envelope: EmailEnvelope;
}

export interface MailAdapter {
  id: "gmail" | "outlook" | "yahoo";
  name: string;
  /** Hosts donde corre, en formato de match pattern de extensiones. */
  matches: readonly string[];
  readOpenMessages(root: ParentNode): OpenMessage[];
}
