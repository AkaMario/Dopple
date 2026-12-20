// Herramienta de mantenimiento (no la usa la extensión): dado un dominio de
// envío, lee su registro BIMI y el certificado de marca (VMC) al que apunta, y
// muestra a quién se emitió y qué dominios cubre. Sirve para confirmar con
// evidencia que un dominio nuevo pertenece a una marca de brands.json.
//
//   pnpm --filter @doppel/eval bimi mercadeo.correobancolombia.com

import { resolveTxt } from "node:dns/promises";
import { X509Certificate } from "node:crypto";

async function bimiRecord(domain: string): Promise<string | undefined> {
  // Se busca en el dominio y luego en sus padres, como hace el estándar.
  const labels = domain.split(".");
  for (let i = 0; i < labels.length - 1; i++) {
    const host = `default._bimi.${labels.slice(i).join(".")}`;
    try {
      const txt = (await resolveTxt(host)).map((parts) => parts.join(""));
      const rec = txt.find((t) => /^v=BIMI1/i.test(t));
      if (rec) return rec;
    } catch {
      // sin registro en este nivel
    }
  }
  return undefined;
}

const domain = process.argv[2];
if (!domain) {
  console.error("Uso: bimi <dominio>");
  process.exit(2);
}
const rec = await bimiRecord(domain);
if (!rec) {
  console.log(`${domain}: sin registro BIMI. No se puede confirmar por esta vía.`);
  process.exit(1);
}
console.log(`BIMI: ${rec}`);
const pemUrl = /(?:^|;)\s*a=([^;]+)/.exec(rec)?.[1]?.trim();
if (!pemUrl) {
  console.log("El registro no trae certificado (a=): logo sin verificar, Gmail no muestra la insignia.");
  process.exit(1);
}
const pem = await (await fetch(pemUrl)).text();
const first = /-----BEGIN CERTIFICATE-----[\s\S]+?-----END CERTIFICATE-----/.exec(pem)?.[0];
if (!first) throw new Error("No se encontró un certificado en el PEM");
const cert = new X509Certificate(first);
console.log(`Emitido a:   ${cert.subject.split("\n").filter((l) => /^(O|CN|C|serialNumber)=/.test(l)).join(", ")}`);
console.log(`Emisor:      ${cert.issuer.split("\n").find((l) => l.startsWith("CN=")) ?? cert.issuer}`);
console.log(`Vigencia:    ${cert.validFrom} → ${cert.validTo}`);
console.log(`Dominios:    ${(cert.subjectAltName ?? "").replaceAll("DNS:", "")}`);
