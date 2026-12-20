// Content script de los correos web: observa cuándo se abre un correo, llama
// al adaptador del proveedor y al motor, monta el banner y avisa al fondo para
// pintar el indicador del ícono. No hace peticiones de red.

import { analyze, type Verdict } from "@doppel/core";
import { adapterForUrl } from "../adapters/index.ts";
import { MAIL_MATCHES } from "../adapters/hosts.ts";
import type { MailAdapter, OpenMessage } from "../adapters/types.ts";
import type { ContentScriptContext } from "wxt/utils/content-script-context";
import { isPing, type MailStatus } from "../lib/messages.ts";
import { brandsFor, loadSettings, onSettingsChanged, resolveLang, saveSettings } from "../lib/settings.ts";
import { BANNER_ATTR, createBanner } from "../ui/banner.ts";

interface State {
  fingerprint: string;
  banner: HTMLElement | null;
  collapsed: boolean;
  verdict: Verdict;
}

const RANK = { none: 0, caution: 1, danger: 2 } as const;

export default defineContentScript({
  matches: MAIL_MATCHES,
  runAt: "document_idle",
  async main(ctx) {
    const adapter = adapterForUrl(location.href);
    if (!adapter) return;
    try {
      await run(ctx, adapter);
    } catch (err) {
      console.error("[Doppel]", err);
      const status: MailStatus = { type: "mail-status", provider: adapter.name, messages: 0, verdict: null, sender: null, error: String(err) };
      browser.runtime.sendMessage(status).catch(() => {});
    }
  },
});

async function run(ctx: ContentScriptContext, adapter: MailAdapter) {
  // Si una versión anterior de Doppel dejó banners (actualización), quitarlos.
  for (const b of document.querySelectorAll(`[${BANNER_ATTR}]`)) b.remove();

  let settings = await loadSettings();
  let states = new WeakMap<HTMLElement, State>();
  let lastReport = "";
  let lastStatus: MailStatus | null = null;

  // El popup pregunta si Doppel corre en esta pestaña; se responde con el último estado.
  browser.runtime.onMessage.addListener((msg: unknown, _sender, sendResponse: (r: unknown) => void) => {
    if (!isPing(msg)) return;
    sendResponse(lastStatus);
    return true;
  });

  const render = (msg: OpenMessage): State | null => {
    const fingerprint = JSON.stringify(msg.envelope);
    const prev = states.get(msg.element);
    // Mismo correo y el aviso sigue justo antes del cuerpo: nada que hacer. Si
    // Gmail redibujó el mensaje (el aviso quedó suelto o junto a un cuerpo que
    // ya no se ve), se vuelve a montar, respetando si estaba minimizado.
    if (prev && prev.fingerprint === fingerprint && (prev.banner === null || (prev.banner.isConnected && prev.banner.nextElementSibling === msg.body))) {
      return prev;
    }
    prev?.banner?.remove();
    // Copias huérfanas del aviso (sin contenido) que quedan si el proveedor clona el mensaje.
    for (const stray of msg.element.querySelectorAll(`[${BANNER_ATTR}]`)) stray.remove();
    if (!settings.enabled) return null;

    const brands = brandsFor(settings);
    const verdict = analyze(msg.envelope, { brands });
    const state: State = { fingerprint, banner: null, collapsed: prev?.fingerprint === fingerprint ? prev.collapsed : false, verdict };
    states.set(msg.element, state);
    state.banner = createBanner(verdict, {
      lang: resolveLang(settings.lang),
      brands,
      sender: msg.envelope.from,
      provider: adapter.name,
      collapsed: state.collapsed,
      onToggle: (collapsed) => (state.collapsed = collapsed),
      onTrust: (brandId, domain) => {
        if (settings.trusted.some((x) => x.brandId === brandId && x.domain === domain)) return;
        void saveSettings({ ...settings, trusted: [...settings.trusted, { brandId, domain }] });
      },
    });
    if (state.banner) msg.body.before(state.banner);
    return state;
  };

  const report = (messages: OpenMessage[], results: (State | null)[]) => {
    let worst: { verdict: Verdict; msg: OpenMessage } | null = null;
    results.forEach((s, i) => {
      if (s && (!worst || RANK[s.verdict.level] > RANK[worst.verdict.level] || (RANK[s.verdict.level] === RANK[worst.verdict.level] && s.verdict.score > worst.verdict.score))) {
        worst = { verdict: s.verdict, msg: messages[i]! };
      }
    });
    const w = worst as { verdict: Verdict; msg: OpenMessage } | null;
    const status: MailStatus = {
      type: "mail-status",
      provider: adapter.name,
      messages: settings.enabled ? messages.length : 0,
      verdict: w?.verdict ?? null,
      sender: w ? { ...w.msg.envelope.from } : null,
    };
    lastStatus = status;
    const key = JSON.stringify(status);
    if (key === lastReport) return;
    lastReport = key;
    browser.runtime.sendMessage(status).catch(() => {});
  };

  const scan = () => {
    if (ctx.isInvalid) return;
    const messages = adapter.readOpenMessages(document);
    report(messages, messages.map(render));
  };

  let timer: ReturnType<typeof setTimeout> | undefined;
  const observer = new MutationObserver(() => {
    clearTimeout(timer);
    timer = setTimeout(scan, 200);
  });
  observer.observe(document.body, { childList: true, subtree: true });
  // Red de seguridad: si Gmail mueve o reemplaza el mensaje sin que el
  // observador lo note, el aviso vuelve a aparecer en menos de 2 s.
  ctx.setInterval(scan, 2000);
  ctx.onInvalidated(() => {
    observer.disconnect();
    for (const b of document.querySelectorAll(`[${BANNER_ATTR}]`)) b.remove();
  });

  onSettingsChanged((s) => {
    settings = s;
    for (const b of document.querySelectorAll(`[${BANNER_ATTR}]`)) b.remove();
    states = new WeakMap();
    lastReport = "";
    scan();
  });

  console.info(`[Doppel] activo en ${adapter.name}`);
  scan();
}
