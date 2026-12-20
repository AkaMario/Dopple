import { analyzeUrl, describeSignal, hostFromUrl, LEVEL_LABEL, scriptOf } from "@doppel/core";
import { brandsFor, loadSettings, resolveLang } from "../../lib/settings.ts";
import { STRINGS } from "../../ui/strings.ts";

const $ = (id: string) => document.getElementById(id)!;

/** Pinta el dominio con las letras no latinas resaltadas. Solo textContent, nunca innerHTML. */
function renderHost(host: string): boolean {
  const el = $("host");
  let marked = false;
  for (const ch of host) {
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
  const host = hostFromUrl(url);
  if (!host) {
    $("level").textContent = t.notWeb;
    return;
  }

  const verdict = analyzeUrl(url, { brands });
  document.body.dataset.level = verdict.level;
  $("level").textContent = LEVEL_LABEL[lang][verdict.level];
  const score = $("score");
  score.textContent = String(verdict.score);
  score.hidden = false;

  $("host-label").textContent = t.hostLabel;
  const marked = renderHost(host);

  const list = $("signals");
  for (const s of verdict.signals) {
    const li = document.createElement("li");
    li.textContent = describeSignal(s, lang, brands);
    list.append(li);
  }
  if (marked) {
    const li = document.createElement("li");
    li.className = "legend";
    li.textContent = t.legend;
    list.append(li);
  }
}

main().catch((err: unknown) => {
  $("level").textContent = String(err);
});
