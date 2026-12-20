// Aviso sobre el correo abierto. Se pinta en un Shadow DOM cerrado y solo con
// textContent: el contenido de un correo malicioso no puede inyectar HTML ni
// estilos en la interfaz de Doppel, y los estilos del proveedor no la alteran.

import { baseDomain, describeSignal, hostFromAddress, isFreeMailDomain, LEVEL_LABEL, scriptOf, type Brand, type Lang, type Verdict } from "@doppel/core";
import { STRINGS } from "./strings.ts";

export const BANNER_ATTR = "data-doppel-banner";

const COLORS = {
  caution: { base: "#f59e0b", light: "#fde68a", dark: "#92400e" },
  danger: { base: "#dc2626", light: "#fca5a5", dark: "#7f1d1d" },
} as const;

const CSS = `
:host { all: initial; display: block; margin: 8px 0 14px; }
* { box-sizing: border-box; }
[hidden] { display: none !important; }
.box { font: 14px/1.45 "Google Sans", Roboto, "Segoe UI", system-ui, sans-serif; color: #1f1f1f;
  border-radius: 12px; overflow: hidden; border: 1px solid; max-width: 760px; }
.caution { background: #fffbeb; border-color: #fcd34d; }
.danger { background: #fef2f2; border-color: #fca5a5; }
.head { display: flex; align-items: flex-start; gap: 12px; padding: 14px 16px 10px; }
.orb { flex: none; width: 30px; height: 30px; margin-top: 1px; }
.titles { flex: 1; min-width: 0; }
.title { font-size: 16px; font-weight: 700; margin: 0; }
.danger .title { color: #991b1b; }
.caution .title { color: #92400e; }
.advice { margin: 2px 0 0; color: #44403c; }
.pill { flex: none; font-size: 12px; font-weight: 600; padding: 2px 8px; border-radius: 999px;
  font-variant-numeric: tabular-nums; margin-top: 2px; }
.danger .pill { background: #fee2e2; color: #991b1b; }
.caution .pill { background: #fef3c7; color: #92400e; }
.mini { display: flex; align-items: center; gap: 10px; padding: 6px 8px 6px 12px; }
.mini .orb { width: 20px; height: 20px; margin: 0; }
.mini .title { font-size: 14px; flex: 1; }
.close { flex: none; font-size: 20px; line-height: 1; width: 28px; height: 28px; margin: -2px -4px 0 0; }
.body { padding: 0 16px 12px 58px; }
.row { margin: 0 0 6px; overflow-wrap: anywhere; }
.label { font-size: 12px; font-weight: 600; text-transform: uppercase; letter-spacing: .04em; color: #78716c; margin-right: 6px; }
.addr { font-family: ui-monospace, "Roboto Mono", monospace; font-size: 13px; }
.addr b { font-weight: 700; }
mark { background: #dc2626; color: #fff; border-radius: 3px; padding: 0 2px; }
.official { font-size: 13px; color: #44403c; }
ul { margin: 4px 0 0; padding-left: 18px; }
li { margin: 3px 0; }
.foot { display: flex; flex-wrap: wrap; align-items: center; gap: 8px 12px; padding: 10px 16px 12px 58px;
  border-top: 1px solid rgba(0,0,0,.08); font-size: 12px; color: #78716c; }
.foot .spacer { flex: 1; }
.confirm { flex-basis: 100%; color: #1f1f1f; font-size: 13px; }
button { font: inherit; font-size: 13px; cursor: pointer; border-radius: 8px; padding: 5px 10px;
  border: 1px solid rgba(0,0,0,.18); background: #fff; color: #1f1f1f; }
button:hover { background: #f5f5f4; }
button:focus-visible { outline: 2px solid #0b57d0; outline-offset: 1px; }
button.ghost { border-color: transparent; background: none; color: inherit; }
button.ghost:hover { background: rgba(0,0,0,.06); }
button.primary { background: #1f1f1f; color: #fff; border-color: #1f1f1f; }
@media (prefers-color-scheme: dark) {
  .box { color: #e7e5e4; }
  .caution { background: #2a2108; border-color: #78350f; }
  .danger { background: #2b1111; border-color: #7f1d1d; }
  .danger .title { color: #fca5a5; }
  .caution .title { color: #fcd34d; }
  .advice, .official { color: #d6d3d1; }
  .danger .pill { background: #450a0a; color: #fca5a5; }
  .caution .pill { background: #451a03; color: #fcd34d; }
  .foot { border-top-color: rgba(255,255,255,.1); color: #a8a29e; }
  .confirm { color: #e7e5e4; }
  button { background: #292524; color: #e7e5e4; border-color: rgba(255,255,255,.2); }
  button:hover { background: #3a3532; }
  button.primary { background: #e7e5e4; color: #1c1917; }
  button.ghost:hover { background: rgba(255,255,255,.08); }
}
`;

