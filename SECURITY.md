# Política de seguridad

## Cómo reportar una vulnerabilidad

Si encuentras una vulnerabilidad **en la propia extensión Doppel** (por
ejemplo, que un correo pueda inyectar HTML o scripts en el banner, que la
extensión filtre datos, o que pida más permisos de los necesarios), repórtala
de forma privada desde la pestaña **Security → Report a vulnerability** del
repositorio en GitHub. No abras un issue público.

Responderé en un plazo de 7 días y coordinaré contigo la publicación del
arreglo.

## Qué no es una vulnerabilidad de Doppel

- Un correo de phishing que Doppel no detecta: es un falso negativo. Ábrelo
  como issue normal (sin datos personales) para agregarlo al corpus.
- Un correo legítimo marcado como sospechoso: es un falso positivo; también
  va como issue normal.

## Garantías de diseño

- Sin peticiones de red: todo el análisis ocurre en el navegador.
- Permisos mínimos: `activeTab`, `storage` y `scripting`; el content script
  y los permisos de host se limitan a Gmail, Outlook y Yahoo Mail.
- El banner se pinta en un Shadow DOM cerrado y solo con `textContent`.
- Sin código remoto: CSP estricta y la lista de marcas viaja en el paquete.
- `storage.local` guarda solo preferencias y marcas agregadas por el usuario.
- Releases construidos en GitHub Actions con atestación de procedencia.
