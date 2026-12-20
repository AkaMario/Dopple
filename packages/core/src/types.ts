/**
 * Contrato estable entre el adaptador (que lee el DOM del proveedor de correo)
 * y el motor. Si cambia de forma incompatible, se sube `version`.
 */
export interface EmailEnvelope {
  version: 1;
  from: {
    /** Nombre visible tal como lo muestra el proveedor, p. ej. «Bancolombia». */
    displayName: string;
    /** Dirección del remitente, p. ej. alertas@dominio.xyz. */
    address: string;
  };
  /** Direcciones de Reply-To, si el encabezado existe. */
  replyTo?: readonly string[];
  /** Valor crudo de Authentication-Results, si está disponible. */
  authResults?: string;
  /** Enlaces del cuerpo: texto visible y destino real. */
  links: readonly EmailLink[];
  /**
   * El proveedor muestra al remitente como verificado (en Gmail, la insignia
   * azul de BIMI con certificado VMC: el dueño del dominio demostró que la
   * marca del logo es suya). Lo lee el adaptador de la interfaz del proveedor,
   * nunca del cuerpo del correo.
   */
  providerVerified?: boolean;
}

export interface EmailLink {
  text: string;
  href: string;
}

export type SignalKind =
  | "brand-impersonation"
  | "mixed-script"
  | "link-mismatch"
  | "reply-to-mismatch"
  | "invisible-chars"
  | "dmarc-fail";

/** Campo del sobre donde apareció la señal. */
export type SignalField =
  | "display-name"
  | "from-domain"
  | "reply-to"
  | "link-text"
  | "link-href"
  | "auth-results"
  | "url";

export interface Signal {
  kind: SignalKind;
  field: SignalField;
  /** Puntos que aporta esta señal antes de aplicar topes. */
  weight: number;
  /** Texto donde se detectó (ya normalizado, con invisibles visibles como \u{...}). */
  evidence: string;
  /** Id de la marca suplantada, para brand-impersonation. */
  brandId?: string;
  /** true si la marca se escribió con caracteres que solo se le parecen. */
  homoglyph?: boolean;
  /** Scripts encontrados, para mixed-script. */
  scripts?: readonly string[];
  /** Dominio esperado y dominio real, para link-mismatch y reply-to-mismatch. */
  expected?: string;
  actual?: string;
}

export type RiskLevel = "none" | "caution" | "danger";

export interface Verdict {
  version: 1;
  /** 0 a 100. */
  score: number;
  level: RiskLevel;
  signals: readonly Signal[];
  unicodeVersion: string;
  /** El proveedor marcó al remitente como verificado (ver EmailEnvelope). */
  providerVerified?: boolean;
}

export interface Brand {
  id: string;
  name: string;
  /** Formas de escribir la marca, en minúsculas ASCII; varias palabras separadas por espacio. */
  keywords: readonly string[];
  /** Dominios oficiales: el dominio y todos sus subdominios cuentan como legítimos. */
  domains: readonly string[];
  /** Solo alertar si la marca está escrita con homóglifos (marcas que son palabras comunes, como «apple»). */
  homoglyphOnly?: boolean;
  /** Solo alertar si la palabra está en mayúsculas (siglas que también son nombres, como «DIAN»). */
  uppercaseOnly?: boolean;
}
