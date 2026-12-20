import { DEFAULT_BRANDS, type Brand } from "@doppel/core";
import { isValidDomain, loadSettings, resolveLang, saveSettings, type LangSetting, type Settings } from "../../lib/settings.ts";
import { STRINGS } from "../../ui/strings.ts";

const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;
let settings: Settings;

function text(id: string, value: string) {
  $(id).textContent = value;
}

function brandItem(b: Brand, onRemove?: () => void): HTMLLIElement {
  const li = document.createElement("li");
  const name = document.createElement("strong");
  name.textContent = b.name;
  const domains = document.createElement("span");
  domains.className = "domains";
  domains.textContent = b.domains.join(", ");
  li.append(name, domains);
  if (onRemove) {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.textContent = STRINGS[resolveLang(settings.lang)].optRemove;
    btn.addEventListener("click", onRemove);
    li.append(btn);
  }
  return li;
}

function render() {
  const t = STRINGS[resolveLang(settings.lang)];
  document.documentElement.lang = resolveLang(settings.lang);
  text("title", t.optTitle);
  text("enabled-label", t.optEnabled);
  text("lang-label", t.optLang);
  text("lang-auto", t.optLangAuto);
  text("brands-title", t.optBrands);
  text("brands-help", t.optBrandsHelp);
  text("custom-title", t.optCustom);
  text("builtin-title", t.optBuiltIn);
  text("name-label", t.optName);
  text("keywords-label", t.optKeywords);
  text("domains-label", t.optDomains);
  text("add", t.optAdd);
  text("privacy", t.optPrivacy);

  $<HTMLInputElement>("enabled").checked = settings.enabled;
  $<HTMLSelectElement>("lang").value = settings.lang;

  const custom = $("custom-list");
  custom.replaceChildren(
    ...settings.customBrands.map((b) =>
      brandItem(b, () => void update({ ...settings, customBrands: settings.customBrands.filter((x) => x.id !== b.id) })),
    ),
  );
  $("no-brands").hidden = settings.customBrands.length > 0;
  text("no-brands", t.optNone);
  $("builtin-list").replaceChildren(...DEFAULT_BRANDS.map((b) => brandItem(b)));

  text("trusted-title", t.optTrusted);
  text("trusted-help", t.optTrustedHelp);
  const trustedSection = settings.trusted.length > 0;
  for (const id of ["trusted-title", "trusted-help", "trusted-list"]) $(id).hidden = !trustedSection;
  const allBrands = [...DEFAULT_BRANDS, ...settings.customBrands];
  $("trusted-list").replaceChildren(
    ...settings.trusted.map((tr) =>
      brandItem(
        { id: tr.brandId, name: allBrands.find((b) => b.id === tr.brandId)?.name ?? tr.brandId, keywords: [], domains: [tr.domain] },
        () => void update({ ...settings, trusted: settings.trusted.filter((x) => x !== tr) }),
      ),
    ),
  );
}

async function update(next: Settings) {
  settings = next;
  await saveSettings(settings);
  render();
  text("status", STRINGS[resolveLang(settings.lang)].optSaved);
  setTimeout(() => text("status", ""), 1500);
}

const splitList = (s: string) => s.split(",").map((x) => x.trim().toLowerCase()).filter(Boolean);

async function main() {
  settings = await loadSettings();
  render();

  $<HTMLInputElement>("enabled").addEventListener("change", (e) =>
    void update({ ...settings, enabled: (e.target as HTMLInputElement).checked }),
  );
  $<HTMLSelectElement>("lang").addEventListener("change", (e) =>
    void update({ ...settings, lang: (e.target as HTMLSelectElement).value as LangSetting }),
  );

  $<HTMLFormElement>("add-form").addEventListener("submit", (e) => {
    e.preventDefault();
    const t = STRINGS[resolveLang(settings.lang)];
    const name = $<HTMLInputElement>("name").value.trim();
    const domains = splitList($<HTMLInputElement>("domains").value).map((d) => d.replace(/^https?:\/\//, "").replace(/\/.*$/, ""));
    const keywords = splitList($<HTMLInputElement>("keywords").value);
    if (!name) return text("error", t.optErrName);
    if (!domains.length || !domains.every(isValidDomain)) return text("error", t.optErrDomains);
    text("error", "");
    const brand: Brand = {
      id: `user-${Date.now().toString(36)}`,
      name,
      keywords: keywords.length ? keywords : [name.toLowerCase()],
      domains,
    };
    $<HTMLFormElement>("add-form").reset();
    void update({ ...settings, customBrands: [...settings.customBrands, brand] });
  });
}

void main();
