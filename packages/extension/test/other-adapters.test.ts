import { readFileSync } from "node:fs";
import { join } from "node:path";
import { analyze } from "@doppel/core";
import { describe, expect, it } from "vitest";
import { adapterForUrl } from "../adapters/index.ts";
import { readOutlookMessages } from "../adapters/outlook/read.ts";
import { readYahooMessages } from "../adapters/yahoo/read.ts";

const load = (name: string) => {
  const html = readFileSync(join(import.meta.dirname, "fixtures", name), "utf8");
  document.documentElement.innerHTML = new DOMParser().parseFromString(html, "text/html").documentElement.innerHTML;
};

describe("Outlook", () => {
  it("lee remitente con homóglifo y desenvuelve Safe Links", () => {
    load("outlook-homoglyph.html");
    const [msg] = readOutlookMessages(document);
    expect(msg?.envelope.from).toEqual({ displayName: "Bаncolombia", address: "alertas@dominio-cualquiera.xyz" });
    expect(msg?.envelope.links).toEqual([{ text: "Verificar ahora", href: "https://bancolombia-verificacion.xyz/login" }]);
    expect(analyze(msg!.envelope).level).toBe("danger");
  });

  it("lee «Nombre <dirección>» en texto y no avisa en un correo legítimo", () => {
    load("outlook-legit.html");
    const [msg] = readOutlookMessages(document);
    expect(msg?.envelope.from).toEqual({ displayName: "Microsoft account team", address: "account-security-noreply@accountprotection.microsoft.com" });
    expect(analyze(msg!.envelope).signals).toEqual([]);
  });
});

describe("Yahoo Mail", () => {
  it("lee el remitente del email-pill", () => {
    load("yahoo-brand.html");
    const [msg] = readYahooMessages(document);
    expect(msg?.envelope.from).toEqual({ displayName: "Nequi Soporte", address: "nequi.soporte2026@gmail.com" });
    expect(analyze(msg!.envelope).level).toBe("danger");
  });
});

describe("elección de adaptador", () => {
  it.each([
    ["https://mail.google.com/mail/u/0/#inbox", "gmail"],
    ["https://outlook.live.com/mail/0/inbox", "outlook"],
    ["https://outlook.office.com/mail/", "outlook"],
    ["https://mail.yahoo.com/d/folders/1", "yahoo"],
    ["https://example.com/", undefined],
    ["http://mail.google.com/", undefined],
  ])("%s → %s", (url, id) => {
    expect(adapterForUrl(url)?.id).toBe(id);
  });
});
