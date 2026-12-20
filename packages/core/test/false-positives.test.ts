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

  it("correo real de Bancolombia desde infobancolombia.com (falso positivo reportado)", () => {
    none(
      envelope({
        name: "Bancolombia",
        from: "tusinformes@tubienestarfinanciero.infobancolombia.com",
        replyTo: ["tusinformes@tubienestarfinanciero.infobancolombia.com"],
        auth: "mx.google.com; dkim=pass; spf=pass; dmarc=pass (p=REJECT sp=REJECT dis=NONE)",
        links: [
          ["Conoce más", "https://www.bancolombia.com/centro-de-ayuda/canales/app-bancolombia/administrar-finanzas"],
          ["Logo Bancolombia", "https://www.bancolombia.com/personas"],
          ["¿Quieres cancelar tu suscripción?", "https://mailbancolombia.paradoc.com.co/ParadocWebVersionApp/MailSend/Unsuscribe/x"],
          ["Logo Facebook", "https://www.facebook.com/bancolombia/"],
          ["Logo X", "https://twitter.com/Bancolombia"],
          ["Logo Whatsapp", "https://api.whatsapp.com/send/?phone=573013536788"],
        ],
      }),
    );
    none(envelope({ name: "Bancolombia", from: "alertasynotificaciones@ayn.notificacionesbancolombia.com" }));
    none(envelope({ name: "Bancolombia", from: "alertasynotificaciones@an.notificacionesbancolombia.com.co" }));
  });

  it("correo de mercadeo de Bancolombia desde correobancolombia.com (falso positivo reportado)", () => {
    none(envelope({ name: "Bancolombia", from: "info@mercadeo.correobancolombia.com" }));
    none(envelope({ name: "Bancolombia", from: "info@comunicaciones.correobancolombia.com.co" }));
  });

  it("remitente verificado por el proveedor: la marca en el nombre visible sola no alerta", () => {
    const v = analyze({ ...envelope({ name: "Nequi", from: "hola@mercadeo.correosnq.com" }), providerVerified: true });
    expect(v.level).toBe("none");
    expect(v.providerVerified).toBe(true);
  });

  it("números que coinciden con 4-72 pegados no son la marca (hallado por las pruebas al azar)", () => {
    none(envelope({ name: "Bancolombia", from: "notificaciones@a-472-0.bancolombia.com" }));
    none(envelope({ name: "Pedido 472 confirmado", from: "ventas@tienda.com" }));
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
