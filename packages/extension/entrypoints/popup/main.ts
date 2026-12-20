import { analyzeUrl, describeSignal, hostFromUrl, LEVEL_LABEL, scriptOf, type Brand, type Lang, type Verdict } from "@doppel/core";
import { adapterForUrl } from "../../adapters/index.ts";
import { statusKey, type MailStatus, type Ping } from "../../lib/messages.ts";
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

const readStored = async (tabId: number) =>
  (await browser.storage.session.get(statusKey(tabId)))[statusKey(tabId)] as MailStatus | undefined;

/**
 * Estado del correo abierto en la pestaña. Si Doppel no está corriendo ahí
 * (la pestaña se abrió antes de instalar o actualizar la extensión), se
 * inyecta ahora y se espera su primer reporte.
 */
async function mailStatus(tabId: number): Promise<MailStatus | undefined> {
  const stored = await readStored(tabId);
  if (stored) return stored;
  try {
    const live = (await browser.tabs.sendMessage(tabId, { type: "doppel-ping" } satisfies Ping)) as MailStatus | null;
    if (live) return live;
  } catch {
    // Nadie respondió: el content script no está en la pestaña.
    try {
      await browser.scripting.executeScript({ target: { tabId }, files: ["/content-scripts/mail.js"] });
    } catch (err) {
      console.error("[Doppel]", err);
      return undefined;
    }
  }
  for (let i = 0; i < 15; i++) {
    await new Promise((r) => setTimeout(r, 100));
    const s = await readStored(tabId);
    if (s) return s;
  }
  return undefined;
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
    const status = await mailStatus(tab.id);
    if (status?.error) {
      $("level").textContent = `${t.mailUnread} (${status.error})`;
    } else if (!settings.enabled) {
      $("level").textContent = t.mailDisabled;
    } else if (!status) {
      $("level").textContent = t.mailUnread;
    } else if (!status.verdict) {
      $("level").textContent = t.mailNone;
    } else {
      renderVerdict(status.verdict, lang, brands);
      if (status.verdict.level !== "none") {
        $("advice").textContent = status.verdict.level === "danger" ? t.adviceDanger : t.adviceCaution;
        $("advice").hidden = false;
      }
      const imp = status.verdict.signals.find((x) => x.kind === "brand-impersonation");
      const brand = brands.find((b) => b.id === imp?.brandId);
      if (brand) {
        $("official").textContent = `${t.officialDomains(brand.name)} ${brand.domains.join(", ")}`;
        $("official").hidden = false;
      }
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
