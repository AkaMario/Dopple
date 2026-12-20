// Ataques generados para TODAS las marcas de brands.json. Si se agrega una
// marca, queda cubierta sin escribir pruebas nuevas.
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { analyze, DEFAULT_BRANDS, skeleton } from "../src/index.ts";
import type { Brand } from "../src/index.ts";
import { envelope } from "./helpers.ts";

/** Letras de otros scripts que se ven como cada letra latina (de confusables.txt). */
const LOOKALIKES = new Map<string, string[]>();
for (const [lo, hi] of [[0x0370, 0x052f], [0x13a0, 0x13ff], [0x1d00, 0x1dbf], [0x2c00, 0x2c7f], [0xa640, 0xa69f]] as const) {
  for (let cp = lo; cp <= hi; cp++) {
    const ch = String.fromCodePoint(cp);
    if (!/\p{L}/u.test(ch)) continue;
    const sk = skeleton(ch);
    if (/^[a-z]$/.test(sk)) LOOKALIKES.set(sk, [...(LOOKALIKES.get(sk) ?? []), ch]);
  }
}

const alerting = DEFAULT_BRANDS.filter((b) => !b.homoglyphOnly);
const brandArb = fc.constantFrom(...DEFAULT_BRANDS);
const label = fc.stringMatching(/^[a-z][a-z0-9]{1,10}$/);
const tld = fc.constantFrom("xyz", "top", "com", "co", "net", "info", "online");
// Dominios al azar que no son de ninguna marca ni se llaman como una («dhl.co»
// o «sura.xyz» sí deben alertar: son la marca en un dominio ajeno).
const brandWords = new Set(DEFAULT_BRANDS.flatMap((b) => b.keywords.map((k) => k.replace(/\s+/g, ""))));
const attackerDomain = fc
  .tuple(label, tld)
  .filter(([l]) => !brandWords.has(l))
  .map(([l, t]) => `${l}.${t}`)
  .filter((d) => !DEFAULT_BRANDS.some((b) => b.domains.some((x) => d === x || d.endsWith(`.${x}`))));

/** Nombre visible con la primera forma de escribir la marca («Banco de Bogota», «DIAN»). */
const shown = (b: Brand) => {
  const kw = b.keywords[0]!;
  return b.uppercaseOnly ? kw.toUpperCase() : kw.replace(/\b[a-z]/g, (c) => c.toUpperCase());
};

/** Cambia una letra del nombre por una que se ve igual. */
const withLetters = DEFAULT_BRANDS.filter((b) => [...shown(b)].some((c) => LOOKALIKES.has(c.toLowerCase())));
const homoglyphName = fc.constantFrom(...withLetters).chain((b) => {
  const name = shown(b);
  const spots = [...name].flatMap((c, i) => (LOOKALIKES.has(c.toLowerCase()) && /[a-z]/i.test(c) ? [i] : []));
  return fc.tuple(fc.constant(b), fc.constantFrom(...spots), fc.nat()).map(([brand, i, k]) => {
    const chars = [...name];
    const opts = LOOKALIKES.get(chars[i]!.toLowerCase())!;
    chars[i] = opts[k % opts.length]!;
    return { brand, name: chars.join(""), swapped: chars[i]! };
  });
});

