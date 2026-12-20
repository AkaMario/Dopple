# ADR 0004: indicador en el ícono y más proveedores de correo

Fecha: 2026-12-20 · Estado: aceptada

## Contexto

Al probar en Gmail real, un correo sin señales no muestra nada, así que no se
distingue «Doppel revisó y está bien» de «Doppel no está corriendo». Además,
un content script declarado en el manifest no se inyecta en las pestañas que
ya estaban abiertas al instalar la extensión: había que recargar Gmail.

## Decisión

- El content script informa al service worker el veredicto más grave de los
  correos abiertos en la pestaña. El service worker cambia el ícono de esa
  pestaña: el logo es una esfera con su «doble» detrás, y la esfera se pinta
  verde si no hay señales, ámbar en «Revisa con cuidado», roja en «Posible
  suplantación» y azul (el color de la marca) si no hay un correo abierto. Los
  PNG salen de `packages/extension/scripts/icon-svg.mjs` con `pnpm gen:icons`. El estado se guarda en `storage.session` (en memoria, se borra al
  cerrar el navegador) para que el popup muestre el detalle.
- Al instalar o actualizar, el service worker inyecta el content script en
  las pestañas de correo ya abiertas. Eso exige `scripting` y
  `host_permissions` para los hosts de correo (no `<all_urls>`).
- Un content script para todos los proveedores elige el adaptador por host:
  Gmail, Outlook (outlook.live.com, outlook.office.com, outlook.office365.com,
  outlook.cloud.microsoft) y Yahoo Mail.
- Outlook ofusca sus clases CSS: el adaptador usa el `aria-label` del cuerpo
  (en varios idiomas) y una búsqueda heurística del remitente (el primer
  elemento antes del cuerpo con una dirección en un atributo o en su texto).
  Los enlaces de Microsoft Defender Safe Links se desenvuelven para analizar
  el destino real. Yahoo usa sus atributos `data-test-id`.

## Riesgos

Los fixtures de Outlook y Yahoo son sintéticos y no se han contrastado con las
páginas reales. Si el popup dice «Doppel no pudo leer el correo abierto», el
adaptador de ese proveedor necesita ajustes con una página real guardada.
