# Fixtures de Gmail

Páginas HTML que reproducen la estructura del DOM de Gmail web para un correo
abierto (clases `adn`, `gE`, `gD[email]`, `a3s`, `ajA`). Son sintéticas: se
escribieron a partir de la estructura pública de Gmail, no copiando un correo
real, y no contienen datos personales.

Cuando Gmail cambie su HTML:

1. Abre un correo de prueba en Gmail, guarda la página («Guardar como… → Solo HTML»).
2. Recorta todo excepto el contenedor del mensaje (`div.adn`) y reemplaza los
   datos personales.
3. Ajusta `adapters/gmail/selectors.ts` hasta que `pnpm test` y `pnpm e2e` pasen.

Los caracteres no ASCII se escriben como entidades (`&#x430;`) para que el
fixture no contenga homóglifos crudos.
