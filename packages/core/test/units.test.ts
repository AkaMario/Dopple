import { describe, expect, it } from "vitest";
import { baseDomain, comparisonKey, decodePunycode, domainToUnicode, hostFromAddress, isSuspiciousMix, scriptOf, scriptsIn } from "../src/index.ts";
import { hostFromLinkText } from "../src/domain.ts";

describe("punycode", () => {
  it("decodifica los ejemplos conocidos", () => {
    expect(decodePunycode("bcher-kva")).toBe("bücher");
    expect(decodePunycode("mnchen-3ya")).toBe("münchen");
    expect(domainToUnicode("xn--80a1acny.xn--p1ai")).toBe("почта.рф");
  });
  it("deja intacta una etiqueta inválida", () => {
    expect(domainToUnicode("xn--!!!.com")).toBe("xn--!!!.com");
  });
});

describe("scripts", () => {
  it("identifica el script de cada carácter", () => {
    expect(scriptOf("a".codePointAt(0)!)).toBe("Latin");
    expect(scriptOf(0x0430)).toBe("Cyrillic");
    expect(scriptOf(0x03b1)).toBe("Greek");
    expect(scriptOf("1".codePointAt(0)!)).toBe("Common");
  });
  it("aplica Moderately Restrictive", () => {
    expect(isSuspiciousMix(scriptsIn("pаypal"))).toBe(true);
    expect(isSuspiciousMix(scriptsIn("пайпал"))).toBe(false);
    expect(isSuspiciousMix(scriptsIn("東京Tokyo"))).toBe(false);
    expect(isSuspiciousMix(scriptsIn("abcمرحبا"))).toBe(false); // latino + árabe se permite
    expect(isSuspiciousMix(scriptsIn("abcαβγ"))).toBe(true);
  });
});

describe("clave de comparación", () => {
  it.each([
    ["PаyPaI", "paypal"],
    ["g00gle", "google"],
    ["Bancolombía", comparisonKey("bancolombia")],
    ["раураl", "paypal"],
    ["ＧＯＯＧＬＥ", "google"],
  ])("%s → %s", (input, expected) => {
    expect(comparisonKey(input)).toBe(expected);
  });
});

describe("dominios", () => {
  it("dominio base aproximado", () => {
    expect(baseDomain("a.b.bancolombia.com")).toBe("bancolombia.com");
    expect(baseDomain("www.mercadolibre.com.co")).toBe("mercadolibre.com.co");
    expect(baseDomain("dian.gov.co")).toBe("dian.gov.co");
  });
  it("host desde dirección y texto de enlace", () => {
    expect(hostFromAddress("Juan <juan@XN--MLLER-KVA.DE>")).toBe("müller.de");
    expect(hostFromLinkText(" https://www.davivienda.com/personas ")).toBe("www.davivienda.com");
    expect(hostFromLinkText("Haz clic aquí")).toBe("");
  });
});
