// Todos los selectores del DOM de Gmail viven aquí. Si Gmail cambia su HTML,
// este es el único archivo que debería tocarse (y los fixtures de las pruebas).

export const GMAIL = {
  /** Un mensaje expandido dentro de una conversación. */
  message: "div.adn",
  /** Cabecera del mensaje; el remitente es el primer span con atributo email. */
  header: ".gE, h3.iw",
  sender: "span.gD[email]",
  /** Cuerpo del mensaje. */
  body: "div.a3s",
  /** Tabla de detalles que aparece al pulsar «Mostrar detalles». */
  detailsRow: "table.ajA tr",
  detailsLabel: "td.gG",
  detailsAddress: "[email]",
} as const;

/** Etiquetas de la fila Reply-To en los idiomas de Gmail más probables. */
export const REPLY_TO_LABEL = /^\s*(reply-?to|responder a|responder para|répondre à|antwort an)\s*:?\s*$/i;
