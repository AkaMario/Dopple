// Banner sobre el correo abierto. Se pinta en un Shadow DOM cerrado y solo con
// textContent: el contenido de un correo malicioso no puede inyectar HTML ni
// estilos en la interfaz de Doppel, y los estilos de Gmail no la alteran.

import { describeSignal, LEVEL_LABEL, type Brand, type Lang, type Verdict } from "@doppel/core";
import { STRINGS } from "./strings.ts";

export const BANNER_ATTR = "data-doppel-banner";

const CSS = `
:host { all: initial; display: block; margin: 8px 0 12px; }
.box { font: 14px/1.45 "Google Sans", Roboto, system-ui, sans-serif; color: #1f1f1f;
  border: 1px solid; border-left-width: 6px; border-radius: 8px; padding: 10px 14px; }
.box.caution { background: #fff8e1; border-color: #f2b600; }
.box.danger { background: #fdecea; border-color: #c5221f; }
.top { display: flex; align-items: center; gap: 10px; }
.title { font-weight: 600; font-size: 15px; flex: 1; }
.danger .title { color: #a50e0e; }
.caution .title { color: #7a4f00; }
.score { font-size: 12px; opacity: .75; font-variant-numeric: tabular-nums; }
button { font: inherit; font-size: 13px; background: none; border: 0; padding: 2px 6px;
  border-radius: 4px; cursor: pointer; color: inherit; }
button:hover { background: rgba(0,0,0,.06); }
button:focus-visible { outline: 2px solid #0b57d0; }
.close { font-size: 18px; line-height: 1; }
ul { margin: 8px 0 4px; padding-left: 20px; }
li { margin: 2px 0; }
.foot { font-size: 12px; opacity: .7; margin-top: 4px; }
@media (prefers-color-scheme: dark) {
  .box { color: #e3e3e3; }
  .box.caution { background: #3a2f00; }
  .box.danger { background: #3c1614; }
  .danger .title { color: #f2b8b5; }
  .caution .title { color: #fdd663; }
  button:hover { background: rgba(255,255,255,.1); }
}
`;

function el<K extends keyof HTMLElementTagNameMap>(tag: K, cls?: string, text?: string): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text !== undefined) e.textContent = text;
  return e;
}

export interface BannerOptions {
  lang: Lang;
  brands: readonly Brand[];
  onDismiss?: () => void;
}

/** Crea el banner (sin insertarlo). Devuelve null si el veredicto no amerita aviso. */
export function createBanner(verdict: Verdict, { lang, brands, onDismiss }: BannerOptions): HTMLElement | null {
  if (verdict.level === "none") return null;
  const t = STRINGS[lang];

  const host = el("div");
  host.setAttribute(BANNER_ATTR, "");
  // Atributos públicos para las pruebas E2E (el shadow root es cerrado).
  host.dataset.doppelLevel = verdict.level;
  host.dataset.doppelScore = String(verdict.score);
  const root = host.attachShadow({ mode: "closed" });

  const style = el("style");
  style.textContent = CSS;
  const box = el("div", `box ${verdict.level}`);
  box.setAttribute("role", verdict.level === "danger" ? "alert" : "status");

  const top = el("div", "top");
  const title = el("div", "title", `${LEVEL_LABEL[lang][verdict.level]}`);
  const score = el("span", "score", `${t.score} ${verdict.score}/100`);
  const toggle = el("button", "toggle", t.showDetails);
  toggle.type = "button";
  toggle.setAttribute("aria-expanded", "false");
  const close = el("button", "close", "×");
  close.type = "button";
  close.setAttribute("aria-label", t.dismiss);
  close.title = t.dismiss;
  top.append(title, score, toggle, close);

  const list = el("ul");
  for (const s of verdict.signals) list.append(el("li", undefined, describeSignal(s, lang, brands)));
  const foot = el("div", "foot", t.bannerFoot);
  const details = el("div");
  details.append(list, foot);
  // En «Posible suplantación» los motivos se ven de entrada.
  const open = verdict.level === "danger";
  details.hidden = !open;
  toggle.textContent = open ? t.hideDetails : t.showDetails;
  toggle.setAttribute("aria-expanded", String(open));

  toggle.addEventListener("click", () => {
    details.hidden = !details.hidden;
    toggle.textContent = details.hidden ? t.showDetails : t.hideDetails;
    toggle.setAttribute("aria-expanded", String(!details.hidden));
  });
  close.addEventListener("click", () => {
    host.remove();
    onDismiss?.();
  });

  box.append(top, details);
  root.append(style, box);
  return host;
}
