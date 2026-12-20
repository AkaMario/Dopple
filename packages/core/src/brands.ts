// Paso 5 del motor: buscar menciones de marcas protegidas en un texto.

import rawBrands from "./data/brands.json" with { type: "json" };
import { isSameOrSubdomain } from "./domain.ts";
import { comparisonKey } from "./skeleton.ts";
import type { Token } from "./tokens.ts";
import type { Brand } from "./types.ts";

export const DEFAULT_BRANDS: readonly Brand[] = rawBrands.brands;

export interface BrandMention {
  brand: Brand;
  /** true si el texto no es la marca escrita normalmente, sino algo que se le parece. */
  homoglyph: boolean;
  /** Palabras que coincidieron, en su forma original. */
  evidence: string;
}

interface CompiledKeyword {
  brand: Brand;
  plain: string[];
  keys: string[];
}

/**
 * Variante con cada «i» cambiada por «l». En muchas fuentes «lCETEX» se ve
 * igual que «ICETEX» y «1» como «I», pero el skeleton de Unicode no las une
 * (lleva «I» mayúscula a «l», no al revés). Una coincidencia así nunca es la
 * marca escrita normal, así que siempre cuenta como homóglifo.
 */
const iToL = (key: string) => key.replace(/i/g, "l");

const cache = new WeakMap<readonly Brand[], CompiledKeyword[]>();

function compile(brands: readonly Brand[]): CompiledKeyword[] {
  let compiled = cache.get(brands);
  if (!compiled) {
    compiled = brands.flatMap((brand) =>
      brand.keywords.map((kw) => {
        const plain = kw.toLowerCase().split(/\s+/).filter(Boolean);
        const keys = plain.map(comparisonKey);
        const out = [{ brand, plain, keys }];
        if (keys.some((k) => k.includes("i"))) out.push({ brand, plain, keys: keys.map(iToL) });
        return out;
      }).flat(),
    );
    cache.set(brands, compiled);
  }
  return compiled;
}

/**
 * Busca cada marca como secuencia de palabras («mercado libre») o como una
 * sola palabra pegada («mercadolibre»), comparando por clave de skeleton.
 */
export function findBrandMentions(tokens: readonly Token[], brands: readonly Brand[]): BrandMention[] {
  const found = new Map<string, BrandMention>();
  for (const kw of compile(brands)) {
    for (let i = 0; i < tokens.length; i++) {
      let matched: Token[] | undefined;
      const window = tokens.slice(i, i + kw.keys.length);
      if (window.length === kw.keys.length && window.every((t, j) => t.keys.includes(kw.keys[j]!))) matched = window;
      // Pegada en una sola palabra («mercadolibre»), salvo si son solo cifras:
      // «4 72» no debe coincidir con cualquier «472» (un pedido, una calle).
      else if (kw.keys.length > 1 && !/^[\d ]+$/.test(kw.plain.join(" ")) && tokens[i]!.keys.includes(kw.keys.join(""))) matched = [tokens[i]!];
      if (!matched) continue;

      const plainText = matched.map((t) => t.plain).join(matched.length > 1 ? " " : "");
      const expected = kw.plain.join(matched.length > 1 ? " " : "");
      const homoglyph = plainText !== expected;
      const original = matched.map((t) => t.original).join(" ");
      if (kw.brand.homoglyphOnly && !homoglyph) continue;
      // Escrita con homóglifos, la sigla es sospechosa también en minúsculas.
      if (kw.brand.uppercaseOnly && !homoglyph && original !== original.toUpperCase()) continue;

      const prev = found.get(kw.brand.id);
      // Si la misma marca aparece varias veces, quedarse con la mención con homóglifos.
      if (!prev || (homoglyph && !prev.homoglyph)) {
        found.set(kw.brand.id, { brand: kw.brand, homoglyph, evidence: original });
      }
    }
  }
  return [...found.values()];
}

export function isOfficialHost(host: string, brand: Brand): boolean {
  return brand.domains.some((d) => isSameOrSubdomain(host, d));
}

/** Marca protegida a la que pertenece un host oficial, si alguna. */
export function brandOfHost(host: string, brands: readonly Brand[]): Brand | undefined {
  return brands.find((b) => isOfficialHost(host, b));
}
