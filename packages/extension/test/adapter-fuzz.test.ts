// Robustez de los adaptadores: HTML de correo roto, recortado o mezclado al
// azar nunca debe hacer fallar la lectura, y lo que se lea debe ser coherente.
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { analyze } from "@doppel/core";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { gmailAdapter } from "../adapters/gmail/read.ts";
import { outlookAdapter } from "../adapters/outlook/read.ts";
import { yahooAdapter } from "../adapters/yahoo/read.ts";

const dir = join(import.meta.dirname, "fixtures");
const fixtures = readdirSync(dir)
  .filter((f) => f.endsWith(".html"))
  .map((f) => ({ name: f, html: readFileSync(join(dir, f), "utf8") }));
const adapters = [gmailAdapter, outlookAdapter, yahooAdapter];

function load(html: string) {
  document.documentElement.innerHTML = new DOMParser().parseFromString(html, "text/html").documentElement.innerHTML;
}

function readAll() {
  for (const a of adapters) {
    for (const m of a.readOpenMessages(document)) {
      // Lo leído siempre debe poder analizarse y apuntar a nodos del documento.
      expect(m.element.contains(m.body)).toBe(true);
      expect(typeof m.envelope.from.address).toBe("string");
      const v = analyze(m.envelope);
      expect(v.score).toBeGreaterThanOrEqual(0);
    }
  }
}

describe("adaptadores ante HTML roto", () => {
  it("HTML recortado en cualquier punto", async () => {
    await fc.assert(
      fc.property(fc.constantFrom(...fixtures), fc.double({ min: 0, max: 1, noNaN: true }), (f, cut) => {
        load(f.html.slice(0, Math.floor(f.html.length * cut)));
        readAll();
      }),
      { numRuns: 150 },
    );
  });

  it("nodos borrados o atributos quitados al azar", async () => {
    await fc.assert(
      fc.property(fc.constantFrom(...fixtures), fc.array(fc.tuple(fc.nat(), fc.boolean()), { maxLength: 12 }), (f, ops) => {
        load(f.html);
        for (const [n, removeNode] of ops) {
          const all = [...document.body.querySelectorAll("*")];
          if (!all.length) break;
          const el = all[n % all.length]!;
          if (removeNode) el.remove();
          else for (const a of [...el.attributes]) el.removeAttribute(a.name);
        }
        readAll();
      }),
      { numRuns: 200 },
    );
  });

  it("texto y atributos hostiles en el remitente y los enlaces", async () => {
    const hostile = fc.string({ unit: "binary", maxLength: 60 });
    await fc.assert(
      fc.property(hostile, hostile, hostile, (name, email, href) => {
        const a = document.createElement("a");
        a.setAttribute("href", href);
        a.textContent = name;
        document.body.innerHTML = `<div class="adn" data-message-id="#m"><div class="gE"><h3 class="iw"><span class="gD"></span></h3></div><div class="ii gt"><div class="a3s"></div></div></div>`;
        const s = document.querySelector(".gD")!;
        s.setAttribute("email", email);
        s.setAttribute("name", name);
        s.textContent = name;
        document.querySelector(".a3s")!.append(a);
        readAll();
      }),
      { numRuns: 200 },
    );
  });

  it("un correo muy grande se lee en poco tiempo", () => {
    const links = Array.from({ length: 3000 }, (_, i) => `<a href="https://tienda${i}.example.com/p?id=${i}">Producto ${i} en oferta</a>`).join(" ");
    load(`<div class="adn" data-message-id="#m"><div class="gE"><h3 class="iw"><span class="gD" email="ofertas@tienda.example.com" name="Tienda">Tienda</span></h3></div><div class="ii gt"><div class="a3s">${links}</div></div></div>`);
    const t0 = performance.now();
    const [m] = gmailAdapter.readOpenMessages(document);
    analyze(m!.envelope);
    expect(performance.now() - t0).toBeLessThan(1500);
  });
});
