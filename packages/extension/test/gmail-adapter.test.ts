import { readFileSync } from "node:fs";
import { join } from "node:path";
import { analyze, DEFAULT_BRANDS } from "@doppel/core";
import { beforeEach, describe, expect, it } from "vitest";
import { readOpenMessages } from "../adapters/gmail/read.ts";
import { createBanner } from "../ui/banner.ts";

const fixture = (name: string) => {
  const html = readFileSync(join(import.meta.dirname, "fixtures", name), "utf8");
  document.documentElement.innerHTML = new DOMParser().parseFromString(html, "text/html").documentElement.innerHTML;
};

describe("adaptador de Gmail", () => {
  beforeEach(() => {
    document.documentElement.innerHTML = "";
  });

  it("lee remitente, nombre visible y enlaces", () => {
    fixture("gmail-homoglyph.html");
    const [msg] = readOpenMessages(document);
    expect(msg?.envelope).toEqual({
      version: 1,
      from: { displayName: "Bаncolombia", address: "alertas@dominio-cualquiera.xyz" },
      links: [{ text: "Verificar ahora", href: "https://bancolombia-verificacion.xyz/login" }],
    });
    expect(analyze(msg!.envelope).level).toBe("danger");
  });

  it("usa el alt de las imágenes como texto del enlace", () => {
    fixture("gmail-legit.html");
    const [msg] = readOpenMessages(document);
    expect(msg?.envelope.links.map((l) => l.text)).toEqual(["www.bancolombia.com", "Bancolombia"]);
    expect(analyze(msg!.envelope).signals).toEqual([]);
  });

  it("lee varios mensajes de un hilo y el Reply-To de los detalles", () => {
    fixture("gmail-thread.html");
    const msgs = readOpenMessages(document);
    expect(msgs).toHaveLength(2);
    expect(msgs[0]!.envelope.from.address).toBe("juan@proveedor.co");
    expect(msgs[1]!.envelope.from.address).toBe("notificaciones@avisos-web.co");
    expect(msgs[1]!.envelope.replyTo).toEqual(["cobros@otro-dominio.ru"]);
    // Los mailto no se analizan como enlaces web.
    expect(msgs[1]!.envelope.links).toHaveLength(1);
    const kinds = analyze(msgs[1]!.envelope).signals.map((s) => s.kind).sort();
    // Marca en el nombre visible, en el destino del enlace y en el texto del enlace.
    expect(kinds).toEqual(["brand-impersonation", "brand-impersonation", "brand-impersonation", "link-mismatch", "reply-to-mismatch"]);
  });

  it("ignora mensajes contraídos (sin cuerpo)", () => {
    document.body.innerHTML = `<div class="adn"><span class="gD" email="a@b.com" name="A">A</span></div>`;
    expect(readOpenMessages(document)).toEqual([]);
  });
});

describe("banner", () => {
  it("no se crea si no hay riesgo", () => {
    const v = analyze({ version: 1, from: { displayName: "Ana", address: "ana@ejemplo.com" }, links: [] });
    expect(createBanner(v, { lang: "es", brands: DEFAULT_BRANDS })).toBeNull();
  });

  it("expone nivel y puntaje, y no deja el contenido del correo como HTML", () => {
    const v = analyze({
      version: 1,
      from: { displayName: "Bаncolombia <img src=x onerror=alert(1)>", address: "a@evil.xyz" },
      links: [],
    });
    const host = createBanner(v, { lang: "es", brands: DEFAULT_BRANDS })!;
    document.body.append(host);
    expect(host.dataset.doppelLevel).toBe("danger");
    expect(host.dataset.doppelScore).toBe(String(v.score));
    // Shadow root cerrado: la página no puede leerlo ni tocarlo.
    expect(host.shadowRoot).toBeNull();
    expect(document.querySelector("img")).toBeNull();
  });
});
