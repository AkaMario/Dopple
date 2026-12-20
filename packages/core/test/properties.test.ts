// Pruebas de propiedades: cadenas Unicode aleatorias contra la normalización y el motor.
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { analyze, analyzeUrl, comparisonKey, decodePunycode, normalizeText } from "../src/index.ts";

const text = fc.string({ unit: "grapheme", maxLength: 40 });
const anyUnicode = fc.string({ unit: "binary", maxLength: 40 });

describe("propiedades", () => {
  it("normalizeText es idempotente", async () => {
    await fc.assert(fc.property(anyUnicode, (s) => normalizeText(normalizeText(s)) === normalizeText(s)));
  });

  it("comparisonKey es estable al aplicarla dos veces", async () => {
    await fc.assert(fc.property(text, (s) => comparisonKey(comparisonKey(s)) === comparisonKey(s)));
  });

  it("la clave no cambia al insertar caracteres invisibles", async () => {
    await fc.assert(
      fc.property(fc.string({ unit: "grapheme-ascii", maxLength: 20 }), fc.nat(20), (s, i) => {
        const cut = Math.min(i, s.length);
        return comparisonKey(s.slice(0, cut) + "​" + s.slice(cut)) === comparisonKey(s);
      }),
    );
  });

  it("el motor nunca lanza y el puntaje queda entre 0 y 100", async () => {
    await fc.assert(
      fc.property(anyUnicode, anyUnicode, anyUnicode, anyUnicode, (name, addr, linkText, href) => {
        const v = analyze({ version: 1, from: { displayName: name, address: addr }, replyTo: [addr], links: [{ text: linkText, href }] });
        expect(v.score).toBeGreaterThanOrEqual(0);
        expect(v.score).toBeLessThanOrEqual(100);
        analyzeUrl(href);
      }),
    );
  });

  it("punycode nunca se cuelga con entradas basura", async () => {
    await fc.assert(
      fc.property(fc.string({ maxLength: 30 }), (s) => {
        try {
          decodePunycode(s);
        } catch (e) {
          expect(e).toBeInstanceOf(RangeError);
        }
      }),
    );
  });
});
