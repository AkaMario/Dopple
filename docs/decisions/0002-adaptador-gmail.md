# ADR 0002: adaptador de Gmail

Fecha: 2026-12-20 · Estado: aceptada

## Contexto

Gmail no tiene una API para extensiones: lo único estable que hay es su DOM,
que cambia sin aviso.

## Decisión

- Todos los selectores viven en `packages/extension/adapters/gmail/selectors.ts`.
  `read.ts` solo lee el DOM y produce un `EmailEnvelope`; no escribe nada.
- Se analiza cada mensaje expandido (`div.adn`) de la conversación abierta. Un
  `MutationObserver` con espera de 200 ms vuelve a escanear cuando Gmail
  cambia la vista; una huella del sobre evita repetir el análisis.
- Remitente: primer `span.gD[email]` de la cabecera; el atributo `name` es el
  nombre visible. Enlaces: `a[href]` http(s) del cuerpo (`div.a3s`), con el
  `alt` de las imágenes como texto cuando el enlace no tiene texto.
- Reply-To: Gmail solo lo muestra en la tabla de «Mostrar detalles»
  (`table.ajA`), así que se lee si el usuario la abrió. Las etiquetas se
  reconocen en español, inglés, portugués, francés y alemán.
- `Authentication-Results` (DMARC) no está en el DOM de la vista de lectura;
  solo en «Mostrar original». El motor ya lo usa si llega, pero el adaptador
  de Gmail no lo lee en el MVP (pregunta abierta del documento de arquitectura).
- El banner se monta justo antes del cuerpo, en un Shadow DOM cerrado. Expone
  `data-doppel-level` y `data-doppel-score` en el elemento anfitrión para las
  pruebas E2E.

## Pruebas

Los fixtures de `packages/extension/test/fixtures` son sintéticos y reproducen
la estructura pública del DOM de Gmail. Deben contrastarse con una página real
de Gmail guardada (ver el README de esa carpeta) antes de publicar en las
tiendas, y cada vez que el adaptador deje de funcionar.

Las pruebas E2E corren en Chromium con Playwright. Playwright no puede cargar
extensiones en Firefox, así que en Firefox se valida el paquete con
`web-ext lint` y las pruebas del adaptador corren en happy-dom.
