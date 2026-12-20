import { analyzeUrl, describeSignal, hostFromUrl, LEVEL_LABEL, scriptOf, type Brand, type Lang, type Verdict } from "@doppel/core";
import { adapterForUrl } from "../../adapters/index.ts";
import { statusKey, type MailStatus } from "../../lib/messages.ts";
import { brandsFor, loadSettings, resolveLang } from "../../lib/settings.ts";
import { STRINGS } from "../../ui/strings.ts";

const $ = (id: string) => document.getElementById(id)!;

/** Pinta un texto con las letras no latinas resaltadas. Solo textContent, nunca innerHTML. */
function renderMarked(el: HTMLElement, text: string): boolean {
  let marked = false;
  for (const ch of text) {
    const script = scriptOf(ch.codePointAt(0)!);
    if (script === "Latin" || script === "Common" || script === "Inherited") {
      el.append(document.createTextNode(ch));
    } else {
      const mark = document.createElement("mark");
      mark.textContent = ch;
      mark.title = `U+${ch.codePointAt(0)!.toString(16).toUpperCase().padStart(4, "0")} · ${script}`;
      el.append(mark);
      marked = true;
    }
  }
  return marked;
}

function renderVerdict(verdict: Verdict, lang: Lang, brands: readonly Brand[]) {
  document.body.dataset.level = verdict.level;
  $("level").textContent = LEVEL_LABEL[lang][verdict.level];
  const score = $("score");
  score.textContent = String(verdict.score);
  score.hidden = false;
  const list = $("signals");
  for (const s of verdict.signals) {
    const li = document.createElement("li");
    li.textContent = describeSignal(s, lang, brands);
    list.append(li);
  }
}

function legend(text: string) {
  const li = document.createElement("li");
  li.className = "legend";
  li.textContent = text;
  $("signals").append(li);
}

async function main() {
  const settings = await loadSettings();
  const lang = resolveLang(settings.lang);
  const t = STRINGS[lang];
  const brands = brandsFor(settings);
  document.documentElement.lang = lang;
  $("foot").textContent = t.popupFoot;
  const opts = $("options");
  opts.textContent = t.options;
  opts.addEventListener("click", () => void browser.runtime.openOptionsPage());

  const [tab] = await browser.tabs.query({ active: true, currentWindow: true });
  const url = tab?.url ?? "";

  // En un correo web: mostrar el análisis del correo abierto.
  const adapter = adapterForUrl(url);
  if (adapter && tab?.id !== undefined) {
    $("context").textContent = `${t.mailHeading} · ${adapter.name}`;
    const status = (await browser.storage.session.get(statusKey(tab.id)))[statusKey(tab.id)] as MailStatus | undefined;
    if (!settings.enabled) {
      $("level").textContent = t.mailDisabled;
    } else if (!status) {
      $("level").textContent = t.mailUnread;
    } else if (!status.verdict) {
      $("level").textContent = t.mailNone;
    } else {
      renderVerdict(status.verdict, lang, brands);
      if (status.sender) {
        const el = $("sender");
        el.hidden = false;
        el.append(document.createTextNode(`${t.mailFrom} `));
        const marked = renderMarked(el, `${status.sender.displayName} <${status.sender.address}>`);
        if (marked) legend(t.legend);
      }
    }
    return;
  }

  const host = hostFromUrl(url);
  if (!host) {
    $("level").textContent = t.notWeb;
    return;
  }
  $("context").textContent = t.siteHeading;
  renderVerdict(analyzeUrl(url, { brands }), lang, brands);
  $("host-label").textContent = t.hostLabel;
  if (renderMarked($("host"), host)) legend(t.legend);
}

main().catch((err: unknown) => {
  $("level").textContent = String(err);
});
