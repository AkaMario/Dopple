<p align="center"><img src="docs/logo/doppel-logo.svg" alt="Doppel" width="315"></p>

# Doppel

Extensión de navegador open source que avisa cuando un correo o sitio
**podría** estar imitando a una marca, por ejemplo con caracteres Unicode de
apariencia idéntica (homóglifos), como una «а» cirílica en lugar de una «a»
latina. Todo el análisis ocurre en el
navegador: ningún correo sale del equipo.

![Banner de Doppel sobre un correo de «Bаncolombia» con «а» cirílica](docs/img/banner-gmail.png)

## Qué hace

- **En Gmail, Outlook (Hotmail y Microsoft 365) y Yahoo Mail** (Chrome, Brave,
  Firefox): analiza cada correo que abres y, si encuentra señales de
  suplantación, muestra un aviso sobre el mensaje con el nivel de riesgo y el
  motivo de cada señal.
- **Indicador en el ícono**: la esfera del logo cambia de color según el
  correo abierto: verde si está bien, ámbar si conviene revisarlo y roja si
  es una posible suplantación (azul cuando no hay un correo abierto). Al
  pulsar el ícono se ve el remitente con las letras no latinas resaltadas.
- **En cualquier otro sitio**: el botón de la extensión muestra el dominio de
  la pestaña tal como se lee en Unicode, con las letras no latinas resaltadas.
- **Opciones**: activar o desactivar el análisis, idioma (español o inglés),
  marcas propias para vigilar (tu empresa, tu universidad…) y los dominios en
  los que confías.
- **«Lo reconozco»**: si un correo real de una marca sale marcado, el aviso
  permite confiar en el dominio del remitente (con confirmación, nunca para
  Gmail, Outlook u otro correo gratuito, ni si la marca lleva homóglifos). La
  lista de dominios de cada marca y su fuente está en [docs/marcas.md](docs/marcas.md).

Doppel no detecta «contiene cirílico»: compara el *skeleton* de UTS #39 de
cada nombre, dominio y enlace contra una lista de 72 marcas (bancos, billeteras,
entidades del Estado, salud, pensiones, servicios públicos, telefonía,
comercio y envíos de Colombia, más las globales más suplantadas), así que no
penaliza correos legítimos en ruso, ucraniano o griego. Cada dominio oficial
tiene evidencia verificable (certificado de marca VMC, certificado TLS de la
organización o el mismo Microsoft 365): ver [docs/marcas.md](docs/marcas.md).

| Señal | Peso |
| --- | --- |
| Marca protegida (por skeleton) fuera de sus dominios oficiales, o dominio oficial incrustado (`bancolombia.com.pagos.xyz`) | 60 |
| Lo mismo, pero Gmail muestra al remitente como verificado (BIMI) y la marca está escrita normal | 20 |
| Scripts mezclados en una palabra | 30 |
| Enlace cuyo texto muestra otro dominio (por enlace, tope 50) | 25 |
| DMARC `fail` | 20 |
| Reply-To en otro dominio | 15 |
| Caracteres invisibles dentro de una palabra | 15 |

Niveles: 0–29 sin aviso, 30–59 «Revisa con cuidado», 60+ «Posible suplantación».

## Métricas

Sobre el corpus sintético de `corpus/` (544 correos), medido en cada PR:

| Métrica | Valor | Objetivo |
| --- | --- | --- |
| Detección de phishing (272 correos) | 97,8 % | ≥ 95 % |
| Falsos positivos (272 legítimos, 12 idiomas, las 72 marcas) | 0,7 % | < 1 % |
| Tiempo por correo, p95 | ~2 ms | < 50 ms |

Además de los ejemplos fijos, las pruebas generan miles de ataques al azar
contra **cada** marca de la lista (letra cambiada por un homóglifo de otro
alfabeto, caracteres invisibles, ancho completo, dominio oficial incrustado,
enlaces que muestran el dominio oficial) y comprueban que ningún dominio o
subdominio oficial da aviso. Los adaptadores se prueban con HTML recortado,
nodos borrados y texto hostil al azar.

Los dos falsos positivos son organizaciones reales cuyo nombre incluye una
marca («Google Developer Group Medellín»); están en el corpus a propósito. El
corpus es sintético: ver [ADR 0003](docs/decisions/0003-corpus-y-metricas.md).

