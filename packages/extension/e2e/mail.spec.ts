import { expect, gmailFixture, test } from "./fixtures.ts";

const GMAIL = "https://mail.google.com/mail/u/0/#inbox/FMfcgz";

type Ctx = import("@playwright/test").BrowserContext;
// Dentro de page.evaluate corre en una página de la extensión, donde existe chrome.*.
declare const chrome: typeof browser;

async function openMail(context: Ctx, url: string, html: string) {
  const u = new URL(url);
  await context.route(`${u.origin}/**`, (route) => route.fulfill({ status: 200, contentType: "text/html; charset=utf-8", body: html }));
  const page = await context.newPage();
  await page.goto(url);
  return page;
}

const openGmail = (context: Ctx, html: string) => openMail(context, GMAIL, html);

/** Título del ícono en la pestaña con esa URL (cambia junto con el color de la esfera). */
async function badgeFor(context: Ctx, extensionId: string, urlPattern: string) {
  const ext = await context.newPage();
  await ext.goto(`chrome-extension://${extensionId}/options.html`);
  const badge = await ext.evaluate(async (pattern) => {
    const [tab] = await chrome.tabs.query({ url: pattern });
    if (!tab?.id) return null;
    return chrome.action.getTitle({ tabId: tab.id });
  }, urlPattern);
  await ext.close();
  return badge;
}

test("marca un correo con homóglifo en el remitente", async ({ context }) => {
  const page = await openGmail(context, gmailFixture("gmail-homoglyph.html"));
  const banner = page.locator("[data-doppel-banner]");
  await expect(banner).toHaveAttribute("data-doppel-level", "danger");
  // El banner va justo antes del cuerpo del mensaje.
  expect(await page.evaluate(() => document.querySelector("[data-doppel-banner]")?.nextElementSibling?.classList.contains("a3s"))).toBe(true);
});

test("no muestra nada en un correo legítimo de la marca", async ({ context }) => {
  const page = await openGmail(context, gmailFixture("gmail-legit.html"));
  await page.waitForTimeout(800);
  await expect(page.locator("[data-doppel-banner]")).toHaveCount(0);
});

test("analiza solo el mensaje sospechoso de un hilo", async ({ context }) => {
  const page = await openGmail(context, gmailFixture("gmail-thread.html"));
  const banners = page.locator("[data-doppel-banner]");
  await expect(banners).toHaveCount(1);
  await expect(banners.first()).toHaveAttribute("data-doppel-level", "danger");
  expect(await page.evaluate(() => document.querySelector("[data-doppel-banner]")?.closest(".adn")?.getAttribute("data-legacy-message-id"))).toBe("1004");
});

test("detecta un correo que se abre después de cargar Gmail", async ({ context }) => {
  const full = gmailFixture("gmail-homoglyph.html");
  const message = full.slice(full.indexOf('<div class="adn'), full.lastIndexOf("</div></div></div>"));
  const page = await openGmail(context, '<!doctype html><html><body><div role="main" id="main"></div></body></html>');
  await page.waitForTimeout(500);
  await page.evaluate((html) => {
    document.getElementById("main")!.insertAdjacentHTML("beforeend", html);
  }, message);
  await expect(page.locator("[data-doppel-banner]")).toHaveAttribute("data-doppel-level", "danger");
});

test("respeta el interruptor de las opciones", async ({ context, extensionId }) => {
  const options = await context.newPage();
  await options.goto(`chrome-extension://${extensionId}/options.html`);
  await options.locator("#enabled").uncheck();
  await expect(options.locator("#status")).not.toBeEmpty();

  const page = await openGmail(context, gmailFixture("gmail-homoglyph.html"));
  await page.waitForTimeout(800);
  await expect(page.locator("[data-doppel-banner]")).toHaveCount(0);

  await options.locator("#enabled").check();
  await expect(page.locator("[data-doppel-banner]")).toHaveCount(1);
});

test("marcas propias desde las opciones", async ({ context, extensionId }) => {
  const options = await context.newPage();
  await options.goto(`chrome-extension://${extensionId}/options.html`);
  await options.locator("#name").fill("Universidad Nacional");
  await options.locator("#keywords").fill("unal, universidad nacional");
  await options.locator("#domains").fill("unal.edu.co");
  await options.locator("#add").click();
  await expect(options.locator("#custom-list li")).toHaveCount(1);

  const html = gmailFixture("gmail-legit.html")
    .replaceAll("alertasynotificaciones@notificacionesbancolombia.bancolombia.com", "registro@un-al.xyz")
    .replaceAll('name="Bancolombia"', 'name="UNAL Admisiones"');
  const page = await openGmail(context, html);
  await expect(page.locator("[data-doppel-banner]")).toHaveAttribute("data-doppel-level", "danger");
});

