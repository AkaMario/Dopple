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

/** ¿Se ve (tiene caja) el elemento con esa clase dentro del Shadow DOM cerrado? Usa CDP, que sí entra. */
async function shadowVisible(page: import("@playwright/test").Page, cls: string): Promise<boolean> {
  const cdp = await page.context().newCDPSession(page);
  type N = { nodeId: number; attributes?: string[]; children?: N[]; shadowRoots?: N[] };
  const { root } = (await cdp.send("DOM.getDocument", { depth: -1, pierce: true })) as { root: N };
  const find = (n: N): N | undefined => {
    const a = n.attributes ?? [];
    const i = a.indexOf("class");
    if (i >= 0 && a[i + 1]!.split(/\s+/).includes(cls)) return n;
    for (const c of [...(n.shadowRoots ?? []), ...(n.children ?? [])]) {
      const f = find(c);
      if (f) return f;
    }
    return undefined;
  };
  const node = find(root);
  if (!node) return false;
  try {
    await cdp.send("DOM.getBoxModel", { nodeId: node.nodeId });
    return true;
  } catch {
    return false; // sin caja: display none
  } finally {
    await cdp.detach();
  }
}

test("abierto no muestra la barra «Ver detalles»; minimizado solo la barra", async ({ context }) => {
  const page = await openGmail(context, gmailFixture("gmail-homoglyph.html"));
  const banner = page.locator("[data-doppel-banner]");
  await expect(banner).toHaveAttribute("data-doppel-collapsed", "false");
  const open = (await banner.boundingBox())!;
  expect(await shadowVisible(page, "mini")).toBe(false);
  // El Shadow DOM es cerrado: se pulsa la × por su posición (esquina superior derecha).
  // El recuadro mide como máximo 760 px aunque el host ocupe todo el ancho.
  const right = open.x + Math.min(open.width, 760);
  await page.mouse.click(right - 26, open.y + 26);
  await expect(banner).toHaveAttribute("data-doppel-collapsed", "true");
  const mini = (await banner.boundingBox())!;
  // Minimizado es solo la barra; abierto es solo el aviso (sin la barra debajo).
  expect(mini.height).toBeLessThan(60);
  expect(await shadowVisible(page, "mini")).toBe(true);
  expect(await shadowVisible(page, "head")).toBe(false);
  expect(open.height - mini.height).toBeGreaterThan(100);
  await page.mouse.click(right - 50, mini.y + mini.height / 2);
  await expect(banner).toHaveAttribute("data-doppel-collapsed", "false");
  expect((await banner.boundingBox())!.height).toBe(open.height);
});
