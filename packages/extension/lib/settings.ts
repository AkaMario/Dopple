// Preferencias del usuario en storage.local. Nunca se guardan remitentes ni
// contenido de correos: solo idioma, interruptor y marcas propias.

import { DEFAULT_BRANDS, type Brand } from "@doppel/core";

export type LangSetting = "auto" | "es" | "en";

export interface Settings {
  enabled: boolean;
  lang: LangSetting;
  customBrands: Brand[];
}

export const DEFAULT_SETTINGS: Settings = { enabled: true, lang: "auto", customBrands: [] };

const KEY = "settings";

export async function loadSettings(): Promise<Settings> {
  const stored = (await browser.storage.local.get(KEY))[KEY] as Partial<Settings> | undefined;
  return { ...DEFAULT_SETTINGS, ...sanitize(stored ?? {}) };
}

export async function saveSettings(s: Settings): Promise<void> {
  await browser.storage.local.set({ [KEY]: sanitize(s) });
}

export function onSettingsChanged(cb: (s: Settings) => void): void {
  browser.storage.onChanged.addListener((changes, area) => {
    if (area === "local" && KEY in changes) void loadSettings().then(cb);
  });
}

/** Marcas incluidas más las del usuario. */
export function brandsFor(s: Settings): readonly Brand[] {
  return s.customBrands.length ? [...DEFAULT_BRANDS, ...s.customBrands] : DEFAULT_BRANDS;
}

const DOMAIN = /^(?=.{3,253}$)(?:[\p{L}\p{N}](?:[\p{L}\p{N}-]{0,61}[\p{L}\p{N}])?\.)+[\p{L}]{2,63}$/u;

export function isValidDomain(d: string): boolean {
  return DOMAIN.test(d);
}

/** Lo que venga de storage se valida: otra extensión o una versión vieja pudo dejar basura. */
function sanitize(s: Partial<Settings>): Partial<Settings> {
  const out: Partial<Settings> = {};
  if (typeof s.enabled === "boolean") out.enabled = s.enabled;
  if (s.lang === "auto" || s.lang === "es" || s.lang === "en") out.lang = s.lang;
  if (Array.isArray(s.customBrands)) {
    out.customBrands = s.customBrands
      .filter((b): b is Brand => !!b && typeof b.id === "string" && typeof b.name === "string")
      .map((b) => ({
        id: b.id.slice(0, 64),
        name: b.name.slice(0, 64),
        keywords: (Array.isArray(b.keywords) ? b.keywords : []).filter((k) => typeof k === "string" && k.trim()).map((k) => k.trim().toLowerCase()).slice(0, 10),
        domains: (Array.isArray(b.domains) ? b.domains : []).filter((d) => typeof d === "string" && isValidDomain(d.trim().toLowerCase())).map((d) => d.trim().toLowerCase()).slice(0, 20),
      }))
      .filter((b) => b.keywords.length > 0)
      .slice(0, 100);
  }
  return out;
}

export function resolveLang(setting: LangSetting): "es" | "en" {
  if (setting !== "auto") return setting;
  return browser.i18n.getUILanguage().toLowerCase().startsWith("es") ? "es" : "en";
}
