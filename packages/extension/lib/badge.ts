import type { RiskLevel } from "@doppel/core";

/** Punto verde con ✓ si el correo está bien; «!» ámbar o rojo si hay señales. */
export const BADGE: Record<RiskLevel, { text: string; color: string; title: Record<"es" | "en", string> }> = {
  none: { text: "✓", color: "#1e8e3e", title: { es: "Doppel: el correo abierto no tiene señales de suplantación", en: "Doppel: no impersonation signals in the open email" } },
  caution: { text: "!", color: "#f9ab00", title: { es: "Doppel: revisa con cuidado el correo abierto", en: "Doppel: check the open email carefully" } },
  danger: { text: "!", color: "#d93025", title: { es: "Doppel: posible suplantación en el correo abierto", en: "Doppel: possible impersonation in the open email" } },
};
