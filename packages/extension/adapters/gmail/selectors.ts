// Selectores del DOM de Gmail. Si Gmail cambia su HTML, este es el único
// archivo que debería tocarse (y los fixtures de las pruebas).

export const GMAIL = {
  /** Un mensaje expandido dentro de una conversación. */
  message: "div.adn, div[data-message-id]",
  /** Cabecera del mensaje. */
  header: ".gE, h3.iw",
  /** Remitente: span.gD con atributo email; de respaldo, cualquier elemento con email. */
  sender: "span.gD[email], [email]",
  /** Cuerpo del mensaje, en orden de preferencia. */
  body: ["div.a3s", "div.ii.gt"],
  /** Tabla que aparece al pulsar «Mostrar detalles». */
  detailsRow: "table.ajA tr",
  detailsLabel: "td.gG",
  detailsAddress: "[email]",
} as const;

/** Etiquetas de la fila Reply-To en los idiomas de Gmail más probables. */
export const REPLY_TO_LABEL = /^\s*(reply-?to|responder a|responder para|répondre à|antwort an)\s*:?\s*$/i;
