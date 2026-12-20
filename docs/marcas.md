# Marcas protegidas y sus dominios

Cada marca de `packages/core/src/data/brands.json` tiene una lista de dominios
desde los que envía correos. El dominio y todos sus subdominios cuentan como
oficiales. Un dominio que falte produce falsos positivos; uno de más abre la
puerta a la suplantación. Por eso cada dominio lleva su fuente.

Si recibes un correo legítimo marcado como sospechoso, el aviso tiene el botón
«Confiar en este dominio» (se guarda solo en tu navegador). Para que el arreglo
llegue a todos, abre un issue con el dominio del remitente y el resultado de
DMARC del correo (Gmail: «Mostrar original»).

Para confirmar un dominio nuevo, una vía rápida es su certificado de marca
(VMC), que es lo que hace que Gmail muestre la insignia azul de verificado:

```sh
pnpm --filter @doppel/eval bimi mercadeo.correobancolombia.com
```

muestra la organización dueña del certificado y los dominios que cubre.

| Marca | Dominio | Fuente | Verificado |
| --- | --- | --- | --- |
| Bancolombia | bancolombia.com, bancolombia.com.co | Sitio oficial; `correosospechoso@bancolombia.com.co` es su buzón de reporte | Sí |
| Bancolombia | grupobancolombia.com | Sitio corporativo | Sí |
| Bancolombia | notificacionesbancolombia.com | [Centro de ayuda de Bancolombia](https://www.bancolombia.com/centro-de-ayuda/preguntas-frecuentes/correos-reales-nueva-imagen): `validaciondeseguridad@notificacionesbancolombia.com`; alertas desde `ayn.notificacionesbancolombia.com` | Sí |
| Bancolombia | notificacionesbancolombia.com.co | [Bancolombia en X](https://x.com/Bancolombia/status/1974794134515802222) confirma `an.notificacionesbancolombia.com.co` | Sí |
| Bancolombia | infobancolombia.com | Correo real «Llegó tu informe Bancolombia 2026» con DMARC `pass` (p=REJECT) desde `tubienestarfinanciero.infobancolombia.com`, 2026-12-18 | Sí |
| Bancolombia | correobancolombia.com, correobancolombia.com.co | Correo real de mercadeo desde `mercadeo.correobancolombia.com` (insignia de verificado en Gmail), 2026-12-20. Su registro BIMI apunta a un certificado VMC de DigiCert emitido a «Bancolombia S.A.» (Medellín, marca registrada) que cubre `mercadeo.correobancolombia.com`, `comunicaciones.correobancolombia.com` y `correobancolombia.com.co`; los reportes DMARC van a `bancolombia.com.co` | Sí |
| DIAN | dian.gov.co | [DIAN: verificación de correos](https://www.dian.gov.co/atencionciudadano/Seguridad-de-la-Informacion/Paginas/Verificacion-de-correos.aspx): solo `@dian.gov.co` | Sí |
| Nequi | nequi.com.co | Sitio oficial | Falta confirmar el dominio de envío |
| Davivienda | davivienda.com | Sitio oficial | Falta confirmar el dominio de envío |
| BBVA | bbva.com, bbva.com.co, bbva.mx, bbva.es, bbva.com.ar, bbva.pe | Sitios oficiales por país | Falta confirmar el dominio de envío |
| Mercado Libre | mercadolibre.com(.co/.mx/.ar), mercadolibre.cl, mercadolivre.com.br, mercadopago.com(.co/.mx/.ar) | Sitios oficiales | Falta confirmar el dominio de envío |
| PayPal | paypal.com, paypal.me | Sitio oficial | Falta confirmar |
| Google | google.com, google.com.co, youtube.com, withgoogle.com | Sitios oficiales | Falta confirmar |
| Microsoft | microsoft.com, microsoftonline.com, office.com, office365.com | Sitios oficiales | Falta confirmar |
| Apple | apple.com | Sitio oficial | Falta confirmar |

La forma más confiable de completar esta tabla es con correos reales: el
dominio del `From` de un correo con DMARC `pass` y política `reject` o
`quarantine` es, en la práctica, un dominio de la marca.
