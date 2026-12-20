// Una prueba por fila de la tabla «Modelo de amenazas» del documento de
// arquitectura: es el criterio de «listo» de la fase 1.
import { describe, expect, it } from "vitest";
import { analyze } from "../src/index.ts";
import { CYR_A, ZWSP, envelope } from "./helpers.ts";

const kinds = (v: ReturnType<typeof analyze>) => v.signals.map((s) => s.kind).sort();

describe("modelo de amenazas", () => {
  it("homóglifo en el nombre visible", () => {
    const v = analyze(envelope({ name: `B${CYR_A}ncolombia`, from: "alertas@dominio-cualquiera.xyz" }));
    expect(v.level).toBe("danger");
    expect(kinds(v)).toEqual(["brand-impersonation", "mixed-script"]);
    expect(v.signals.find((s) => s.kind === "brand-impersonation")).toMatchObject({ brandId: "bancolombia", homoglyph: true });
  });

  it("homóglifo en el dominio (IDN en punycode)", () => {
    // xn--bncolombia-... es «bаncolombia» con «а» cirílica.
    const v = analyze(envelope({ name: "Notificaciones", from: "no-reply@xn--bncolombia-zqi.com" }));
    expect(v.level).toBe("danger");
    expect(v.signals).toContainEqual(expect.objectContaining({ kind: "brand-impersonation", field: "from-domain", homoglyph: true }));
  });

  it("scripts mezclados en una palabra cualquiera", () => {
    const v = analyze(envelope({ name: `Soporte T${CYR_A}cnico`, from: "x@ejemplo.com" }));
    expect(v.level).toBe("caution");
    expect(kinds(v)).toEqual(["mixed-script"]);
  });

  it("nombre visible engañoso desde un correo personal", () => {
    const v = analyze(envelope({ name: "Nequi Soporte", from: "nequi.soporte2025@gmail.com" }));
    expect(v.level).toBe("danger");
    expect(v.signals).toEqual([expect.objectContaining({ kind: "brand-impersonation", brandId: "nequi", homoglyph: false })]);
  });

  it("marcas en mayúsculas con «I» (que se parece a «l»)", () => {
    for (const name of ["DIAN Soporte", "NEQUI", "MICROSOFT Security"]) {
      expect(analyze(envelope({ name, from: "x@gmail.com" })).level, name).toBe("danger");
    }
  });

  it("sigla con homóglifos aunque esté en minúsculas", () => {
    const v = analyze(envelope({ name: "dia\u0578", from: "x@dominio.xyz" })); // «n» armenia
    expect(v.signals).toContainEqual(expect.objectContaining({ kind: "brand-impersonation", brandId: "dian", homoglyph: true }));
  });

  it("latino mezclado con un alfabeto de uso limitado (cheroqui)", () => {
    const v = analyze(envelope({ name: "\u13A0atos", from: "x@dominio.xyz" }));
    expect(v.signals.map((s) => s.kind)).toContain("mixed-script");
  });

  it("Reply-To desviado suma, pero solo no basta para avisar", () => {
    const v = analyze(envelope({ name: "Tienda", from: "ventas@tienda.com", replyTo: ["cobros@otro-dominio.ru"] }));
    expect(kinds(v)).toEqual(["reply-to-mismatch"]);
    expect(v.level).toBe("none");
  });

  it("enlace que muestra un dominio de marca y lleva a otro", () => {
    const v = analyze(envelope({ name: "Seguridad", from: "info@avisos-web.co", links: [["davivienda.com", "https://davivienda-seguro.xyz/login"]] }));
    expect(v.level).toBe("danger");
    expect(kinds(v)).toContain("link-mismatch");
  });

  it("caracteres invisibles dentro de la marca", () => {
    const v = analyze(envelope({ name: `Banco${ZWSP}lombia`, from: "x@dominio.xyz" }));
    expect(v.level).toBe("danger");
    expect(kinds(v)).toEqual(["brand-impersonation", "invisible-chars"]);
  });

  it("DMARC fail suma 20", () => {
    const v = analyze(envelope({ from: "a@b.com", auth: "mx.google.com; spf=pass; dkim=none; dmarc=fail (p=REJECT)" }));
    expect(v.score).toBe(20);
  });

  it("la insignia de verificado no tapa un homóglifo ni un enlace engañoso", () => {
    const homo = analyze({ ...envelope({ name: `B${CYR_A}ncolombia`, from: "alertas@dominio-cualquiera.xyz" }), providerVerified: true });
    expect(homo.level).toBe("danger");
    const link = analyze({
      ...envelope({ name: "Bancolombia", from: "info@otra-marca.com", links: [["www.bancolombia.com", "https://bancolombia-seguro.xyz/login"]] }),
      providerVerified: true,
    });
    expect(link.level).not.toBe("none");
  });
});
