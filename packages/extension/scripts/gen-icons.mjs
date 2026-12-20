#!/usr/bin/env node
// Genera los PNG del ícono a partir del SVG con Chromium (Playwright).
// Uso: node scripts/gen-icons.mjs   (PW_CHROMIUM_PATH=/ruta/a/chromium si hace falta)

import { mkdir, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "@playwright/test";
import { STATES, iconSvg, wordmarkSvg } from "./icon-svg.mjs";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const browser = await chromium.launch(process.env.PW_CHROMIUM_PATH ? { executablePath: process.env.PW_CHROMIUM_PATH } : {});
const page = await browser.newPage();

async function render(svg, size, file) {
  await page.setViewportSize({ width: size, height: size });
  await page.setContent(`<html><body style="margin:0;background:transparent">${svg.replace(/width="\d+" height="\d+"/, `width="${size}" height="${size}"`)}</body></html>`);
  await mkdir(dirname(file), { recursive: true });
  await page.locator("svg").screenshot({ path: file, omitBackground: true });
}

// Ícono de la extensión (estado neutro) en los tamaños del manifest.
for (const size of [16, 32, 48, 96, 128]) await render(iconSvg("neutral"), size, join(root, "public/icon", `${size}.png`));
// Variantes por estado para el ícono de la barra (16 y 32 px).
for (const state of Object.keys(STATES)) {
  for (const size of [16, 32]) await render(iconSvg(state), size, join(root, "public/state", `${state}-${size}.png`));
}
await browser.close();

const docs = join(root, "../../docs/logo");
await mkdir(docs, { recursive: true });
await writeFile(join(docs, "doppel-icon.svg"), iconSvg("neutral") + "\n");
await writeFile(join(docs, "doppel-logo.svg"), wordmarkSvg() + "\n");
for (const state of Object.keys(STATES)) await writeFile(join(docs, `doppel-icon-${state}.svg`), iconSvg(state) + "\n");
console.log("Íconos generados en public/icon, public/state y docs/logo");