## Privacidad

- Ninguna petición de red. Permisos: `activeTab`, `storage` y `scripting`,
  y acceso solo a los hosts de Gmail, Outlook y Yahoo Mail (no a todos los
  sitios). `scripting` sirve para activar Doppel en las pestañas de correo que
  ya estaban abiertas al instalarla.
- El aviso se pinta en un Shadow DOM cerrado y solo con `textContent`.
- `storage.local` guarda solo preferencias y marcas agregadas por ti.

## Estructura

```
packages/
  core/        motor de detección: función pura, sin dependencias de runtime
  extension/   extensión Manifest V3 (WXT): adaptadores de Gmail, Outlook y Yahoo, banner, indicador, popup, opciones
tools/eval/    generador del corpus y script de métricas
tools/brands/  búsqueda de dominios de envío con evidencia (VMC, TLS, Microsoft 365)
corpus/        544 correos .eml etiquetados
docs/          modelo de amenazas y ADRs
```

## Desarrollo

Requisitos: Node 22.18 o superior y pnpm (`corepack enable` instala la versión
fijada en `package.json`).

```sh
pnpm install
pnpm test                                     # motor, adaptador y métricas
pnpm typecheck
pnpm --filter @doppel/extension dev           # Chrome con recarga automática
pnpm --filter @doppel/extension dev:firefox
pnpm --filter @doppel/extension build         # .output/chrome-mv3 (Chrome y Brave)
pnpm --filter @doppel/extension build:firefox # .output/firefox-mv3
pnpm --filter @doppel/extension zip           # paquetes para las tiendas
pnpm --filter @doppel/extension e2e           # Playwright sobre fixtures de Gmail
node tools/eval/evaluate.ts --errors          # métricas y correos mal clasificados
```

Para cargarla sin tienda en Chrome o Brave: `chrome://extensions` → «Modo
desarrollador» → «Cargar descomprimida» → `packages/extension/.output/chrome-mv3`.
En Firefox: `about:debugging` → «Este Firefox» → «Cargar complemento temporal»
→ `packages/extension/.output/firefox-mv3/manifest.json`.

Chrome estable ya no acepta `--load-extension`, así que las pruebas E2E usan el
Chromium de Playwright, o el navegador que indiques con `PW_CHROMIUM_PATH`
(por ejemplo `PW_CHROMIUM_PATH=/usr/bin/brave-browser`).

La lista de marcas está en `packages/core/src/data/brands.json`; para buscar y
probar dominios de envío nuevos, `pnpm --filter @doppel/brands discover` (ver
[docs/marcas.md](docs/marcas.md)). Las tablas de
Unicode 17 se regeneran con `pnpm --filter @doppel/core gen:unicode`.

## Alcance de los avisos

Los avisos de Doppel son **estimaciones automáticas y orientativas**. Doppel
no afirma que un remitente o un dominio sea falso, ni certifica que sea
legítimo: indica que no pudo confirmar que el dominio pertenezca a la marca y
qué señales lo hacen sospechoso, para que la persona lo verifique por los
canales oficiales de la marca. La lista de dominios conocidos se arma con
evidencia pública (ver [docs/marcas.md](docs/marcas.md)) y puede estar
incompleta. Los nombres de las marcas pertenecen a sus dueños; Doppel no está
afiliado a ninguna de ellas ni cuenta con su aval.

## Límites conocidos

Ver [docs/modelo-de-amenazas.md](docs/modelo-de-amenazas.md). En resumen: no
detecta typosquatting solo con letras latinas (`bancolombla.com`, `m0vi1`),
las marcas que son palabras comunes («Claro», «Protección») solo alertan si
llevan homóglifos, «Nu» solo se reconoce como «Nu Colombia» o «Nubank», no verifica
SPF/DKIM/DMARC por su cuenta, y en el correo web no lee `Authentication-Results`.
Los adaptadores de Outlook y Yahoo están probados solo con páginas sintéticas.

## Seguridad

Para reportar una vulnerabilidad de la extensión, ver [SECURITY.md](SECURITY.md).

## Licencia

[MIT](LICENSE)
