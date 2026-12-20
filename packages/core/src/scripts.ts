// Paso 3 del motor: script Unicode de cada carácter y perfil «Moderately
// Restrictive» de UTS #39 para decidir si una palabra mezcla scripts.

import { SCRIPT_NAMES, SCRIPT_RANGES } from "./data/unicode.generated.ts";

/** Script de un punto de código según Scripts.txt; «Unknown» si no está asignado. */
export function scriptOf(cp: number): string {
  let lo = 0;
  let hi = SCRIPT_RANGES.length / 3 - 1;
  while (lo <= hi) {
    const mid = (lo + hi) >> 1;
    const start = SCRIPT_RANGES[mid * 3]!;
    const end = SCRIPT_RANGES[mid * 3 + 1]!;
    if (cp < start) hi = mid - 1;
    else if (cp > end) lo = mid + 1;
    else return SCRIPT_NAMES[SCRIPT_RANGES[mid * 3 + 2]!]!;
  }
  return "Unknown";
}

/** Scripts de un texto, sin Common ni Inherited (dígitos, signos, acentos). */
export function scriptsIn(s: string): Set<string> {
  const out = new Set<string>();
  for (const ch of s) {
    const sc = scriptOf(ch.codePointAt(0)!);
    if (sc !== "Common" && sc !== "Inherited") out.add(sc);
  }
  return out;
}

const HIGHLY_RESTRICTIVE_SETS: readonly ReadonlySet<string>[] = [
  new Set(["Latin", "Han", "Hiragana", "Katakana"]),
  new Set(["Latin", "Han", "Bopomofo"]),
  new Set(["Latin", "Han", "Hangul"]),
];

/**
 * Scripts «Recommended» de UAX #31 (tabla 7). Los demás (cheroqui, rúnico,
 * gótico…) son de uso limitado y no deberían aparecer junto al latino.
 */
const RECOMMENDED = new Set([
  "Arabic", "Armenian", "Bengali", "Bopomofo", "Cyrillic", "Devanagari", "Ethiopic", "Georgian", "Greek",
  "Gujarati", "Gurmukhi", "Han", "Hangul", "Hebrew", "Hiragana", "Kannada", "Katakana", "Khmer", "Lao",
  "Latin", "Malayalam", "Myanmar", "Oriya", "Sinhala", "Tamil", "Telugu", "Thaana", "Thai", "Tibetan",
]);

/**
 * true si la palabra mezcla scripts de forma sospechosa según el nivel
 * «Moderately Restrictive» de UTS #39: se permite un solo script, las
 * combinaciones CJK habituales, o latino + otro script recomendado que no sea
 * cirílico ni griego.
 */
export function isSuspiciousMix(scripts: ReadonlySet<string>): boolean {
  if (scripts.size <= 1) return false;
  for (const allowed of HIGHLY_RESTRICTIVE_SETS) {
    if ([...scripts].every((s) => allowed.has(s))) return false;
  }
  if (scripts.size === 2 && scripts.has("Latin")) {
    const other = [...scripts].find((s) => s !== "Latin")!;
    return other === "Cyrillic" || other === "Greek" || !RECOMMENDED.has(other);
  }
  return true;
}