function el<K extends keyof HTMLElementTagNameMap>(tag: K, cls?: string, text?: string): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text !== undefined) e.textContent = text;
  return e;
}

const SVG = "http://www.w3.org/2000/svg";
function svg<K extends keyof SVGElementTagNameMap>(tag: K, attrs: Record<string, string>): SVGElementTagNameMap[K] {
  const e = document.createElementNS(SVG, tag);
  for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, v);
  return e;
}

/** La esfera del logo, del color del nivel de riesgo. */
function orb(level: "caution" | "danger"): SVGSVGElement {
  const c = COLORS[level];
  const root = svg("svg", { viewBox: "0 0 128 128", class: "orb", "aria-hidden": "true" });
  const grad = svg("radialGradient", { id: `doppel-${level}`, cx: "38%", cy: "32%", r: "70%" });
  grad.append(
    svg("stop", { offset: "0", "stop-color": c.light }),
    svg("stop", { offset: "0.45", "stop-color": c.base }),
    svg("stop", { offset: "1", "stop-color": c.dark }),
  );
  const defs = svg("defs", {});
  defs.append(grad);
  root.append(
    defs,
    svg("circle", { cx: "44", cy: "46", r: "34", fill: "none", stroke: "#64748b", "stroke-width": "9" }),
    svg("circle", { cx: "76", cy: "76", r: "46", fill: `url(#doppel-${level})` }),
    svg("ellipse", { cx: "62", cy: "58", rx: "15", ry: "10", fill: "#fff", "fill-opacity": "0.45", transform: "rotate(-35 62 58)" }),
  );
  return root;
}

/** Texto con las letras que no son latinas resaltadas. */
export function appendMarked(parent: HTMLElement, text: string): void {
  for (const ch of text) {
    const script = scriptOf(ch.codePointAt(0)!);
    if (script === "Latin" || script === "Common" || script === "Inherited") {
      parent.append(document.createTextNode(ch));
    } else {
      const m = el("mark", undefined, ch);
      m.title = `U+${ch.codePointAt(0)!.toString(16).toUpperCase().padStart(4, "0")} · ${script}`;
      parent.append(m);
    }
  }
}

export interface BannerOptions {
  lang: Lang;
  brands: readonly Brand[];
  sender?: { displayName: string; address: string };
  /** Se llama al minimizar (true) o volver a abrir (false) el aviso. */
  onToggle?: (collapsed: boolean) => void;
  /** Nombre del proveedor de correo, para los textos («Gmail»). */
  provider?: string;
  /** Mostrar el aviso minimizado: una barra con «Ver detalles». */
  collapsed?: boolean;
  /** El usuario confirmó que el dominio del remitente es legítimo para esa marca. */
  onTrust?: (brandId: string, domain: string) => void;
  /** Solo para pruebas: en producción el shadow root es siempre cerrado. */
  shadowMode?: ShadowRootMode;
}

