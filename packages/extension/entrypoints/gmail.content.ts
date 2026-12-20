// Content script de Gmail: observa cuándo se abre un correo, llama al
// adaptador y al motor, y monta el banner. No hace peticiones de red.

import { analyze } from "@doppel/core";
import { readOpenMessages, type GmailMessage } from "../adapters/gmail/read.ts";
import { BANNER_ATTR, createBanner } from "../ui/banner.ts";
import { brandsFor, loadSettings, onSettingsChanged, resolveLang } from "../lib/settings.ts";

interface State {
  fingerprint: string;
  banner: HTMLElement | null;
  dismissed: boolean;
}

export default defineContentScript({
  matches: ["https://mail.google.com/*"],
  runAt: "document_idle",
  async main() {
    let settings = await loadSettings();
    let states = new WeakMap<HTMLElement, State>();

    const render = (msg: GmailMessage) => {
      const fingerprint = JSON.stringify(msg.envelope);
      const prev = states.get(msg.element);
      if (prev && prev.fingerprint === fingerprint) {
        // Mismo contenido: nada que hacer, salvo que Gmail haya borrado el banner al redibujar.
        if (prev.dismissed || prev.banner === null || prev.banner.isConnected) return;
      }
      prev?.banner?.remove();

      const state: State = { fingerprint, banner: null, dismissed: false };
      states.set(msg.element, state);
      if (!settings.enabled) return;

      const brands = brandsFor(settings);
      const verdict = analyze(msg.envelope, { brands });
      state.banner = createBanner(verdict, {
        lang: resolveLang(settings.lang),
        brands,
        onDismiss: () => (state.dismissed = true),
      });
      if (state.banner) msg.body.before(state.banner);
    };

    const scan = () => {
      for (const msg of readOpenMessages(document)) render(msg);
    };

    let timer: ReturnType<typeof setTimeout> | undefined;
    new MutationObserver(() => {
      clearTimeout(timer);
      timer = setTimeout(scan, 200);
    }).observe(document.body, { childList: true, subtree: true });

    onSettingsChanged((s) => {
      settings = s;
      for (const b of document.querySelectorAll(`[${BANNER_ATTR}]`)) b.remove();
      states = new WeakMap();
      scan();
    });

    scan();
  },
});
