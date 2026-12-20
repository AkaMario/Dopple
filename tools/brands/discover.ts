// Busca dominios de envío de cada marca de seeds.json y junta evidencia de que
// son suyos. No edita brands.json: deja un informe para revisar a mano.
//
//   pnpm --filter @doppel/brands discover            # todas las marcas
//   pnpm --filter @doppel/brands discover nequi epm  # solo esas
//
// Cómo decide:
//  1. La organización de la marca sale del certificado VMC (BIMI) o del TLS
//     con organización (OV/EV) de su dominio semilla. Lo emitió una CA que
//     validó a la empresa, así que no depende de lo que diga el dominio.
//  2. Candidatos: las semillas, los dominios que aparecen en esos certificados
//     y nombres típicos de envío (notificaciones<marca>.com, info<marca>.com.co…)
//     que existan en DNS.
//  3. Un candidato es «probado» si tiene un VMC o un TLS con la misma
//     organización, o aparece en un certificado de esa organización. Si solo
//     sus reportes DMARC van a un dominio probado, queda «por revisar».

import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { join } from "node:path";
import { baseDomain } from "@doppel/core";
import { bimi, dmarc, exists, isHostingOrg, m365Tenant, mx, sameOrg, SENDING_SUBDOMAINS, spf, tlsCert, vmc, type CertInfo, type Tenant } from "./evidence.ts";

interface Seed {
  id: string;
  name: string;
  /** Dominios conocidos de la marca (sitio principal). */
  seeds: string[];
  /** Organización esperada si los certificados no la traen. */
  org?: string;
  /** Raíces para generar candidatos; por defecto, la etiqueta de cada semilla. */
  slugs?: string[];
}

export interface Finding {
  domain: string;
  status: "probado" | "por-revisar" | "sin-evidencia";
  evidence: string[];
  mx: string[];
  dmarc?: string;
}

const PREFIXES = ["notificaciones", "notificacion", "info", "correo", "correos", "mail", "mailing", "comunicaciones", "alertas", "noticias", "email", "news", "mensajes", "envios", "clientes", "servicio", "mercadeo", "promociones", "contacto"];
const SUFFIXES = ["mail", "notificaciones", "info", "correo", "news"];
const TLDS = ["com", "com.co", "co"];

const here = import.meta.dirname;
const seeds: Seed[] = JSON.parse(readFileSync(join(here, "seeds.json"), "utf8"));
const only = process.argv.slice(2);

async function pool<T, R>(items: T[], n: number, fn: (x: T) => Promise<R>): Promise<R[]> {
  const out: R[] = new Array(items.length);
  let i = 0;
  await Promise.all(
    Array.from({ length: n }, async () => {
      while (i < items.length) {
        const k = i++;
        out[k] = await fn(items[k]!);
      }
    }),
  );
  return out;
}

const slugOf = (d: string) => baseDomain(d).split(".")[0]!;

async function certsOf(domain: string, probeSubdomains = false): Promise<{ vmc?: CertInfo; tls?: CertInfo; bimi?: string }> {
  let rec = await bimi(domain);
  if (!rec && probeSubdomains) {
    // El VMC suele estar en el subdominio que envía (mercadeo.marca.com).
    const subs = await Promise.all(SENDING_SUBDOMAINS.map((s) => bimi(`${s}.${domain}`)));
    rec = subs.find((r) => r && /a=https/.test(r)) ?? subs.find(Boolean);
  }
  const [v, t1, t2] = await Promise.all([vmc(rec), tlsCert(domain), tlsCert(`www.${domain}`)]);
  const tls = t1?.org ? t1 : t2?.org ? t2 : (t1 ?? t2);
  return { ...(v ? { vmc: v } : {}), ...(tls ? { tls } : {}), ...(rec ? { bimi: rec } : {}) };
}

