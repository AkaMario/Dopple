// Lenguaje de los avisos: nunca afirmar que un remitente o dominio es falso o
// que no es de la marca; solo que no se pudo confirmar y que podría ser legítimo.
import { describe, expect, it } from "vitest";
import { describeSignal, type Lang } from "../src/index.ts";
import type { Signal, SignalField, SignalKind } from "../src/types.ts";

const KINDS: SignalKind[] = ["brand-impersonation", "mixed-script", "link-mismatch", "reply-to-mismatch", "invisible-chars", "dmarc-fail"];
const FIELDS: SignalField[] = ["display-name", "from-domain", "reply-to", "link-text", "link-href", "auth-results", "url"];
const ASSERTIVE = /no es (un |el )?(dominio )?oficial|no es legítim|es falso|es fraudulent|es una estafa|is not (an? )?official|is fake|is fraudulent|is a scam|does not come from|not legitimate/i;

const all = (lang: Lang) =>
  KINDS.flatMap((kind) =>
    FIELDS.flatMap((field) =>
      [true, false].map((homoglyph) => {
        const s: Signal = { kind, field, weight: 0, evidence: "Bancolombia", brandId: "bancolombia", homoglyph, scripts: ["Cyrillic", "Latin"], expected: "bancolombia.com", actual: "x.xyz" };
        return { s, text: describeSignal(s, lang) };
      }),
    ),
  );

describe("lenguaje prudente en los avisos", () => {
  for (const lang of ["es", "en"] as const) {
    it(`(${lang}) ninguna explicación afirma que algo es falso o no oficial`, () => {
      for (const { text } of all(lang)) expect(text).not.toMatch(ASSERTIVE);
    });

    it(`(${lang}) la marca fuera de sus dominios se explica como «no pudimos confirmar» y «podría ser legítimo»`, () => {
      for (const { s, text } of all(lang)) {
        if (s.kind !== "brand-impersonation" || s.homoglyph || s.field === "link-text") continue;
        expect(text).toMatch(lang === "es" ? /no pudimos confirmar|no está entre los dominios que conocemos/ : /could not confirm|not among the .* domains we know/);
        if (s.field === "display-name") expect(text).toMatch(lang === "es" ? /podría ser legítimo/i : /may be legitimate/i);
      }
    });
  }
});
