// Evalúa el motor contra el corpus: tasa de detección por técnica, tasa de
// falsos positivos y tiempo por correo. Compara con la línea base versionada.
//
// Uso:
//   node tools/eval/evaluate.ts                 tabla en Markdown
//   node tools/eval/evaluate.ts --check         falla si algo empeora frente a la línea base
//   node tools/eval/evaluate.ts --update-baseline
//   node tools/eval/evaluate.ts --out metrics.md --errors

import { readdir, readFile, writeFile } from "node:fs/promises";
import { join, relative, resolve } from "node:path";
import { analyze, type Verdict } from "@doppel/core";
import { parseEml } from "./eml.ts";

const ROOT = resolve(import.meta.dirname, "../..");
const CORPUS = join(ROOT, "corpus");
const BASELINE = join(CORPUS, "metrics-baseline.json");
const args = new Set(process.argv.slice(2));
const outIdx = process.argv.indexOf("--out");
const outFile = outIdx > 0 ? process.argv[outIdx + 1] : undefined;

/** Objetivos del MVP según el documento de arquitectura. */
const TARGETS = { detection: 0.95, falsePositive: 0.01, msPerEmail: 50 };

interface Row {
  file: string;
  label: "legit" | "phishing";
  technique: string;
  verdict: Verdict;
  ms: number;
}

interface Metrics {
  legit: number;
  phishing: number;
  detectionRate: number;
  falsePositiveRate: number;
  byTechnique: Record<string, { total: number; flagged: number; rate: number }>;
}

async function* walk(dir: string): AsyncGenerator<string> {
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    const p = join(dir, entry.name);
    if (entry.isDirectory()) yield* walk(p);
    else if (entry.name.endsWith(".eml")) yield p;
  }
}

const rows: Row[] = [];
for await (const file of walk(CORPUS)) {
  const parsed = parseEml(await readFile(file, "utf8"));
  const label = parsed.headers.get("x-doppel-label")?.[0];
  const technique = parsed.headers.get("x-doppel-technique")?.[0] ?? "unknown";
  if (label !== "legit" && label !== "phishing") throw new Error(`${file}: X-Doppel-Label inválida`);
  const t = performance.now();
  const verdict = analyze(parsed.envelope);
  rows.push({ file: relative(ROOT, file), label, technique, verdict, ms: performance.now() - t });
}
rows.sort((a, b) => a.file.localeCompare(b.file));

const flagged = (r: Row) => r.verdict.level !== "none";
const pct = (x: number) => `${(x * 100).toFixed(1)} %`;

function compute(): Metrics {
  const byTechnique: Metrics["byTechnique"] = {};
  for (const r of rows) {
    const key = `${r.label}/${r.technique}`;
    const t = (byTechnique[key] ??= { total: 0, flagged: 0, rate: 0 });
    t.total++;
    if (flagged(r)) t.flagged++;
  }
  for (const t of Object.values(byTechnique)) t.rate = t.flagged / t.total;
  const legit = rows.filter((r) => r.label === "legit");
  const phishing = rows.filter((r) => r.label === "phishing");
  return {
    legit: legit.length,
    phishing: phishing.length,
    detectionRate: phishing.filter(flagged).length / phishing.length,
    falsePositiveRate: legit.filter(flagged).length / legit.length,
    byTechnique,
  };
}

const metrics = compute();
const times = rows.map((r) => r.ms).sort((a, b) => a - b);
const p95 = times[Math.floor(times.length * 0.95)] ?? 0;

let md = "## Métricas de Doppel sobre el corpus\n\n";
md += `| Métrica | Valor | Objetivo |\n| --- | --- | --- |\n`;
md += `| Detección de phishing (${metrics.phishing} correos) | ${pct(metrics.detectionRate)} | ≥ ${pct(TARGETS.detection)} |\n`;
md += `| Falsos positivos (${metrics.legit} legítimos) | ${pct(metrics.falsePositiveRate)} | < ${pct(TARGETS.falsePositive)} |\n`;
md += `| Tiempo por correo, p95 | ${p95.toFixed(2)} ms | < ${TARGETS.msPerEmail} ms |\n\n`;
md += "| Grupo / técnica | Correos | Con aviso | Tasa |\n| --- | --- | --- | --- |\n";
for (const [k, t] of Object.entries(metrics.byTechnique).sort()) md += `| ${k} | ${t.total} | ${t.flagged} | ${pct(t.rate)} |\n`;

const errors = rows.filter((r) => (r.label === "legit") === flagged(r));
if (errors.length && (args.has("--errors") || args.has("--check"))) {
  md += "\n<details><summary>Errores de clasificación</summary>\n\n";
  for (const r of errors) md += `- \`${r.file}\`: ${r.verdict.level} (${r.verdict.score}) ${r.verdict.signals.map((s) => s.kind).join(", ")}\n`;
  md += "\n</details>\n";
}

// Comparación con la línea base.
let regressions: string[] = [];
try {
  const base = JSON.parse(await readFile(BASELINE, "utf8")) as Metrics;
  const eps = 1e-9;
  if (metrics.detectionRate + eps < base.detectionRate) regressions.push(`detección bajó de ${pct(base.detectionRate)} a ${pct(metrics.detectionRate)}`);
  if (metrics.falsePositiveRate > base.falsePositiveRate + eps) regressions.push(`falsos positivos subieron de ${pct(base.falsePositiveRate)} a ${pct(metrics.falsePositiveRate)}`);
  for (const [k, b] of Object.entries(base.byTechnique)) {
    const now = metrics.byTechnique[k];
    if (!now) continue;
    const worse = k.startsWith("legit/") ? now.rate > b.rate + eps : now.rate + eps < b.rate;
    if (worse) regressions.push(`${k}: ${pct(b.rate)} → ${pct(now.rate)}`);
  }
  md += regressions.length ? `\n**Empeoró frente a la línea base:**\n\n${regressions.map((r) => `- ${r}`).join("\n")}\n` : "\nSin regresiones frente a la línea base.\n";
} catch {
  md += "\nNo hay línea base todavía (`--update-baseline` la crea).\n";
}

console.log(md);
if (outFile) await writeFile(outFile, md);
if (args.has("--update-baseline")) {
  await writeFile(BASELINE, JSON.stringify(metrics, null, 2) + "\n");
  console.log(`Línea base actualizada: ${relative(ROOT, BASELINE)}`);
  regressions = [];
}
if (args.has("--check") && (regressions.length || p95 > TARGETS.msPerEmail)) process.exit(1);
