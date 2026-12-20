#!/usr/bin/env node
// Descarga confusables.txt y Scripts.txt de una versión fija de Unicode y los
// compila a src/data/unicode.generated.ts. El resultado se versiona en git para
// que el build no dependa de la red; este script solo se corre al subir de versión.
//
// Uso: node scripts/gen-unicode.mjs [--offline]
//   --offline  usa la copia en .unicode-cache/ sin descargar.

import { mkdir, readFile, writeFile } from "node:fs/promises";
import { existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const UNICODE_VERSION = "17.0.0";
const SOURCES = {
  confusables: `https://www.unicode.org/Public/${UNICODE_VERSION}/security/confusables.txt`,
  scripts: `https://www.unicode.org/Public/${UNICODE_VERSION}/ucd/Scripts.txt`,
};

const here = dirname(fileURLToPath(import.meta.url));
const pkgRoot = join(here, "..");
const cacheDir = join(pkgRoot, ".unicode-cache", UNICODE_VERSION);
const outFile = join(pkgRoot, "src", "data", "unicode.generated.ts");
const offline = process.argv.includes("--offline");

async function fetchCached(name, url) {
  const file = join(cacheDir, `${name}.txt`);
  if (existsSync(file)) return readFile(file, "utf8");
  if (offline) throw new Error(`Falta ${file} y se pidió --offline`);
  const res = await fetch(url);
  if (!res.ok) throw new Error(`${url}: HTTP ${res.status}`);
  const text = await res.text();
  await mkdir(cacheDir, { recursive: true });
  await writeFile(file, text);
  return text;
}

function checkVersion(text, name) {
  // Las dos tablas declaran su versión en la cabecera; si no coincide, abortar.
  const head = text.slice(0, 400);
  if (!head.includes(UNICODE_VERSION.replace(/\.0$/, "")))
    throw new Error(`${name} no parece ser de Unicode ${UNICODE_VERSION}`);
}

const hexToCp = (h) => Number.parseInt(h, 16);

// Escapa todo lo que no sea ASCII imprimible: el archivo generado no debe
// contener homóglifos ni controles bidi crudos (ataques tipo "Trojan Source").
function jsString(s) {
  let out = '"';
  for (const ch of s) {
    const cp = ch.codePointAt(0);
    if (ch === '"' || ch === "\\") out += "\\" + ch;
    else if (cp >= 0x20 && cp < 0x7f) out += ch;
    else out += `\\u{${cp.toString(16)}}`;
  }
  return out + '"';
}

function parseConfusables(text) {
  const entries = [];
  for (const raw of text.split("\n")) {
    const line = raw.replace(/^﻿/, "").split("#")[0].trim();
    if (!line) continue;
    const [src, target] = line.split(";").map((f) => f.trim());
    const srcCps = src.split(/\s+/).map(hexToCp);
    if (srcCps.length !== 1) throw new Error(`Fuente de más de un carácter: ${raw}`);
    const tgt = String.fromCodePoint(...target.split(/\s+/).map(hexToCp));
    entries.push([srcCps[0], tgt]);
  }
  entries.sort((a, b) => a[0] - b[0]);
  return entries;
}

function parseScripts(text) {
  const ranges = [];
  for (const raw of text.split("\n")) {
    const line = raw.split("#")[0].trim();
    if (!line) continue;
    const [range, script] = line.split(";").map((f) => f.trim());
    const [a, b = a] = range.split("..");
    ranges.push([hexToCp(a), hexToCp(b), script]);
  }
  ranges.sort((x, y) => x[0] - y[0]);
  // Fusionar rangos contiguos del mismo script.
  const merged = [];
  for (const r of ranges) {
    const last = merged.at(-1);
    if (last && last[2] === r[2] && last[1] + 1 === r[0]) last[1] = r[1];
    else merged.push([...r]);
  }
  return merged;
}

const confusablesText = await fetchCached("confusables", SOURCES.confusables);
const scriptsText = await fetchCached("Scripts", SOURCES.scripts);
checkVersion(confusablesText, "confusables.txt");
checkVersion(scriptsText, "Scripts.txt");

const confusables = parseConfusables(confusablesText);
const scriptRanges = parseScripts(scriptsText);
const scriptNames = [...new Set(scriptRanges.map((r) => r[2]))].sort();
const scriptIndex = new Map(scriptNames.map((n, i) => [n, i]));

let out = "";
out += "// ARCHIVO GENERADO por scripts/gen-unicode.mjs. No editar a mano.\n";
out += `// Fuentes: ${SOURCES.confusables}\n//          ${SOURCES.scripts}\n\n`;
out += `export const UNICODE_VERSION = ${jsString(UNICODE_VERSION)};\n\n`;
out += "/** Nombres de script (valor de la propiedad Script de Unicode). */\n";
out += `export const SCRIPT_NAMES: readonly string[] = [${scriptNames.map(jsString).join(", ")}];\n\n`;
out += "/** Rangos [inicio, fin, índice en SCRIPT_NAMES], ordenados por inicio. */\n";
out += "export const SCRIPT_RANGES: readonly number[] = [\n";
for (const [a, b, s] of scriptRanges) out += `0x${a.toString(16)},0x${b.toString(16)},${scriptIndex.get(s)},\n`;
out += "];\n\n";
out += "/** confusables.txt: punto de código fuente → prototipo (UTS #39). */\n";
out += "export const CONFUSABLE_PAIRS: readonly (readonly [number, string])[] = [\n";
for (const [cp, tgt] of confusables) out += `[0x${cp.toString(16)},${jsString(tgt)}],\n`;
out += "];\n";

await mkdir(dirname(outFile), { recursive: true });
await writeFile(outFile, out);
console.log(
  `Unicode ${UNICODE_VERSION}: ${confusables.length} confusables, ${scriptRanges.length} rangos de ${scriptNames.length} scripts → ${outFile}`,
);