describe("ataques generados para cada marca", () => {
  it("hay letras parecidas para casi todo el alfabeto", () => {
    expect(LOOKALIKES.size).toBeGreaterThanOrEqual(20);
  });

  it("el nombre de la marca desde un dominio ajeno es peligro", async () => {
    await fc.assert(
      fc.property(fc.constantFrom(...alerting), attackerDomain, (b, d) => {
        const v = analyze(envelope({ name: shown(b), from: `alertas@${d}` }));
        expect(v.level, `${b.id} desde ${d}`).toBe("danger");
        expect(v.signals.some((s) => s.kind === "brand-impersonation" && s.brandId === b.id)).toBe(true);
      }),
      { numRuns: 400 },
    );
  });

  it("una sola letra cambiada por un homóglifo es peligro, también en marcas de palabra común", async () => {
    await fc.assert(
      fc.property(homoglyphName, attackerDomain, ({ brand, name }, d) => {
        const v = analyze(envelope({ name, from: `info@${d}` }));
        expect(v.level, `${JSON.stringify(name)} (${brand.id})`).toBe("danger");
        expect(v.signals.some((s) => s.kind === "brand-impersonation" && s.homoglyph)).toBe(true);
      }),
      { numRuns: 600 },
    );
  });

  it("un homóglifo de otro script alerta aunque venga del dominio oficial", async () => {
    await fc.assert(
      fc.property(homoglyphName, ({ brand, name, swapped }) => {
        // Con una letra latina parecida (ᴄ, ɑ) desde el dominio oficial no hay
        // riesgo: el correo sí viene de la marca. Con otro script, sí se avisa.
        fc.pre(!/\p{Script=Latin}/u.test(swapped));
        const v = analyze(envelope({ name, from: `info@${brand.domains[0]}` }));
        expect(v.level).not.toBe("none");
      }),
      { numRuns: 200 },
    );
  });

  it("la marca dentro del dominio del atacante alerta (marca.com.atacante.xyz, marca-seguridad.co)", async () => {
    await fc.assert(
      fc.property(fc.constantFrom(...alerting.filter((b) => !b.uppercaseOnly)), attackerDomain, fc.boolean(), (b, d, dashed) => {
        const kw = b.keywords[0]!;
        // «4 72» se escribe «4-72» en un dominio; las demás, pegadas («bancodebogota»).
        const slug = /^[\d ]+$/.test(kw) ? kw.replace(/ /g, "-") : kw.replace(/\s+/g, "");
        const host = dashed ? `${slug}-seguridad.${d}` : `${b.domains[0]}.${d}`;
        const v = analyze(envelope({ name: "Servicio al cliente", from: `x@${host}` }));
        expect(v.level, host).not.toBe("none");
      }),
      { numRuns: 300 },
    );
  });

  it("un enlace que muestra el dominio oficial y lleva a otro sitio alerta", async () => {
    await fc.assert(
      fc.property(brandArb, attackerDomain, (b, d) => {
        const v = analyze(envelope({ name: "Notificaciones", from: `no-reply@${d}`, links: [[`www.${b.domains[0]}`, `https://${d}/login`]] }));
        expect(v.level).not.toBe("none");
      }),
      { numRuns: 300 },
    );
  });

  it("un espacio invisible dentro del nombre no esconde la marca", async () => {
    await fc.assert(
      fc.property(fc.constantFrom(...alerting), attackerDomain, fc.nat(), fc.constantFrom("​", "‌", "‍", "⁠", "­"), (b, d, i, inv) => {
        const name = shown(b);
        const cut = 1 + (i % Math.max(1, name.length - 1));
        const v = analyze(envelope({ name: name.slice(0, cut) + inv + name.slice(cut), from: `x@${d}` }));
        expect(v.level, JSON.stringify(name.slice(0, cut) + inv + name.slice(cut))).toBe("danger");
      }),
      { numRuns: 300 },
    );
  });
});

describe("formas de ancho completo (ａｂｃ)", () => {
  it("se leen como la letra normal: la marca desde un dominio ajeno sigue siendo peligro", async () => {
    await fc.assert(
      fc.property(fc.constantFrom(...alerting), attackerDomain, (b, d) => {
        const wide = [...shown(b)].map((c) => (/[!-~]/.test(c) ? String.fromCodePoint(c.codePointAt(0)! + 0xfee0) : c)).join("");
        expect(analyze(envelope({ name: wide, from: `x@${d}` })).level).toBe("danger");
      }),
      { numRuns: 200 },
    );
  });
});

describe("la marca legítima no alerta", () => {
  const sub = fc.option(fc.stringMatching(/^[a-z][a-z0-9-]{0,12}[a-z0-9]$/), { nil: undefined });

  it("desde cualquiera de sus dominios o subdominios, con sus propios enlaces", async () => {
    await fc.assert(
      fc.property(brandArb, fc.nat(), sub, fc.boolean(), (b, k, s, upper) => {
        const dom = b.domains[k % b.domains.length]!;
        const host = s ? `${s}.${dom}` : dom;
        const addr = `notificaciones@${upper ? host.toUpperCase() : host}`;
        const v = analyze(envelope({ name: shown(b), from: addr, links: [[`www.${dom}`, `https://www.${dom}/ayuda`], ["Ver más", `https://${host}/x`]] }));
        expect(v.signals, `${b.id} desde ${addr}`).toEqual([]);
      }),
      { numRuns: 500 },
    );
  });

  it("un dominio que se llama como la marca sí alerta (dhl.co)", () => {
    expect(analyze(envelope({ name: "Tienda", from: "ventas@dhl.co" })).level).toBe("danger");
  });

  it("menciones normales de una marca en el texto de un enlace de un comercio no alertan", async () => {
    await fc.assert(
      fc.property(brandArb, attackerDomain, (b, d) => {
        const v = analyze(envelope({ name: "Tienda Ejemplo", from: `ventas@${d}`, links: [[`Paga con ${b.name}`, `https://${d}/checkout`]] }));
        expect(v.level).toBe("none");
      }),
      { numRuns: 300 },
    );
  });
});
