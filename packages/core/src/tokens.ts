// Divide un texto en palabras alineadas: cada palabra conserva su forma
// original, su forma plana y su clave de comparación (skeleton).

import { normalizeText } from "./normalize.ts";
import { comparisonKey, plainForm } from "./skeleton.ts";

export interface Token {
  /** Texto original (NFKC, sin invisibles), con mayúsculas. */
  original: string;
  /** Minúsculas sin acentos, sin mapear homóglifos. */
  plain: string;
  /** Clave de comparación: lo que la palabra «parece» ser. */
  key: string;
  /**
   * Claves alternativas. La «I» mayúscula se parece a «l», así que «DIAN» da
   * «dlan»; también se guarda la clave de la palabra en minúsculas («dian»).
   */
  keys: readonly string[];
}

const MARK = /^\p{M}$/u;
const WORDLIKE = /[\p{L}\p{N}]/u;

/**
 * Un carácter separa palabras si no se parece a ninguna letra ni dígito.
 * Se decide sobre la clave, no sobre el original: «|» se parece a «l» y por
 * eso «PayPa|» es una sola palabra.
 */
function isSeparator(ch: string): boolean {
  if (MARK.test(ch)) return false;
  return !WORDLIKE.test(comparisonKey(ch));
}

export function tokenize(text: string): Token[] {
  const tokens: Token[] = [];
  let current = "";
  const flush = () => {
    if (current) {
      const key = comparisonKey(current);
      // Variantes: todo en minúsculas («I» mayúscula se parece a «l», no a «i»),
      // y solo las letras ASCII en minúsculas (en «ᏧIAN», la minúscula cheroqui
      // de «Ꮷ» ya no se parece a «d», pero la «I» sí debe leerse como «i»).
      const lower = comparisonKey(current.toLowerCase());
      const asciiLower = comparisonKey(current.replace(/[A-Z]/g, (c) => c.toLowerCase()));
      tokens.push({ original: current, plain: plainForm(current), key, keys: [...new Set([key, lower, asciiLower])] });
    }
    current = "";
  };
  for (const ch of normalizeText(text)) {
    if (isSeparator(ch)) flush();
    else current += ch;
  }
  flush();
  return tokens;
}
