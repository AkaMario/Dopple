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
  /**
   * Insignia azul de remitente verificado (BIMI con VMC). Gmail la dibuja en la
   * cabecera, fuera del cuerpo: el HTML del correo no puede crearla. Se busca
   * por su texto accesible porque las clases cambian. SIN VERIFICAR contra
   * Gmail real: ajustar con el HTML de la insignia cuando lo tengamos.
   */
  verifiedBadge: "[aria-label], [data-tooltip], img[alt]",
} as const;

/** Texto accesible de la insignia de verificado en los idiomas más probables. */
export const VERIFIED_LABEL = /\b(verified|verificad[oa]|verificou|vérifié|verifiziert)\b|verificó|ha verificado/i;

/** Etiquetas de la fila Reply-To en los idiomas de Gmail más probables. */
export const REPLY_TO_LABEL = /^\s*(reply-?to|responder a|responder para|répondre à|antwort an)\s*:?\s*$/i;
