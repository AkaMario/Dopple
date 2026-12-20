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

describe("aviso: confiar en un dominio", () => {
  const legitSender = { displayName: "Bancolombia", address: "tusinformes@tubienestarfinanciero.otrodominio.com" };

  it("pide confirmación y entrega marca y dominio base", () => {
    const v = analyze({ version: 1, from: legitSender, links: [] });
    let trusted: [string, string] | undefined;
    const host = createBanner(v, { lang: "es", brands: DEFAULT_BRANDS, sender: legitSender, onTrust: (b, d) => (trusted = [b, d]), shadowMode: "open" })!;
    document.body.append(host);
    const root = host.shadowRoot!;
    expect(root.textContent).toContain("Dominios que conocemos de Bancolombia");
    const trust = [...root.querySelectorAll("button")].find((b) => b.textContent?.includes("confiar en otrodominio.com"))!;
    trust.click();
    expect(trusted).toBeUndefined();
    [...root.querySelectorAll("button")].find((b) => b.textContent === "Sí, confiar")!.click();
    expect(trusted).toEqual(["bancolombia", "otrodominio.com"]);
  });

  it("no ofrece confiar si la marca está escrita con homóglifos", () => {
    const s = { displayName: "Bаncolombia", address: "a@evil.xyz" };
    const host = createBanner(analyze({ version: 1, from: s, links: [] }), { lang: "es", brands: DEFAULT_BRANDS, sender: s, onTrust: () => {}, shadowMode: "open" })!;
    expect([...host.shadowRoot!.querySelectorAll("button")].some((b) => b.textContent?.includes("confiar"))).toBe(false);
  });

  it("el dominio confiado deja de generar aviso", async () => {
    const { brandsFor, DEFAULT_SETTINGS } = await import("../lib/settings.ts");
    const brands = brandsFor({ ...DEFAULT_SETTINGS, trusted: [{ brandId: "bancolombia", domain: "otrodominio.com" }] });
    expect(analyze({ version: 1, from: legitSender, links: [] }, { brands }).level).toBe("none");
  });
});

describe("aviso: correo gratuito", () => {
  it("nunca ofrece confiar en gmail.com u outlook.com", () => {
    for (const address of ["nequi.soporte@gmail.com", "x@outlook.com", "y@yahoo.com.co"]) {
      const s = { displayName: "Nequi", address };
      const host = createBanner(analyze({ version: 1, from: s, links: [] }), { lang: "es", brands: DEFAULT_BRANDS, sender: s, onTrust: () => {}, shadowMode: "open" })!;
      expect([...host.shadowRoot!.querySelectorAll("button")].some((b) => b.textContent?.includes("confiar")), address).toBe(false);
    }
  });
});

describe("aviso: minimizar y ver detalles", () => {
  it("al cerrar queda una barra con «Ver detalles» que lo vuelve a abrir", () => {
    const s = { displayName: "Nequi", address: "x@gmail.com" };
    const states: boolean[] = [];
    const host = createBanner(analyze({ version: 1, from: s, links: [] }), { lang: "es", brands: DEFAULT_BRANDS, sender: s, onToggle: (c) => states.push(c), shadowMode: "open" })!;
    document.body.append(host);
    const root = host.shadowRoot!;
    const button = (text: string) => [...root.querySelectorAll("button")].find((b) => b.textContent === text || b.getAttribute("aria-label") === text)!;
    button("Minimizar aviso").click();
    expect(host.isConnected).toBe(true);
    expect(host.dataset.doppelCollapsed).toBe("true");
    button("Ver detalles").click();
    expect(host.dataset.doppelCollapsed).toBe("false");
    expect(states).toEqual([true, false]);
  });

  it("se puede crear ya minimizado", () => {
    const s = { displayName: "Nequi", address: "x@gmail.com" };
    const host = createBanner(analyze({ version: 1, from: s, links: [] }), { lang: "es", brands: DEFAULT_BRANDS, sender: s, collapsed: true, shadowMode: "open" })!;
    expect(host.dataset.doppelCollapsed).toBe("true");
  });
});

describe("insignia de remitente verificado (Gmail)", () => {
  const mail = (header: string, name = "Bancolombia", body = "<p>Hola</p>") => {
    document.body.innerHTML = `<div class="adn" data-message-id="#m1"><div class="gE"><h3 class="iw"><span class="gD" email="info@mercadeo.correobancolombia.com" name="${name}">${name}</span>${header}</h3></div><div class="ii gt"><div class="a3s">${body}</div></div></div>`;
    return readOpenMessages(document)[0]!;
  };

  it("la lee de la cabecera y baja la alerta por marca en el nombre", () => {
    const msg = mail(`<span role="img" aria-label="Remitente verificado"></span>`);
    expect(msg.envelope.providerVerified).toBe(true);
  });

  it("no la cuenta si no está, si viene del cuerpo o si es parte del nombre visible", () => {
    expect(mail("").envelope.providerVerified).toBeUndefined();
    expect(mail("", "Bancolombia", `<img alt="Verified sender" src="x.png">`).envelope.providerVerified).toBeUndefined();
    expect(mail(`<span data-tooltip="Bancolombia verificado"></span>`, "Bancolombia verificado").envelope.providerVerified).toBeUndefined();
  });
});