test("Doppel no hace peticiones de red", async ({ context }) => {
  const requests: string[] = [];
  context.on("request", (r) => {
    if (!r.url().startsWith("https://mail.google.com/mail/") && !r.url().startsWith("chrome")) requests.push(r.url());
  });
  const page = await openGmail(context, gmailFixture("gmail-thread.html"));
  await expect(page.locator("[data-doppel-banner]")).toHaveCount(1);
  // Las únicas peticiones externas posibles serían imágenes del propio correo.
  expect(requests.filter((u) => !u.includes("bancolombia.com/logo.png"))).toEqual([]);
});

test("ícono: esfera verde en un correo legítimo y roja en uno sospechoso", async ({ context, extensionId }) => {
  const legit = await openGmail(context, gmailFixture("gmail-legit.html"));
  await legit.waitForTimeout(800);
  await expect.poll(() => badgeFor(context, extensionId, "https://mail.google.com/*")).toMatch(/no tiene señales|no impersonation/i);
  await legit.close();

  await context.unrouteAll();
  const bad = await openGmail(context, gmailFixture("gmail-homoglyph.html"));
  await expect(bad.locator("[data-doppel-banner]")).toHaveCount(1);
  await expect.poll(() => badgeFor(context, extensionId, "https://mail.google.com/*")).toMatch(/posible suplantación|possible impersonation/i);
});

test("Outlook: aviso dentro del correo", async ({ context }) => {
  const page = await openMail(context, "https://outlook.live.com/mail/0/inbox/id/AQMk", gmailFixture("outlook-homoglyph.html"));
  await expect(page.locator("[data-doppel-banner]")).toHaveAttribute("data-doppel-level", "danger");
});

test("Yahoo Mail: aviso dentro del correo", async ({ context }) => {
  const page = await openMail(context, "https://mail.yahoo.com/d/folders/1/messages/1", gmailFixture("yahoo-brand.html"));
  await expect(page.locator("[data-doppel-banner]")).toHaveAttribute("data-doppel-level", "danger");
});

test("popup en la bandeja de Gmail sin correo abierto, sin estado guardado", async ({ context, extensionId }) => {
  await openGmail(context, '<!doctype html><html><body><div role="main"><table><tr><td>Bandeja</td></tr></table></div></body></html>');
  const popup = await context.newPage();
  // El popup se abre como pestaña: se le hace creer que la pestaña activa es Gmail
  // y se borra el estado guardado para que tenga que preguntarle al content script.
  await popup.addInitScript(() => {
    const realQuery = chrome.tabs.query.bind(chrome.tabs);
    chrome.tabs.query = (async () => realQuery({ url: "https://mail.google.com/*" })) as typeof chrome.tabs.query;
  });
  await popup.goto(`chrome-extension://${extensionId}/options.html`);
  await popup.waitForTimeout(800);
  await popup.evaluate(() => chrome.storage.session.clear());
  await popup.goto(`chrome-extension://${extensionId}/popup.html`);
  await expect(popup.locator("#level")).toHaveText(/Abre un correo|Open an email/);
});

test("el aviso vuelve si Gmail redibuja el correo", async ({ context }) => {
  const page = await openGmail(context, gmailFixture("gmail-homoglyph.html"));
  await expect(page.locator("[data-doppel-banner]")).toHaveCount(1);
  // Gmail reemplaza el contenedor del cuerpo (por ejemplo al marcar como leído).
  await page.evaluate(() => {
    const wrapper = document.querySelector(".ii.gt")!;
    wrapper.replaceWith(wrapper.cloneNode(true));
  });
  await page.waitForTimeout(500);
  await expect(page.locator("[data-doppel-banner]")).toHaveCount(1);
  expect(await page.evaluate(() => document.querySelector("[data-doppel-banner]")?.nextElementSibling?.classList.contains("a3s"))).toBe(true);

  // Gmail cambia el cuerpo por otro nodo dentro del mismo contenedor.
  await page.evaluate(() => {
    const body = document.querySelector(".a3s")!;
    body.replaceWith(body.cloneNode(true));
  });
  await page.waitForTimeout(500);
  expect(await page.evaluate(() => document.querySelectorAll("[data-doppel-banner]").length)).toBe(1);
  expect(await page.evaluate(() => document.querySelector("[data-doppel-banner]")?.nextElementSibling?.classList.contains("a3s"))).toBe(true);
});
