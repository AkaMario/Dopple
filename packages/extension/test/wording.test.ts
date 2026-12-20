// Ningún texto de la interfaz afirma que un remitente o dominio es falso.
import { describe, expect, it } from "vitest";
import { STRINGS } from "../ui/strings.ts";

const ASSERTIVE = /no es (un |el )?(dominio )?oficial|no es legítim|es falso|es fraudulent|es una estafa|is not (an? )?official|is fake|is fraudulent|is a scam|does not come from|not legitimate/i;

describe("lenguaje prudente en la interfaz", () => {
  for (const [lang, table] of Object.entries(STRINGS)) {
    it(`(${lang}) sin afirmaciones de falsedad`, () => {
      for (const [key, v] of Object.entries(table)) {
        const text = typeof v === "function" ? (v as (...a: string[]) => string)("ejemplo.com", "Marca") : v;
        expect(text, key).not.toMatch(ASSERTIVE);
      }
    });
  }

  it("el pie del aviso aclara que es una estimación, no una certificación", () => {
    expect(STRINGS.es.bannerFoot).toMatch(/estimación.*no certifica/i);
    expect(STRINGS.en.bannerFoot).toMatch(/estimate.*does not certify/i);
  });
});
