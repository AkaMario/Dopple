import { analyzeUrl, describeSignal, hostFromUrl, LEVEL_LABEL, scriptOf, type Lang } from "@doppel/core";

const lang: Lang = browser.i18n.getUILanguage().toLowerCase().startsWith("es") ? "es" : "en";
const T = {
  es: {
    notWeb: "Esta pestaña no es un sitio web.",
    hostLabel: "Dominio, tal como se lee en Unicode:",
    foot: "Análisis local. Doppel no envía datos a ningún servidor.",
    legend: "Resaltado: letras que no son del alfabeto latino.",
  },
  en: {
    notWeb: "This tab is not a website.",
    hostLabel: "Domain, as read in Unicode:",
    foot: "Analyzed locally. Doppel sends no data anywhere.",
    legend: "Highlighted: letters outside the Latin alphabet.",
  },
}[lang];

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
  document.documentElement.lang = lang;
  $("foot").textContent = T.foot;
  const [tab] = await browser.tabs.query({ active: true, currentWindow: true });
  const url = tab?.url ?? "";
  const host = hostFromUrl(url);
  if (!host) {
    $("level").textContent = T.notWeb;
    return;
  }

  const verdict = analyzeUrl(url);
  document.body.dataset.level = verdict.level;
  $("level").textContent = LEVEL_LABEL[lang][verdict.level];
  const score = $("score");
  score.textContent = String(verdict.score);
  score.hidden = false;

  $("host-label").textContent = T.hostLabel;
  const marked = renderHost(host);

  const list = $("signals");
  for (const s of verdict.signals) {
    const li = document.createElement("li");
    li.textContent = describeSignal(s, lang);
    list.append(li);
  }
  if (marked) {
    const li = document.createElement("li");
    li.className = "legend";
    li.textContent = T.legend;
    list.append(li);
  }
}

main().catch((err: unknown) => {
  $("level").textContent = String(err);
});
