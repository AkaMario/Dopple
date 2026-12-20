# ADR 0001: motor puro y contrato EmailEnvelope / Verdict

Fecha: 2026-12-20 · Estado: aceptada

## Contexto

Doppel tiene que sobrevivir a los cambios del DOM de Gmail y, más adelante,
soportar otros proveedores. La lógica de detección no debe depender de ninguno.

## Decisión

- `packages/core` es una función pura `analyze(EmailEnvelope) → Verdict`, sin
  acceso al DOM ni a la red. Los tipos están en `packages/core/src/types.ts` y
  llevan `version: 1`; un cambio incompatible sube la versión.
- Las tablas de Unicode (`confusables.txt`, `Scripts.txt`) se fijan a la
  versión 17.0.0, se compilan con `pnpm --filter @doppel/core gen:unicode` y el
  resultado generado se versiona en git, para que el build no use la red. El
  archivo generado escapa todo lo que no es ASCII (nada de homóglifos ni
  controles bidi crudos en el código).
- La comparación con marcas usa una «clave» derivada del skeleton de UTS #39:
  skeleton, minúsculas y skeleton otra vez, sin marcas combinantes, repetido
  hasta un punto fijo. Así «PаyPaI», «g00gle» y «раураl» dan «paypal»/«google».
- Mezcla de scripts: perfil «Moderately Restrictive» de UTS #39 sobre la
  propiedad Script (no Script_Extensions todavía).

## Simplificaciones conocidas del MVP

- El dominio registrable se aproxima con una lista corta de sufijos de segundo
  nivel (`com.co`, `gov.co`, …) en lugar de la Public Suffix List.
- Una marca se detecta como palabra completa o secuencia de palabras, no como
  subcadena: `bancolombia-seguro.xyz` se detecta, `bancolombiaseguro.xyz` no.
- Marcas que son palabras comunes (`apple`) solo alertan si están escritas con
  homóglifos; siglas que también son nombres (`DIAN`) solo en mayúsculas.
- Typosquatting solo con letras latinas (`bancolombla.com`) queda fuera.
