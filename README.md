# Doppel

Extensión de navegador open source que detecta correos y sitios que imitan a
una marca con caracteres Unicode de apariencia idéntica (homóglifos), como una
«а» cirílica en lugar de una «a» latina. Todo el análisis ocurre en el
navegador: ningún dato sale del equipo.

> Estado: fase 1 (motor de detección) y una extensión mínima que revisa la
> URL de la pestaña activa. La integración con Gmail viene después.

![Popup de Doppel sobre pаypal.com con «а» cirílica](docs/img/popup-paypal-cirilico.png)

## Estructura

```
packages/
  core/        motor de detección: función pura, sin dependencias de runtime
  extension/   extensión Manifest V3 (WXT) para Chrome, Brave y Firefox
docs/decisions ADRs
```

## Requisitos

- Node 22 o superior
- pnpm (se activa con `corepack enable`; la versión está fijada en `package.json`)

## Uso

```sh
pnpm install
pnpm test          # pruebas unitarias y de propiedades del motor
pnpm typecheck
```

### Extensión

```sh
pnpm --filter @doppel/extension dev            # Chrome con recarga automática
pnpm --filter @doppel/extension build          # .output/chrome-mv3
pnpm --filter @doppel/extension build:firefox  # .output/firefox-mv3
```

Para cargarla a mano en Chrome o Brave: `chrome://extensions`, activar «Modo
desarrollador», «Cargar descomprimida» y elegir `packages/extension/.output/chrome-mv3`.

### Motor

```ts
import { analyze, analyzeUrl } from "@doppel/core";

analyze({
  version: 1,
  from: { displayName: "Bаncolombia", address: "alertas@dominio-cualquiera.xyz" },
  links: [],
});
// → { score: 90, level: "danger", signals: [brand-impersonation, mixed-script], … }

analyzeUrl("https://xn--pypal-4ve.com/login"); // pаypal.com con «а» cirílica → danger
```

| Señal | Peso |
| --- | --- |
| Marca protegida (por skeleton) fuera de sus dominios oficiales | 60 |
| Scripts mezclados en una palabra | 30 |
| Enlace cuyo texto muestra otro dominio (por enlace, tope 50) | 25 |
| DMARC `fail` | 20 |
| Reply-To en otro dominio | 15 |
| Caracteres invisibles dentro de una palabra | 15 |

Niveles: 0–29 sin aviso, 30–59 «Revisa con cuidado», 60+ «Posible suplantación».

La lista de marcas está en `packages/core/src/data/brands.json`.

La extensión mínima solo pide el permiso `activeTab`: lee la URL de la pestaña
cuando abres el popup, la pasa a Unicode y resalta las letras que no son del
alfabeto latino. No tiene `host_permissions` ni hace peticiones de red.

## Licencia

[MIT](LICENSE)