/** Crea el aviso (sin insertarlo). Devuelve null si el veredicto no amerita aviso. */
export function createBanner(verdict: Verdict, { lang, brands, sender, onToggle, onTrust, collapsed = false, provider, shadowMode = "closed" }: BannerOptions): HTMLElement | null {
  if (verdict.level === "none") return null;
  const level = verdict.level;
  const t = STRINGS[lang];

  const host = el("div");
  host.setAttribute(BANNER_ATTR, "");
  // Atributos públicos para las pruebas E2E (el shadow root es cerrado).
  host.dataset.doppelLevel = level;
  host.dataset.doppelScore = String(verdict.score);
  const root = host.attachShadow({ mode: shadowMode });
  const style = el("style");
  style.textContent = CSS;

  const box = el("div", `box ${level}`);
  box.setAttribute("role", level === "danger" ? "alert" : "status");

  // Cabecera: esfera, título, consejo, puntaje y cerrar.
  const head = el("div", "head");
  const titles = el("div", "titles");
  titles.append(el("p", "title", LEVEL_LABEL[lang][level]), el("p", "advice", level === "danger" ? t.adviceDanger : t.adviceCaution));
  const close = el("button", "ghost close", "×");
  close.type = "button";
  close.title = t.dismiss;
  close.setAttribute("aria-label", t.dismiss);
  close.addEventListener("click", () => setCollapsed(true));
  head.append(orb(level), titles, el("span", "pill", `${t.score} ${verdict.score}/100`), close);

  // Cuerpo: remitente, dominios oficiales de la marca imitada y motivos.
  const body = el("div", "body");
  const fromHost = sender ? hostFromAddress(sender.address) : "";
  if (sender) {
    const row = el("p", "row");
    row.append(el("span", "label", t.from));
    const name = el("span");
    appendMarked(name, sender.displayName);
    const addr = el("span", "addr");
    const at = sender.address.lastIndexOf("@");
    addr.append(document.createTextNode(` <${sender.address.slice(0, at + 1)}`));
    const dom = el("b");
    appendMarked(dom, sender.address.slice(at + 1));
    addr.append(dom, document.createTextNode(">"));
    row.append(name, addr);
    body.append(row);
  }

  const impersonation = verdict.signals.find((s) => s.kind === "brand-impersonation");
  const brand = brands.find((b) => b.id === impersonation?.brandId);
  if (brand) {
    const shown = brand.domains.slice(0, 4).join(", ");
    const rest = brand.domains.length - 4;
    body.append(el("p", "row official", `${t.officialDomains(brand.name)} ${shown}${rest > 0 ? ` ${t.andMore(rest)}` : ""}`));
  }

  if (verdict.providerVerified) body.append(el("p", "row", t.providerVerified(provider ?? "Gmail")));

  const why = el("p", "row");
  why.append(el("span", "label", t.why));
  const list = el("ul");
  for (const s of verdict.signals) list.append(el("li", undefined, describeSignal(s, lang, brands)));
  body.append(why, list);

  // Pie: confiar en el dominio (solo si la marca está escrita normal y el
  // problema es el dominio del remitente; un homóglifo nunca es legítimo).
  const foot = el("div", "foot");
  const trustable =
    brand &&
    fromHost &&
    !isFreeMailDomain(fromHost) &&
    onTrust &&
    !verdict.signals.some((s) => s.homoglyph || s.kind === "mixed-script" || s.kind === "invisible-chars") &&
    impersonation &&
    (impersonation.field === "display-name" || impersonation.field === "from-domain");
  if (trustable) {
    const domain = baseDomain(fromHost);
    const trust = el("button", undefined, t.trust(domain));
    trust.type = "button";
    trust.addEventListener("click", () => {
      trust.hidden = true;
      const confirm = el("div", "confirm", t.trustConfirm(domain, brand.name));
      const yes = el("button", "primary", t.trustYes);
      yes.type = "button";
      const no = el("button", "ghost", t.cancel);
      no.type = "button";
      yes.addEventListener("click", () => onTrust(brand.id, domain));
      no.addEventListener("click", () => {
        confirm.remove();
        yes.remove();
        no.remove();
        trust.hidden = false;
      });
      foot.prepend(confirm, yes, no);
      yes.focus();
    });
    foot.append(trust);
  }
  foot.append(el("span", "spacer"), el("span", undefined, t.bannerFoot));

  box.append(head, body, foot);

  // Versión minimizada: sigue visible para que el aviso no se pierda.
  const mini = el("div", `box mini ${level}`);
  mini.setAttribute("role", "status");
  const open = el("button", undefined, t.seeDetails);
  open.type = "button";
  open.addEventListener("click", () => setCollapsed(false));
  mini.append(orb(level), el("p", "title", `Doppel · ${LEVEL_LABEL[lang][level]}`), open);

  function setCollapsed(value: boolean) {
    box.hidden = value;
    mini.hidden = !value;
    host.dataset.doppelCollapsed = String(value);
    (value ? open : close).focus();
    onToggle?.(value);
  }
  box.hidden = collapsed;
  mini.hidden = !collapsed;
  host.dataset.doppelCollapsed = String(collapsed);

  root.append(style, box, mini);
  return host;
}
