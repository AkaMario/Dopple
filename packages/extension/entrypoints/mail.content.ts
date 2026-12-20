// Content script de los correos web: observa cuándo se abre un correo, llama
// al adaptador del proveedor y al motor, monta el banner y avisa al fondo para
// pintar el indicador del ícono. No hace peticiones de red.

import { analyze, type Verdict } from "@doppel/core";
import { adapterForUrl } from "../adapters/index.ts";
import { MAIL_MATCHES } from "../adapters/hosts.ts";
import type { OpenMessage } from "../adapters/types.ts";
import type { MailStatus } from "../lib/messages.ts";
import { brandsFor, loadSettings, onSettingsChanged, resolveLang } from "../lib/settings.ts";
import { BANNER_ATTR, createBanner } from "../ui/banner.ts";

interface State {
  fingerprint: string;
  banner: HTMLElement | null;
  dismissed: boolean;
  verdict: Verdict;
}

const RANK = { none: 0, caution: 1, danger: 2 } as const;

export default defineContentScript({
  matches: MAIL_MATCHES,
  runAt: "document_idle",
  async main(ctx) {
    const adapter = adapterForUrl(location.href);
    if (!adapter) return;

    // Si una versión anterior de Doppel dejó banners (actualización), quitarlos.
    for (const b of document.querySelectorAll(`[${BANNER_ATTR}]`)) b.remove();

    let settings = await loadSettings();
    let states = new WeakMap<HTMLElement, State>();
    let lastReport = "";

    const render = (msg: OpenMessage): State | null => {
      const fingerprint = JSON.stringify(msg.envelope);
      const prev = states.get(msg.element);
      if (prev && prev.fingerprint === fingerprint && (prev.dismissed || prev.banner === null || prev.banner.isConnected)) {
        return prev;
      }
      prev?.banner?.remove();
      if (!settings.enabled) return null;

      const brands = brandsFor(settings);
      const verdict = analyze(msg.envelope, { brands });
      const state: State = { fingerprint, banner: null, dismissed: false, verdict };
      states.set(msg.element, state);
      state.banner = createBanner(verdict, {
        lang: resolveLang(settings.lang),
        brands,
        onDismiss: () => (state.dismissed = true),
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

    scan();
  },
});
