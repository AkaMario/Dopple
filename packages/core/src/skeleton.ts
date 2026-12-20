// Paso 4 del motor: skeleton de UTS #39 y una clave de comparación que además
// ignora mayúsculas y acentos, para comparar texto contra marcas protegidas.

import { CONFUSABLE_PAIRS } from "./data/unicode.generated.ts";
import { normalizeText } from "./normalize.ts";

let table: Map<number, string> | undefined;
function confusables(): Map<number, string> {
  table ??= new Map(CONFUSABLE_PAIRS);
  return table;
}

/** skeleton(X) de UTS #39: NFD, sustituir cada carácter por su prototipo, NFD. */
export function skeleton(s: string): string {
  const map = confusables();
  let out = "";
  for (const ch of s.normalize("NFD")) out += map.get(ch.codePointAt(0)!) ?? ch;
  return out.normalize("NFD");
}

const MARKS = /\p{M}/gu;

/**
 * Clave para comparar con marcas: skeleton, minúsculas, skeleton otra vez
 * (porque «0»→«O» solo coincide con «o» después de bajar a minúsculas) y sin
 * marcas combinantes. «PаyPaI», «g00gle» y «Bancolombía» dan «paypal»,
 * «google» y «bancolombia».
 */
export function comparisonKey(s: string): string {
  // Repetir hasta un punto fijo: NFKC puede convertir un prototipo en otro
  // carácter con prototipo propio («%» → «º/₀» → «o/o»).
  let key = keyOnce(s);
  for (let i = 0; i < 4; i++) {
    const next = keyOnce(key);
    if (next === key) break;
    key = next;
  }
  return key;
}

function keyOnce(s: string): string {
  return skeleton(skeleton(normalizeText(s)).toLowerCase()).replace(MARKS, "");
}

/** Forma «plana» del texto: minúsculas sin acentos, sin mapear homóglifos. */
export function plainForm(s: string): string {
  return normalizeText(s).toLowerCase().normalize("NFD").replace(MARKS, "");
}
