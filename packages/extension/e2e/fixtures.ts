import { readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { test as base, chromium, type BrowserContext } from "@playwright/test";

const extensionPath = resolve(import.meta.dirname, "../.output/chrome-mv3");
const fixturesDir = resolve(import.meta.dirname, "../test/fixtures");

export const gmailFixture = (name: string) => readFileSync(join(fixturesDir, name), "utf8");

/**
 * Chromium con la extensión cargada. En CI se usa el Chromium de Playwright;
 * en local se puede apuntar a otro navegador Chromium con PW_CHROMIUM_PATH
 * (Chrome estable ya no acepta --load-extension; Brave y Chromium sí).
 */
export const test = base.extend<{ context: BrowserContext; extensionId: string }>({
  context: async ({}, use) => {
    const context = await chromium.launchPersistentContext("", {
      ...(process.env.PW_CHROMIUM_PATH ? { executablePath: process.env.PW_CHROMIUM_PATH } : { channel: "chromium" }),
      headless: true,
      args: [`--disable-extensions-except=${extensionPath}`, `--load-extension=${extensionPath}`],
    });
    // Ningún correo web real se contacta: lo que no responda un fixture recibe un 404.
    for (const origin of ["https://mail.google.com", "https://outlook.live.com", "https://mail.yahoo.com"]) {
      await context.route(`${origin}/**`, (route) => route.fulfill({ status: 404, body: "" }));
    }
    await use(context);
    await context.close();
  },
  extensionId: async ({ context }, use) => {
    const page = await context.newPage();
    await page.goto("chrome://extensions");
    const id = await page.evaluate(() => {
      const mgr = document.querySelector("extensions-manager");
      const list = mgr?.shadowRoot?.querySelector("extensions-item-list");
      return list?.shadowRoot?.querySelector("extensions-item")?.id ?? "";
    });
    await page.close();
    if (!id) throw new Error("No se encontró la extensión cargada");
    await use(id);
  },
});

export const expect = test.expect;
