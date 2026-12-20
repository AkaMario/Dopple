// Service worker: pinta el indicador del ícono según lo que reporta el content
// script de cada pestaña de correo, y al instalar o actualizar inyecta Doppel
// en las pestañas de correo que ya estaban abiertas (si no, habría que recargarlas).

import { MAIL_MATCHES } from "../adapters/index.ts";
import { BADGE } from "../lib/badge.ts";
import { statusKey, type MailStatus } from "../lib/messages.ts";
import { resolveLang, loadSettings } from "../lib/settings.ts";

export default defineBackground(() => {
  browser.runtime.onMessage.addListener((msg: unknown, sender) => {
    const tabId = sender.tab?.id;
    if (tabId === undefined || !isStatus(msg)) return;
    void updateTab(tabId, msg);
  });

  browser.tabs.onRemoved.addListener((tabId) => void browser.storage.session.remove(statusKey(tabId)));

  browser.runtime.onInstalled.addListener(async () => {
    const tabs = await browser.tabs.query({ url: [...MAIL_MATCHES] });
    for (const tab of tabs) {
      if (tab.id === undefined || tab.discarded) continue;
      try {
        await browser.scripting.executeScript({ target: { tabId: tab.id }, files: ["/content-scripts/mail.js"] });
      } catch {
        /* pestaña sin acceso (p. ej. cargando): se analizará al recargarla */
      }
    }
  });
});

function isStatus(msg: unknown): msg is MailStatus {
  return typeof msg === "object" && msg !== null && (msg as MailStatus).type === "mail-status";
}

async function updateTab(tabId: number, status: MailStatus) {
  await browser.storage.session.set({ [statusKey(tabId)]: status });
  const action = browser.action;
  if (!status.verdict || status.messages === 0) {
    await action.setBadgeText({ tabId, text: "" });
    await action.setTitle({ tabId, title: "Doppel" });
    return;
  }
  const lang = resolveLang((await loadSettings()).lang);
  const b = BADGE[status.verdict.level];
  await action.setBadgeBackgroundColor({ tabId, color: b.color });
  if ("setBadgeTextColor" in action) await action.setBadgeTextColor({ tabId, color: "#ffffff" });
  await action.setBadgeText({ tabId, text: b.text });
  await action.setTitle({ tabId, title: b.title[lang] });
}
