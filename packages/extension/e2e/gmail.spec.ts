import { expect, gmailFixture, test } from "./fixtures.ts";

const GMAIL = "https://mail.google.com/mail/u/0/#inbox/FMfcgz";

async function openGmail(context: import("@playwright/test").BrowserContext, html: string) {
  await context.route("https://mail.google.com/mail/**", (route) =>
    route.fulfill({ status: 200, contentType: "text/html; charset=utf-8", body: html }),
  );
  const page = await context.newPage();
  await page.goto(GMAIL);
  return page;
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
