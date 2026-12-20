// Logo de Doppel: una esfera y su «doble» (un anillo desplazado detrás).
// La esfera toma el color del estado del correo abierto.

export const STATES = {
  neutral: { base: "#4f46e5", light: "#a5b4fc", dark: "#312e81" },
  ok: { base: "#16a34a", light: "#86efac", dark: "#14532d" },
  caution: { base: "#f59e0b", light: "#fde68a", dark: "#92400e" },
  danger: { base: "#dc2626", light: "#fca5a5", dark: "#7f1d1d" },
};

export function iconSvg(state = "neutral", size = 128) {
  const c = STATES[state];
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 128 128">
  <defs>
    <radialGradient id="g-${state}" cx="38%" cy="32%" r="70%">
      <stop offset="0" stop-color="${c.light}"/>
      <stop offset="0.45" stop-color="${c.base}"/>
      <stop offset="1" stop-color="${c.dark}"/>
    </radialGradient>
  </defs>
  <circle cx="44" cy="46" r="34" fill="none" stroke="#64748b" stroke-width="9" stroke-opacity="0.9"/>
  <circle cx="76" cy="76" r="46" fill="url(#g-${state})"/>
  <ellipse cx="62" cy="58" rx="15" ry="10" fill="#fff" fill-opacity="0.45" transform="rotate(-35 62 58)"/>
</svg>`;
}

export function wordmarkSvg() {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="420" height="128" viewBox="0 0 420 128">
  ${iconSvg("neutral").replace(/^<svg[^>]*>/, "<g>").replace(/<\/svg>$/, "</g>")}
  <text x="140" y="88" font-family="system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif" font-size="68" font-weight="700" fill="#4f46e5" letter-spacing="-1">Doppel</text>
</svg>`;
}
