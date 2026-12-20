// Integridad de brands.json: cada dominio tiene evidencia y ninguna marca
// común choca con palabras normales del español.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { DEFAULT_BRANDS, isFreeMailDomain } from "../src/index.ts";

const root = join(import.meta.dirname, "../../..");
const docs = readFileSync(join(root, "docs/marcas.md"), "utf8");
const report = JSON.parse(readFileSync(join(root, "tools/brands/report/discover.json"), "utf8")) as {
  results: { id: string; findings: { domain: string; status: string }[] }[];
};
const seeds = JSON.parse(readFileSync(join(root, "tools/brands/seeds.json"), "utf8")) as { id: string; seeds: string[] }[];

/** Palabras comunes que no pueden ser marca sin homoglyphOnly (darían falsos positivos). */
const COMMON = new Set(
  "claro exito porvenir proteccion compensar coordinadora popular occidente nacional nueva social agrario libre pago seguros banco caja grupo inter envia dale lulo meta jumbo apple amazonas futuro ahorro credito tarjeta cuenta servicio cliente clientes noticias informe".split(" "),
);

describe("datos de marcas", () => {
  it("ids únicos, palabras clave en minúsculas ASCII", () => {
    const ids = DEFAULT_BRANDS.map((b) => b.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const b of DEFAULT_BRANDS) for (const k of b.keywords) expect(k, b.id).toMatch(/^[a-z0-9]+( [a-z0-9]+)*$/);
  });

  it("dominios válidos, en minúsculas, sin repetir entre marcas ni de correo gratuito", () => {
    const seen = new Map<string, string>();
    for (const b of DEFAULT_BRANDS)
      for (const d of b.domains) {
        expect(d, b.id).toMatch(/^(?=.{4,253}$)([a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,}$/);
        expect(isFreeMailDomain(d), d).toBe(false);
        expect(seen.get(d), `${d} en ${b.id} y ${seen.get(d)}`).toBeUndefined();
        seen.set(d, b.id);
      }
  });

  it("cada dominio tiene evidencia: semilla, probado por tools/brands o documentado", () => {
    const ok = new Set<string>();
    for (const s of seeds) for (const d of s.seeds) ok.add(d);
    for (const r of report.results) for (const f of r.findings) if (f.status === "probado") ok.add(f.domain);
    const missing = DEFAULT_BRANDS.flatMap((b) => b.domains.filter((d) => !ok.has(d) && !docs.includes(d)).map((d) => `${b.id}: ${d}`));
    expect(missing).toEqual([]);
  });

  it("ninguna marca que alerta por nombre es una palabra común", () => {
    for (const b of DEFAULT_BRANDS) {
      if (b.homoglyphOnly) continue;
      for (const k of b.keywords) if (!k.includes(" ")) expect(COMMON.has(k), `${b.id}: «${k}» necesita homoglyphOnly`).toBe(false);
    }
  });
});
