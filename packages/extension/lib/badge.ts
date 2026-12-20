import type { RiskLevel } from "@doppel/core";

export type IconState = "neutral" | "ok" | "caution" | "danger";

export const STATE_FOR_LEVEL: Record<RiskLevel, IconState> = { none: "ok", caution: "caution", danger: "danger" };

/** Rutas del ícono de la barra para cada estado: la esfera del logo cambia de color. */
export const ICON_PATHS = (state: IconState) => ({ 16: `/state/${state}-16.png`, 32: `/state/${state}-32.png` });

export const ICON_TITLE: Record<IconState, Record<"es" | "en", string>> = {
  neutral: { es: "Doppel", en: "Doppel" },
  ok: { es: "Doppel: el correo abierto no tiene señales de suplantación", en: "Doppel: no impersonation signals in the open email" },
  caution: { es: "Doppel: revisa con cuidado el correo abierto", en: "Doppel: check the open email carefully" },
  danger: { es: "Doppel: posible suplantación en el correo abierto", en: "Doppel: possible impersonation in the open email" },
};
