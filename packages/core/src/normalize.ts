// Paso 1 del motor: normalización y caracteres invisibles.

/** Controles bidi: sospechosos en cualquier posición de un nombre o dominio. */
const BIDI_CONTROL = /[‪-‮⁦-⁩‎‏؜]/u;

/** Caracteres de formato (Cf) y rellenos que se ven como nada. */
const INVISIBLE = /[\p{Cf}ᅟᅠㅤﾠ⠀]/gu;

/** ZWNJ y ZWJ son legítimos en persa, índico y emoji: solo cuentan entre letras latinas. */
const JOINERS = new Set([0x200c, 0x200d]);

const LETTER = /[\p{L}\p{M}\p{N}]/u;
const LATIN_LETTER = /\p{Script=Latin}/u;

/**
 * NFKC sin caracteres invisibles. No cambia mayúsculas.
 *
 * NFKC se aplica solo cuando el resultado es ASCII visible (ａ→a, 𝐁→B, ﬁ→fi,
 * ²→2). Si no, el carácter se deja como está: NFKC convierte algunos
 * homóglifos en algo que ya no se parece a la letra que imitan («ϲ» sigma
 * lunada → «ς», que no se parece a «c») o en «espacio + diacrítico» («ͺ» →
 * « ͅ», que parte la palabra en dos y esconde la marca). Sin convertir, el
 * skeleton los compara con la letra a la que se parecen.
 */
export function normalizeText(s: string): string {
  return s
    .normalize("NFC")
    .replace(/[^\s]/gu, (c) => {
      const k = c.normalize("NFKC");
      return k !== c && /^[!-~]+$/.test(k) ? k : c;
    })
    .normalize("NFC")
    .replace(INVISIBLE, "");
}

/** Escapa los caracteres invisibles para mostrarlos como evidencia. */
export function revealInvisible(s: string): string {
  return s.replace(INVISIBLE, (c) => `\\u{${c.codePointAt(0)!.toString(16).toUpperCase()}}`);
}

/**
 * Cuenta caracteres invisibles colocados dentro de una palabra (entre dos letras)
 * y controles bidi en cualquier posición.
 */
export function countSuspiciousInvisible(s: string): number {
  const chars = [...s.normalize("NFC")];
  let count = 0;
  for (let i = 0; i < chars.length; i++) {
    const c = chars[i]!;
    if (BIDI_CONTROL.test(c)) {
      count++;
      continue;
    }
    INVISIBLE.lastIndex = 0;
    if (!INVISIBLE.test(c)) continue;
    // Buscar la letra visible más cercana a cada lado, saltando otros invisibles.
    let a = i - 1;
    while (a >= 0 && isInvisible(chars[a]!)) a--;
    let b = i + 1;
    while (b < chars.length && isInvisible(chars[b]!)) b++;
    const prev = chars[a];
    const next = chars[b];
    if (!prev || !next || !LETTER.test(prev) || !LETTER.test(next)) continue;
    if (JOINERS.has(c.codePointAt(0)!) && !(LATIN_LETTER.test(prev) && LATIN_LETTER.test(next))) continue;
    count++;
  }
  return count;
}

function isInvisible(c: string): boolean {
  INVISIBLE.lastIndex = 0;
  return INVISIBLE.test(c);
}