async function study(brand: Seed) {
  // 1. Organización de la marca.
  const seedCerts = await Promise.all(brand.seeds.map((d) => certsOf(d, true)));
  const seedTenants = (await Promise.all(brand.seeds.map(m365Tenant))).filter((t): t is Tenant => !!t);
  const org = brand.org ?? seedCerts.flatMap((c) => [c.vmc?.org, c.tls?.org]).find((o) => o && !isHostingOrg(o));
  const orgCerts = seedCerts.flatMap((c) => [c.vmc, c.tls]).filter((c): c is CertInfo => !!c && sameOrg(c.org, org));

  // 2. Candidatos.
  const slugs = brand.slugs ?? [...new Set(brand.seeds.map(slugOf))];
  const cand = new Set<string>(brand.seeds.map((d) => d.toLowerCase()));
  for (const c of orgCerts) for (const n of c.names) cand.add(baseDomain(n));
  for (const s of slugs)
    for (const tld of TLDS) {
      cand.add(`${s}.${tld}`);
      for (const p of PREFIXES) cand.add(`${p}${s}.${tld}`);
      for (const x of SUFFIXES) cand.add(`${s}${x}.${tld}`);
    }
  const existing = (await pool([...cand], 16, async (d) => ((await exists(d)) ? d : null))).filter((d): d is string => d !== null);

  // 3. Evidencia por candidato.
  const inOrgCert = (d: string) => orgCerts.some((c) => c.names.some((n) => n === d || n.endsWith(`.${d}`)));
  const certsByDomain = new Map<string, CertInfo[]>();
  const findings: Finding[] = await pool(existing, 8, async (d) => {
    const [c, m, dm, sp, tenant] = await Promise.all([certsOf(d, true), mx(d), dmarc(d), spf(d), m365Tenant(d)]);
    const ev: string[] = [];
    const own = [c.vmc, c.tls].filter((x): x is CertInfo => !!x && sameOrg(x.org, org));
    certsByDomain.set(d, own);
    const sameTenant = tenant && seedTenants.find((t) => t.id === tenant.id);
    if (sameTenant) ev.push(`mismo inquilino de Microsoft 365 que ${brand.seeds[0]}${tenant.brand ? ` («${tenant.brand}»)` : ""}`);
    if (c.vmc && sameOrg(c.vmc.org, org)) ev.push(`VMC de ${c.vmc.issuer} a «${c.vmc.org}»`);
    if (c.tls?.org && sameOrg(c.tls.org, org)) ev.push(`TLS ${c.tls.issuer} a «${c.tls.org}»`);
    if (inOrgCert(d)) ev.push(`aparece en un certificado de «${org}»`);
    const strong = ev.length > 0;
    let weak = false;
    if (!strong && dm) {
      const rua = [...dm.matchAll(/mailto:[^@,;\s]+@([^,;\s!]+)/gi)].map((x) => baseDomain(x[1]!.toLowerCase()));
      const own = rua.filter((r) => brand.seeds.some((s) => baseDomain(s) === r));
      if (own.length) {
        weak = true;
        ev.push(`reportes DMARC a ${[...new Set(own)].join(", ")}`);
      }
    }
    if (tenant && !sameTenant) ev.push(`(otro inquilino de Microsoft 365${tenant.brand ? `: «${tenant.brand}»` : ""})`);
    if (c.tls?.org && !sameOrg(c.tls.org, org)) ev.push(`(TLS de otra organización: «${c.tls.org}»)`);
    if (!m.length && !sp) ev.push("(sin MX ni SPF: no parece enviar correo)");
    return { domain: d, status: strong ? "probado" : weak ? "por-revisar" : "sin-evidencia", evidence: ev, mx: m, ...(dm ? { dmarc: dm } : {}) };
  });

  // Lo que aparece en un certificado de un dominio ya probado también cuenta.
  const provenCerts = findings.filter((f) => f.status === "probado").flatMap((f) => certsByDomain.get(f.domain) ?? []);
  for (const f of findings) {
    if (f.status === "probado") continue;
    const via = provenCerts.find((c) => c.names.some((n) => n === f.domain || n.endsWith(`.${f.domain}`)));
    if (via) {
      f.status = "probado";
      f.evidence.unshift(`aparece en un certificado de «${via.org}» (${via.issuer})`);
    }
  }

  return { id: brand.id, name: brand.name, org: org ?? null, tenant: seedTenants[0] ?? null, findings };
}

const targets = seeds.filter((s) => only.length === 0 || only.includes(s.id));
const results = await pool(targets, 6, async (b) => {
  const r = await study(b);
  const proven = r.findings.filter((f) => f.status === "probado").map((f) => f.domain);
  console.log(`${b.id.padEnd(18)} org=${r.org ?? "?"}  tenant=${r.tenant?.brand ?? "—"}  probados: ${proven.join(", ") || "—"}`);
  return r;
});

mkdirSync(join(here, "report"), { recursive: true });
const stamp = new Date().toISOString().slice(0, 10);
writeFileSync(join(here, "report", "discover.json"), JSON.stringify({ date: stamp, results }, null, 2) + "\n");
let md = `# Dominios de envío encontrados (${stamp})\n\nGenerado por \`tools/brands/discover.ts\`. «Probado» = certificado VMC o TLS emitido a la misma organización, o el dominio aparece en uno. Revisar antes de copiar a brands.json.\n`;
for (const r of results) {
  md += `\n## ${r.name}\n\nOrganización: ${r.org ?? "sin determinar (los certificados del sitio no traen organización)"}\n\n| Dominio | Estado | Evidencia | MX |\n| --- | --- | --- | --- |\n`;
  for (const f of r.findings.sort((a, b) => a.status.localeCompare(b.status) || a.domain.localeCompare(b.domain)))
    md += `| ${f.domain} | ${f.status} | ${f.evidence.join("; ") || "—"} | ${f.mx.slice(0, 2).join(", ") || "—"} |\n`;
}
writeFileSync(join(here, "report", "discover.md"), md);
console.log(`\nInforme: tools/brands/report/discover.md`);
