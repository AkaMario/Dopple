// Genera el corpus sintético de evaluación en corpus/: correos legítimos
// multilingües y correos de phishing por cada técnica del modelo de amenazas.
// Es determinista (semilla fija): correrlo dos veces produce los mismos archivos.
//
// Uso: node tools/eval/generate-corpus.ts

import { mkdir, rm, writeFile } from "node:fs/promises";
import { join, resolve } from "node:path";
import { domainToASCII } from "node:url";
import { DEFAULT_BRANDS } from "@doppel/core";

const ROOT = resolve(import.meta.dirname, "../../corpus");

// ---------------------------------------------------------------- utilidades

let seed = 0x0d09_9e1;
function rand(): number {
  // mulberry32
  seed |= 0;
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
const pick = <T>(xs: readonly T[]): T => xs[Math.floor(rand() * xs.length)]!;
const slug = (s: string) =>
  s
    .normalize("NFKD")
    .replace(/[^\x20-\x7e]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 40) || "x";

const encodeName = (name: string) =>
  /^[\x20-\x7e]*$/.test(name) ? `"${name.replace(/(["\\])/g, "\\$1")}"` : `=?UTF-8?B?${Buffer.from(name).toString("base64")}?=`;
const escapeHtml = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

interface Mail {
  label: "legit" | "phishing";
  technique: string;
  name: string;
  address: string;
  subject: string;
  paragraphs: string[];
  links?: [text: string, href: string][];
  replyTo?: string;
  auth?: string;
  lang?: string;
}

let counter = 0;
function toEml(m: Mail): string {
  counter++;
  const date = new Date(Date.UTC(2026, 10, 1, 8, 0, 0) + counter * 3_600_000 * 7);
  const headers = [
    `From: ${encodeName(m.name)} <${m.address}>`,
    `To: "Usuario" <usuario@ejemplo.com>`,
    `Subject: ${/^[\x20-\x7e]*$/.test(m.subject) ? m.subject : `=?UTF-8?B?${Buffer.from(m.subject).toString("base64")}?=`}`,
    `Date: ${date.toUTCString().replace("GMT", "+0000")}`,
    `Message-ID: <${counter}.${slug(m.technique)}@corpus.doppel.invalid>`,
    ...(m.replyTo ? [`Reply-To: ${m.replyTo}`] : []),
    `Authentication-Results: mx.ejemplo.com; ${m.auth ?? "spf=pass; dkim=pass; dmarc=pass"}`,
    `X-Doppel-Label: ${m.label}`,
    `X-Doppel-Technique: ${m.technique}`,
    "MIME-Version: 1.0",
    "Content-Type: text/html; charset=UTF-8",
    "Content-Transfer-Encoding: 8bit",
  ];
  const body = [
    `<html lang="${m.lang ?? "es"}"><body>`,
    ...m.paragraphs.map((p) => `<p>${escapeHtml(p)}</p>`),
    ...(m.links ?? []).map(([t, h]) => `<p><a href="${escapeHtml(h)}">${escapeHtml(t)}</a></p>`),
    "</body></html>",
  ];
  return headers.join("\r\n") + "\r\n\r\n" + body.join("\r\n") + "\r\n";
}

// ------------------------------------------------------------------- datos

const BRANDS = [
  { name: ["Bancolombia", "Notificaciones Bancolombia", "Grupo Bancolombia"], from: ["alertasynotificaciones@ayn.notificacionesbancolombia.com", "servicio@bancolombia.com", "tusinformes@tubienestarfinanciero.infobancolombia.com", "alertasynotificaciones@an.notificacionesbancolombia.com.co"], site: "https://www.bancolombia.com", shown: "www.bancolombia.com" },
  { name: ["Nequi"], from: ["notificaciones@nequi.com.co", "hola@nequi.com.co"], site: "https://www.nequi.com.co", shown: "nequi.com.co" },
  { name: ["Davivienda", "Banco Davivienda"], from: ["bancadavivienda@davivienda.com", "info@email.davivienda.com"], site: "https://www.davivienda.com", shown: "www.davivienda.com" },
  { name: ["BBVA", "BBVA Colombia", "BBVA México"], from: ["bbvanet@bbva.com.co", "notificaciones@bbva.mx"], site: "https://www.bbva.com.co", shown: "www.bbva.com.co" },
  { name: ["DIAN", "DIAN Notificaciones"], from: ["notificaciones@dian.gov.co"], site: "https://www.dian.gov.co", shown: "www.dian.gov.co" },
  { name: ["Mercado Libre", "Mercado Pago"], from: ["info@mercadolibre.com.co", "noreply@mercadopago.com"], site: "https://www.mercadolibre.com.co", shown: "www.mercadolibre.com.co" },
  { name: ["PayPal", "service@paypal.com"], from: ["service@paypal.com", "service@intl.paypal.com"], site: "https://www.paypal.com", shown: "www.paypal.com" },
  { name: ["Google", "Google Calendar", "Google Play"], from: ["no-reply@accounts.google.com", "calendar-notification@google.com", "googleplay-noreply@google.com"], site: "https://myaccount.google.com", shown: "myaccount.google.com" },
  { name: ["Microsoft", "Microsoft account team", "Office 365"], from: ["account-security-noreply@accountprotection.microsoft.com", "msa@communication.microsoft.com"], site: "https://account.microsoft.com", shown: "account.microsoft.com" },
  { name: ["Apple", "iCloud"], from: ["no_reply@email.apple.com", "noreply@email.apple.com"], site: "https://www.apple.com", shown: "www.apple.com" },
] as const;

const PEOPLE: { lang: string; names: string[]; domains: string[]; lines: string[] }[] = [
  { lang: "es", names: ["Juan Pérez", "María Fernanda Gómez", "Andrés Rodríguez", "Camila Ríos", "Santiago Muñoz", "Valentina Ospina", "Luis Ángel Peña", "Daniela Díaz", "Carlos Ñáñez", "Lucía Martínez", "Dian Martínez", "Paula Andrea Cárdenas"], domains: ["gmail.com", "hotmail.com", "outlook.com", "yahoo.es", "unal.edu.co", "udea.edu.co", "empresa.com.co"], lines: ["Te envío el documento que hablamos ayer.", "¿Nos vemos el jueves a las 3?", "Adjunto las fotos del paseo.", "Gracias por la ayuda con el informe.", "Quedo atento a tus comentarios."] },
  { lang: "en", names: ["John Smith", "Emily Johnson", "Michael Brown", "Sarah O'Connor", "David Lee", "Jessica Taylor", "Chris Evans", "Apple Pie Bakery", "Outlook Weekly"], domains: ["gmail.com", "outlook.com", "icloud.com", "proton.me", "company.com", "university.edu"], lines: ["Here is the file we discussed.", "Can we move the meeting to Friday?", "Thanks for your help last week.", "Let me know what you think."] },
  { lang: "ru", names: ["Анна Павлова", "Иван Петров", "Сергей Смирнов", "Ольга Кузнецова", "Дмитрий Соколов", "Мария Попова", "Алексей Иванов"], domains: ["yandex.ru", "mail.ru", "gmail.com", "rambler.ru"], lines: ["Привет! Отправляю документы.", "Встретимся завтра в офисе?", "Спасибо за помощь."] },
  { lang: "uk", names: ["Олександр Шевченко", "Наталія Коваленко", "Андрій Бондаренко", "Ірина Мельник", "Юлія Ткаченко"], domains: ["ukr.net", "gmail.com", "i.ua"], lines: ["Доброго дня! Надсилаю звіт.", "Дякую за відповідь.", "Зустрінемося в понеділок?"] },
  { lang: "el", names: ["Γιώργος Παπαδόπουλος", "Μαρία Παπαδοπούλου", "Νίκος Γεωργίου", "Ελένη Δημητρίου", "Κώστας Νικολάου"], domains: ["otenet.gr", "gmail.com", "yahoo.gr"], lines: ["Καλημέρα, σας στέλνω το αρχείο.", "Ευχαριστώ πολύ!", "Τα λέμε αύριο."] },
  { lang: "pt", names: ["João Silva", "Ana Souza", "Pedro Oliveira", "Beatriz Santos"], domains: ["gmail.com", "uol.com.br", "bol.com.br"], lines: ["Segue o arquivo.", "Obrigado pela ajuda!"] },
  { lang: "de", names: ["Jürgen Müller", "Anna Schröder", "Max Weiß"], domains: ["web.de", "gmx.de", "xn--mller-kva.de"], lines: ["Anbei die Unterlagen.", "Vielen Dank!"] },
  { lang: "ar", names: ["محمد أحمد", "فاطمة علي", "يوسف حسن"], domains: ["gmail.com", "hotmail.com"], lines: ["مرحبا، أرسل لك الملف.", "شكرا جزيلا."] },
  { lang: "ja", names: ["田中太郎", "佐藤花子", "山田Ken"], domains: ["gmail.com", "yahoo.co.jp", "docomo.ne.jp"], lines: ["資料を送ります。", "よろしくお願いします。"] },
  { lang: "ko", names: ["김민수", "이지은"], domains: ["naver.com", "daum.net"], lines: ["자료 보내드립니다.", "감사합니다."] },
  { lang: "zh", names: ["王伟", "李娜", "张Wei"], domains: ["qq.com", "163.com"], lines: ["附件是文件。", "谢谢！"] },
  { lang: "hi", names: ["राहुल शर्मा", "प्रिया पटेल"], domains: ["gmail.com", "rediffmail.com"], lines: ["फ़ाइल संलग्न है।", "धन्यवाद!"] },
];

const SHOPS = [
  { name: "Falabella", from: "comunicaciones@falabella.com.co", site: "https://www.falabella.com.co", track: "https://click.e.falabella.com.co" },
  { name: "Rappi", from: "hola@rappi.com", site: "https://www.rappi.com.co", track: "https://links.rappi.com" },
  { name: "Éxito", from: "noticias@exito.com", site: "https://www.exito.com", track: "https://click.exito.com" },
  { name: "Platzi", from: "team@platzi.com", site: "https://platzi.com", track: "https://email.platzi.com" },
  { name: "Netflix", from: "info@mailer.netflix.com", site: "https://www.netflix.com", track: "https://links.netflix.com" },
  { name: "Spotify", from: "no-reply@spotify.com", site: "https://www.spotify.com", track: "https://wl.spotify.com" },
  { name: "Coursera", from: "no-reply@m.mail.coursera.org", site: "https://www.coursera.org", track: "https://click.mail.coursera.org" },
  { name: "Booking.com", from: "noreply@booking.com", site: "https://www.booking.com", track: "https://www.booking.com/c" },
  { name: "Tienda Ñandú", from: "ventas@nandu.com.co", site: "https://nandu.com.co", track: "https://t.sendgrid.net" },
  { name: "Librería Lerner", from: "boletin@librerialerner.com.co", site: "https://www.librerialerner.com.co", track: "https://mailchi.mp" },
];

const INTERNATIONAL: { name: string; address: string; lang: string; text: string; link: [string, string] }[] = [
  { name: "Сбербанк", address: "info@sberbank.ru", lang: "ru", text: "Ваша выписка готова.", link: ["Открыть", "https://www.sberbank.ru/ru/person"] },
  { name: "Почта России", address: "info@xn--80a1acny.xn--p1ai", lang: "ru", text: "Ваша посылка прибыла.", link: ["почта.рф", "https://xn--80a1acny.xn--p1ai/tracking"] },
  { name: "Нова пошта", address: "info@novaposhta.ua", lang: "uk", text: "Ваша посилка в дорозі.", link: ["Відстежити", "https://novaposhta.ua/tracking"] },
  { name: "Τράπεζα Πειραιώς", address: "info@piraeusbank.gr", lang: "el", text: "Η κίνηση του λογαριασμού σας.", link: ["piraeusbank.gr", "https://www.piraeusbank.gr/el"] },
  { name: "ΟΤΕ", address: "noreply@cosmote.gr", lang: "el", text: "Ο λογαριασμός σας είναι έτοιμος.", link: ["Προβολή", "https://www.cosmote.gr/account"] },
  { name: "Müller GmbH", address: "kontakt@xn--mller-kva.de", lang: "de", text: "Ihre Bestellung wurde versandt.", link: ["müller.de", "https://xn--mller-kva.de/bestellung"] },
  { name: "楽天市場", address: "info@rakuten.co.jp", lang: "ja", text: "ご注文ありがとうございます。", link: ["注文を確認", "https://www.rakuten.co.jp/order"] },
  { name: "네이버", address: "noreply@naver.com", lang: "ko", text: "로그인 알림", link: ["naver.com", "https://www.naver.com"] },
  { name: "淘宝网", address: "service@taobao.com", lang: "zh", text: "您的订单已发货。", link: ["查看订单", "https://www.taobao.com"] },
  { name: "أرامكس", address: "noreply@aramex.com", lang: "ar", text: "شحنتك في الطريق.", link: ["تتبع", "https://www.aramex.com/track"] },
  { name: "Café del Mar", address: "hola@xn--caf-dma.es", lang: "es", text: "Tu reserva está confirmada.", link: ["café.es", "https://xn--caf-dma.es/reserva"] },
  { name: "Ελληνικά Ταχυδρομεία", address: "info@elta.gr", lang: "el", text: "Το δέμα σας έφτασε.", link: ["elta.gr", "https://www.elta.gr"] },
];

// Legítimos que hoy confunden al motor: una organización real cuyo nombre
// incluye una marca protegida. Se dejan a propósito para medir el límite.
const TRICKY_LEGIT: Mail[] = [
  { label: "legit", technique: "tricky-brand-in-org-name", name: "Google Developer Group Medellín", address: "noreply@gdg.community.dev", subject: "Nuevo evento: DevFest", paragraphs: ["Te invitamos al DevFest de este año."], links: [["Inscríbete", "https://gdg.community.dev/events/devfest"]] },
  { label: "legit", technique: "tricky-brand-in-org-name", name: "Comunidad Microsoft Colombia", address: "info@email.meetup.com", subject: "Meetup de Azure", paragraphs: ["Nos vemos el martes."], links: [["Ver en Meetup", "https://www.meetup.com/comunidad"]] },
];

const ATTACKER_DOMAINS = ["seguridad-clientes.xyz", "alertas-cuenta.top", "soporte-online.info", "verificacion24.site", "notificaciones-co.click", "servicio-cliente.live", "centro-ayuda.shop", "validacion-segura.online", "mi-cuenta-web.icu", "atencion-usuarios.store"];
const PERSONAL_DOMAINS = ["gmail.com", "hotmail.com", "outlook.com", "yahoo.com"];

/** Sustituciones visuales para escribir una marca con homóglifos. */
const HOMOGLYPHS: Record<string, string[]> = {
  a: ["\u0430", "\u03B1"], c: ["\u0441", "\u03F2"], e: ["\u0435"], i: ["\u0456", "1"], o: ["\u043E", "\u03BF", "0"],
  p: ["\u0440", "\u03C1"], l: ["I", "1", "\u04CF"], n: ["\u0578"], y: ["\u0443"], x: ["\u0445"], B: ["\u0412", "\u0392"],
  A: ["\u0410", "\u0391"], P: ["\u0420", "\u03A1"], M: ["\u041C", "\u039C"], G: ["\u0262"], D: ["\u13A0"], N: ["\u039D"],
  I: ["\u0406", "l"], O: ["\u041E", "0"],
};

/** Sustituye 1 o 2 letras. Con nonAscii, solo por caracteres de otros alfabetos (sin «0», «1», «I»). */
function homoglyphize(word: string, nonAscii = false): string {
  const chars = [...word];
  const options = (c: string) => (HOMOGLYPHS[c] ?? []).filter((h) => !nonAscii || h.charCodeAt(0) > 0x7f);
  const candidates = chars.map((c, i) => (options(c).length ? i : -1)).filter((i) => i >= 0);
  const n = 1 + Math.floor(rand() * Math.min(2, candidates.length));
  for (let k = 0; k < n && candidates.length; k++) {
    const i = candidates.splice(Math.floor(rand() * candidates.length), 1)[0]!;
    chars[i] = pick(options(chars[i]!));
  }
  return chars.join("");
}

const PHISH_SUBJECTS = ["Actividad inusual en tu cuenta", "Tu cuenta será suspendida", "Confirma tus datos", "Pago rechazado", "Tienes un reembolso pendiente", "Verificación obligatoria", "Unusual sign-in activity", "Your account is on hold"];
const PHISH_LINES = ["Detectamos un ingreso no reconocido. Confirma tu identidad en las próximas 24 horas.", "Para evitar el bloqueo, actualiza tus datos.", "We noticed unusual activity. Verify your account to continue."];

// --------------------------------------------------------------- generación

function legit(): Mail[] {
  const out: Mail[] = [];
  // A. Correos de las marcas desde sus dominios oficiales (40).
  for (let i = 0; i < 40; i++) {
    const b = BRANDS[i % BRANDS.length]!;
    const links: [string, string][] = [
      [pick(["Ver detalle", "Ingresar", "Más información", "View details"]), `${b.site}/${pick(["personas", "ayuda", "cuenta", "app"])}`],
    ];
    if (rand() < 0.5) links.push([b.shown, b.site]);
    if (rand() < 0.4) links.push(["Cancelar suscripción", `https://click.${b.site.replace(/^https:\/\/(www\.)?/, "")}/u/${i}`]);
    out.push({ label: "legit", technique: "brand-official", name: pick(b.name), address: pick(b.from), subject: pick(["Tu extracto está disponible", "Nuevo inicio de sesión", "Confirmación de pago", "Security alert"]), paragraphs: ["Hola, te escribimos para informarte sobre tu cuenta."], links });
  }
  // B. Personas en varios idiomas (86).
  for (let i = 0; i < 86; i++) {
    const p = PEOPLE[i % PEOPLE.length]!;
    const name = pick(p.names);
    const user = slug(name).replace(/-/g, ".") || `user${i}`;
    const links: [string, string][] = [];
    if (rand() < 0.35) links.push(pick([["docs.google.com/document/d/abc", "https://docs.google.com/document/d/abc"], ["Ver video", "https://www.youtube.com/watch?v=dQw4"], ["es.wikipedia.org", "https://es.wikipedia.org/wiki/Hom%C3%B3grafo"], ["Carpeta compartida", "https://1drv.ms/f/s!abc"]] as [string, string][]));
    out.push({ label: "legit", technique: `personal-${p.lang}`, lang: p.lang, name, address: `${user}${i}@${pick(p.domains)}`, subject: pick(p.lines), paragraphs: [pick(p.lines), pick(p.lines)], links });
  }
  // C. Comercios y boletines (40).
  for (let i = 0; i < 40; i++) {
    const s = SHOPS[i % SHOPS.length]!;
    const links: [string, string][] = [[pick(["Comprar ahora", "Ver oferta", "Ir a la tienda"]), `${s.track}/c/${i}`]];
    if (rand() < 0.5) links.push(pick([["Paga con PayPal", `${s.site}/checkout`], ["Descarga en Google Play", "https://play.google.com/store/apps/details?id=app"], ["Disponible en el App Store", "https://apps.apple.com/co/app/id1"], ["Paga con Mercado Pago", `${s.site}/pago`], ["Síguenos en Instagram", "https://www.instagram.com/tienda"]] as [string, string][]));
    if (rand() < 0.3) links.push([s.site.replace("https://", ""), `${s.track}/v/${i}`]);
    const host = s.from.split("@")[1]!;
    out.push({ label: "legit", technique: "newsletter", name: s.name, address: s.from, subject: pick(["Ofertas de la semana", "Tu pedido va en camino", "Novedades"]), paragraphs: ["Mira lo nuevo que tenemos para ti."], links, ...(rand() < 0.3 ? { replyTo: `"${s.name}" <respuestas@${host}>` } : {}) });
  }
  // D. Empresas e IDN en otros alfabetos (32).
  for (let i = 0; i < 32; i++) {
    const c = INTERNATIONAL[i % INTERNATIONAL.length]!;
    out.push({ label: "legit", technique: "international", lang: c.lang, name: c.name, address: c.address, subject: c.text, paragraphs: [c.text], links: [c.link] });
  }
  out.push(...TRICKY_LEGIT);
  return out;
}

function phishing(): Mail[] {
  const out: Mail[] = [];
  const brandWord = (b: (typeof BRANDS)[number]) => b.name[0];
  const anyBrand = () => pick(BRANDS);
  const attacker = () => `${pick(["alertas", "soporte", "seguridad", "no-reply", "servicio"])}@${pick(ATTACKER_DOMAINS)}`;
  const phishLink = (): [string, string] => [pick(["Verificar ahora", "Ingresar", "Actualizar datos", "Verify now"]), `https://${pick(ATTACKER_DOMAINS)}/${pick(["login", "verificar", "secure"])}`];
  const base = (technique: string, name: string, address: string, extra: Partial<Mail> = {}): Mail => ({
    label: "phishing", technique, name, address, subject: pick(PHISH_SUBJECTS), paragraphs: [pick(PHISH_LINES)], links: [phishLink()], ...extra,
  });

  // 1. Homóglifo en el nombre visible (16).
  for (let i = 0; i < 16; i++) {
    const b = anyBrand();
    const word = brandWord(b);
    const fake = word.split(" ").map((w, j) => (j === 0 ? homoglyphize(w) : w)).join(" ");
    out.push(base("display-homoglyph", rand() < 0.4 ? `${fake} ${pick(["Seguridad", "Alertas", "Soporte"])}` : fake, attacker()));
  }
  // 2. Homóglifo en el dominio, en punycode (14).
  for (let i = 0; i < 14; i++) {
    const b = anyBrand();
    const label = homoglyphize(slug(brandWord(b)).replace(/-/g, ""), true).toLowerCase();
    const domain = domainToASCII(`${label}.${pick(["com", "co", "net", "com.co"])}`) || `xn--invalid.com`;
    out.push(base("idn-domain", pick(["Seguridad", "Notificaciones", "Soporte", "Security Team"]), `${pick(["alertas", "no-reply"])}@${domain}`));
  }
  // 3. Scripts mezclados sin marca (14).
  const words = ["Soporte", "Seguridad", "Cuenta", "Administrador", "Account", "Security", "Support", "Factura", "Tesorería", "Recursos Humanos"];
  for (let i = 0; i < 14; i++) {
    const w = pick(words);
    out.push(base("mixed-script", `${homoglyphize(w, true)} ${pick(["Técnico", "Central", "Team", "Online"])}`, attacker()));
  }
  // 4. Marca escrita normal desde un dominio que no es de la marca (16).
  for (let i = 0; i < 16; i++) {
    const b = anyBrand();
    const word = brandWord(b);
    const name = pick([word, `${word} Soporte`, `Servicio al cliente ${word}`, `${word} Seguridad`]);
    const domain = rand() < 0.5 ? pick(PERSONAL_DOMAINS) : pick(ATTACKER_DOMAINS);
    out.push(base("display-name-brand", name, `${slug(word).replace(/-/g, "")}.soporte${i}@${domain}`));
  }
  // 5. Reply-To desviado con remitente falsificado (DMARC falla) (12).
  for (let i = 0; i < 12; i++) {
    const b = anyBrand();
    out.push(base("reply-to", pick(b.name), pick(b.from), { replyTo: `<${pick(["pagos", "soporte", "cobros"])}@${pick(ATTACKER_DOMAINS)}>`, auth: "spf=fail smtp.mailfrom=x; dkim=none; dmarc=fail (p=NONE)", links: [] }));
  }
  // 6. Enlace que muestra un dominio de marca y lleva a otro sitio (14).
  for (let i = 0; i < 14; i++) {
    const b = anyBrand();
    const fakeHref = `https://${pick(ATTACKER_DOMAINS)}/${slug(brandWord(b))}/login`;
    out.push(base("link-deceptive", pick(["Notificaciones", "Equipo de cuentas", "Pagos en línea", "Account Services"]), attacker(), { links: [[pick([b.shown, b.site, `${b.site}/login`]), fakeHref]] }));
  }
  // 7. Caracteres invisibles dentro de la marca (14).
  const INVIS = ["\u200B", "\u200C", "\u00AD", "\u2060", "\uFEFF"];
  for (let i = 0; i < 14; i++) {
    const b = anyBrand();
    const word = brandWord(b);
    const cut = 1 + Math.floor(rand() * (word.split(" ")[0]!.length - 1));
    out.push(base("invisible-chars", word.slice(0, cut) + pick(INVIS) + word.slice(cut), attacker()));
  }
  return out;
}

// ------------------------------------------- marcas de Colombia (brands.json)
// Un correo legítimo y varios ataques por cada marca protegida, con los
// nombres con los que firman de verdad («Banco de Bogotá», «Inter Rapidísimo»).

const SENDER_USERS = ["notificaciones", "info", "alertas", "servicioalcliente", "noreply", "comunicaciones", "facturacion"];
const SENDER_SUBS = ["", "", "mail.", "notificaciones.", "info.", "em."];
const nameOf = (b: (typeof DEFAULT_BRANDS)[number]) => (b.id === "meta" ? "Facebook" : b.name);

function colombiaLegit(): Mail[] {
  return DEFAULT_BRANDS.map((b, i) => {
    const d = b.domains[i % b.domains.length]!;
    const links: [string, string][] = [[pick(["Ver detalle", "Pagar factura", "Consultar", "Ingresar"]), `https://www.${d}/${pick(["personas", "ayuda", "factura", "tramites"])}`]];
    if (rand() < 0.5) links.push([`www.${d}`, `https://www.${d}`]);
    if (rand() < 0.5) links.push(["Cancelar suscripción", `https://click.${d}/u/${i}`]);
    return { label: "legit", technique: "co-brand-official", name: nameOf(b), address: `${pick(SENDER_USERS)}@${pick(SENDER_SUBS)}${d}`, subject: pick(["Tu factura está disponible", "Confirmación de tu trámite", "Novedades de tu cuenta", "Tu pago fue recibido"]), paragraphs: ["Hola, te escribimos para informarte sobre tu cuenta."], links };
  });
}

function colombiaPhishing(): Mail[] {
  const out: Mail[] = [];
  const attacker = () => `${pick(["alertas", "soporte", "seguridad", "no-reply"])}@${pick(ATTACKER_DOMAINS)}`;
  const link = (): [string, string] => [pick(["Pagar ahora", "Validar", "Rastrear envío", "Ver citación"]), `https://${pick(ATTACKER_DOMAINS)}/${pick(["pago", "validar", "guia"])}`];
  const mail = (technique: string, name: string, address: string, links = [link()]): Mail => ({
    label: "phishing", technique, name, address, subject: pick(["Su paquete no pudo ser entregado", "Tiene un comparendo pendiente", "Factura vencida: suspensión del servicio", "Citación judicial", "Bloqueo preventivo de su cuenta"]), paragraphs: ["Para evitar sanciones, ingrese antes de 24 horas."], links,
  });
  const alerting = DEFAULT_BRANDS.filter((b) => !b.homoglyphOnly);
  // 1. Nombre real de la marca desde un dominio ajeno (una por marca que alerta por nombre).
  for (const b of alerting) out.push(mail("co-display-name", b.uppercaseOnly ? nameOf(b).toUpperCase() : nameOf(b), attacker()));
  // 2. Homóglifo en el nombre (incluye las marcas de palabra común).
  for (const b of DEFAULT_BRANDS.filter((x) => /[a-z]/i.test(nameOf(x)))) {
    const words = nameOf(b).split(" ");
    const k = words.findIndex((w) => /[a-z]{3,}/i.test(w) && b.keywords.some((kw) => kw.includes(slug(w).replace(/-/g, ""))));
    const j = k < 0 ? 0 : k;
    words[j] = homoglyphize(words[j]!);
    out.push(mail("co-homoglyph", words.join(" "), attacker()));
  }
  // 3. Dominio oficial incrustado en el del atacante.
  for (const b of DEFAULT_BRANDS.filter((_, i) => i % 2 === 0)) {
    const d = b.domains[0]!;
    out.push(mail("co-embedded-domain", pick(["Notificaciones", "Servicio al cliente", "Pagos"]), `no-reply@${pick([`${d}.${pick(ATTACKER_DOMAINS)}`, `${d.split(".")[0]}-pagos.${pick(["xyz", "top", "online"])}`])}`));
  }
  return out;
}

await rm(ROOT, { recursive: true, force: true });
const all = [...legit(), ...phishing(), ...colombiaLegit(), ...colombiaPhishing()];
const counts = { legit: 0, phishing: 0 };
for (const m of all) {
  counts[m.label]++;
  const dir = join(ROOT, m.label, m.technique);
  await mkdir(dir, { recursive: true });
  await writeFile(join(dir, `${String(counts[m.label]).padStart(3, "0")}-${slug(m.name)}.eml`), toEml(m));
}
await writeFile(
  join(ROOT, "README.md"),
  `# Corpus de evaluación

Generado por \`tools/eval/generate-corpus.ts\` (semilla fija). **Todo es
sintético**: los legítimos imitan correos reales de personas, marcas y
comercios en varios idiomas, pero ninguno es un correo real.

- \`legit/\`: ${counts.legit} correos legítimos (español, inglés, ruso, ucraniano, griego, portugués, alemán, árabe, japonés, coreano, chino, hindi).
- \`phishing/\`: ${counts.phishing} correos de phishing, una carpeta por técnica del modelo de amenazas.
- \`co-*\`: un correo legítimo por cada marca de \`brands.json\` (bancos, entidades del Estado, salud, servicios públicos, comercio y envíos de Colombia) y ataques contra cada una: nombre real desde un dominio ajeno, homóglifos y dominio oficial incrustado.

Cada archivo lleva las cabeceras \`X-Doppel-Label\` y \`X-Doppel-Technique\`.
\`legit/tricky-brand-in-org-name\` son legítimos que hoy generan falso positivo,
a propósito, para medir ese límite.

Un corpus sintético mide si el motor hace lo que se diseñó para hacer, no su
desempeño frente a phishing real. Agregar correos reales (anonimizados) es el
siguiente paso para que las métricas valgan fuera del laboratorio.
`,
);
console.log(`Corpus: ${counts.legit} legítimos, ${counts.phishing} phishing → ${ROOT}`);
