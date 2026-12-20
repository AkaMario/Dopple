// Correos legítimos que NO deben generar aviso.
import { describe, expect, it } from "vitest";
import { analyze } from "../src/index.ts";
import { envelope } from "./helpers.ts";

const none = (e: Parameters<typeof analyze>[0]) => {
  const v = analyze(e);
  expect(v.signals, JSON.stringify(v.signals)).toEqual([]);
};

describe("sin falsos positivos", () => {
  it("la marca escribiendo desde su dominio oficial", () => {
    none(envelope({ name: "Bancolombia", from: "alertasynotificaciones@notificacionesbancolombia.bancolombia.com" }));
    none(envelope({ name: "Mercado Libre", from: "info@mercadolibre.com.co", links: [["Ver compra", "https://www.mercadolibre.com.co/compras"]] }));
    none(envelope({ name: "Google", from: "no-reply@accounts.google.com" }));
  });

  it("nombres en ruso, ucraniano y griego", () => {
    none(envelope({ name: "Анна Павлова", from: "anna@yandex.ru" }));
    none(envelope({ name: "Олександр Шевченко", from: "o.shevchenko@ukr.net" }));
    none(envelope({ name: "Γιώργος Παπαδόπουλος", from: "giorgos@otenet.gr" }));
  });

  it("dominios IDN legítimos de un solo script", () => {
    none(envelope({ name: "Почта", from: "info@xn--80a1acny.xn--p1ai" })); // почта.рф
    none(envelope({ name: "Müller GmbH", from: "kontakt@xn--mller-kva.de" }));
  });

  it("palabras comunes que coinciden con marcas", () => {
    none(envelope({ name: "Apple Pie Bakery", from: "hola@applepie.com" }));
    none(envelope({ name: "Dian Martínez", from: "dian.martinez@gmail.com" }));
  });

  it("menciones de marcas en enlaces de comercios", () => {
    none(envelope({ name: "Tienda", from: "ventas@tienda.com", links: [["Paga con PayPal", "https://tienda.com/checkout"]] }));
  });

  it("joiners legítimos: emoji y persa", () => {
    none(envelope({ name: "Ana 👩‍💻", from: "ana@ejemplo.com" }));
    none(envelope({ name: "می‌خواهم", from: "x@ejemplo.ir" }));
  });

  it("enlace de seguimiento de clics en un correo de la propia marca", () => {
    const v = analyze(envelope({ name: "Davivienda", from: "info@davivienda.com", links: [["davivienda.com", "https://click.mailer-tracking.net/abc"]] }));
    expect(v.level).toBe("none");
  });

  it("CJK con latino", () => {
    none(envelope({ name: "東京Tokyo店", from: "x@ejemplo.jp" }));
  });
});
