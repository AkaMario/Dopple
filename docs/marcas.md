# Marcas protegidas y sus dominios

Cada marca de `packages/core/src/data/brands.json` tiene una lista de dominios
desde los que envía correos. El dominio y todos sus subdominios cuentan como
oficiales. Un dominio que falte produce falsos positivos; uno de más abre la
puerta a la suplantación. Por eso cada dominio lleva su fuente.

La lista es una recopilación hecha con evidencia pública. No la publican ni la
avalan las marcas, puede estar incompleta y no certifica nada: por eso, cuando
un remitente no está en ella, los avisos dicen que **no pudimos confirmar** que
el dominio sea de la marca y que podría ser legítimo, nunca que es falso.

Si recibes un correo legítimo marcado como sospechoso, el aviso tiene el botón
«Lo reconozco: confiar en este dominio» (se guarda solo en tu navegador). Para que el arreglo
llegue a todos, abre un issue con el dominio del remitente y el resultado de
DMARC del correo (Gmail: «Mostrar original»).

Para confirmar un dominio nuevo, una vía rápida es su certificado de marca
(VMC), que es lo que hace que Gmail muestre la insignia azul de verificado:

```sh
pnpm --filter @doppel/eval bimi mercadeo.correobancolombia.com
```

muestra la organización dueña del certificado y los dominios que cubre.

## Cómo se encuentran y prueban los dominios

`tools/brands/discover.ts` parte de un dominio semilla por marca (su sitio
oficial, en `tools/brands/seeds.json`) y busca dominios de envío: los que
aparecen en sus certificados y nombres típicos (`notificaciones<marca>.com`,
`correo<marca>.com.co`…) que existan en DNS. Un dominio queda **probado** si
cumple al menos una de estas, todas emitidas o verificadas por un tercero:

- **VMC**: certificado de marca verificada del registro BIMI (el que hace que
  Gmail muestre el chulo azul), emitido a la misma organización.
- **TLS de la organización**: certificado OV/EV del sitio con la misma
  organización. Los de hosting y CDN (Microsoft, Cloudflare, Akamai…) no cuentan.
- **Mismo Microsoft 365**: el dominio está en el mismo inquilino de
  Microsoft 365 que la semilla. Para agregarlo, la empresa tuvo que probar con
  DNS que el dominio es suyo.

Lo que no se puede probar así queda solo con la semilla. El informe completo,
con la evidencia de cada dominio, está en
[`tools/brands/report/discover.md`](../tools/brands/report/discover.md).

```sh
pnpm --filter @doppel/brands discover            # todas las marcas (~5 min)
pnpm --filter @doppel/brands discover nequi epm  # solo esas
```

Las marcas que son palabras comunes («Claro», «Éxito», «Porvenir»,
«Protección», «Compensar», «Coordinadora», «Apple») solo alertan cuando se
escriben con homóglifos, para no marcar cualquier correo que diga «claro».
Las siglas (DIAN, EPM, ETB, RUNT, WOM, PSE) solo cuentan en mayúsculas.

## Marcas y dominios (72 marcas, 226 dominios, revisado 2026-12-20)

| Marca | Organización (certificado / Microsoft 365) | Dominios y evidencia |
| --- | --- | --- |
| Bancolombia | BANCOLOMBIA S.A. / Grupo Bancolombia | `bancolombia.com` (mismo Microsoft 365, TLS de la organización, en certificado de la organización), `bancolombia.com.co` (mismo Microsoft 365), `grupobancolombia.com` (tabla manual), `notificacionesbancolombia.com` (mismo Microsoft 365), `notificacionesbancolombia.com.co` (tabla manual), `infobancolombia.com` (mismo Microsoft 365), `correobancolombia.com` (VMC, en certificado de la organización), `correobancolombia.com.co` (VMC, en certificado de la organización), `bancolombia.co` (mismo Microsoft 365) |
| Nequi | — / — | `nequi.com.co` (sitio oficial, semilla) |
| Davivienda | BANCO DAVIVIENDA S.A. / BANCO DAVIVIENDA | `davivienda.com` (mismo Microsoft 365, VMC, TLS de la organización, en certificado de la organización), `davivienda.com.hn` (mismo Microsoft 365, VMC, TLS de la organización, en certificado de la organización), `davivienda.com.pa` (VMC, en certificado de la organización), `davivienda.com.sv` (VMC, en certificado de la organización), `davivienda.cr` (mismo Microsoft 365, VMC, TLS de la organización, en certificado de la organización), `daviviendaintl.com` (mismo Microsoft 365, VMC, TLS de la organización, en certificado de la organización), `corredores.com` (mismo Microsoft 365, VMC, en certificado de la organización) |
| DaviPlata | — / — | `daviplata.com` (sitio oficial, semilla) |
| Banco de Bogotá | BANCO DE BOGOTA S.A. / BANCO DE BOGOTA | `bancodebogota.com` (mismo Microsoft 365, TLS de la organización, en certificado de la organización), `bancodebogota.com.co` (mismo Microsoft 365, TLS de la organización, en certificado de la organización), `bancodebogota.co` (mismo Microsoft 365) |
| BBVA | BANCO BILBAO VIZCAYA ARGENTARIA SOCIEDAD ANONIMA / bbva.com.co | `bbva.com` (mismo Microsoft 365, TLS de la organización, en certificado de la organización), `bbva.com.co` (mismo Microsoft 365, TLS de la organización, en certificado de la organización), `bbva.mx` (tabla manual), `bbva.es` (tabla manual), `bbva.com.ar` (tabla manual), `bbva.pe` (tabla manual), `bbvaapimarket.com` (TLS de la organización, en certificado de la organización), `blueshellcloud.com` (en certificado de la organización), `grupobbva.com` (en certificado de la organización), `openweb.bbva` (en certificado de la organización) |
| Banco de Occidente | Banco de Occidente / Banco de Occidente | `bancodeoccidente.com.co` (mismo Microsoft 365, TLS de la organización, en certificado de la organización) |
| Banco Popular | BANCO POPULAR SA / Banco Popular | `bancopopular.com.co` (mismo Microsoft 365, TLS de la organización, en certificado de la organización), `bancopopular.co` (TLS de la organización) |
| Banco AV Villas | BANCO COMERCIAL AV VILLAS S A / — | `avvillas.com.co` (TLS de la organización, en certificado de la organización), `bancoavvillas.com.co` (TLS de la organización, en certificado de la organización) |
| Scotiabank Colpatria | The Bank of Nova Scotia / The Bank of Nova Scotia | `scotiabankcolpatria.com` (mismo Microsoft 365, TLS de la organización, en certificado de la organización), `scotiabank.com` (mismo Microsoft 365, VMC, TLS de la organización, en certificado de la organización), `creditofacilcodensa.com` (TLS de la organización, en certificado de la organización) |
| Itaú | ITAÚ COLOMBIA S A / Itau Colombia S.A. | `itau.co` (mismo Microsoft 365, TLS de la organización, en certificado de la organización), `itau.com` (TLS de la organización) |
| Banco Caja Social | Banco Caja Social S.A. / fundaciongruposocial.co | `bancocajasocial.com` (mismo Microsoft 365, TLS de la organización, en certificado de la organización), `bancocajasocial.com.co` (mismo Microsoft 365), `bancocajasocial.co` (mismo Microsoft 365) |
| Banco Agrario | — / Banco Agrario de Colombia S.A. | `bancoagrario.gov.co` (mismo Microsoft 365) |
| Falabella | — / Falabella | `falabella.com.co` (mismo Microsoft 365), `falabella.com` (mismo Microsoft 365), `bancofalabella.com.co` (tabla manual) |
| Nu Colombia | NU PAGAMENTOS S.A. - INSTITUICAO DE PAGAMENTO / — | `nu.com.co` (VMC, en certificado de la organización), `nubank.com.br` (VMC, en certificado de la organización), `nu.com.br` (VMC, en certificado de la organización), `nu.com.mx` (VMC, en certificado de la organización), `nu.co` (VMC, en certificado de la organización), `nu.com` (VMC) |
| Lulo Bank | — / Lulo Bank | `lulobank.com` (mismo Microsoft 365) |
| Banco GNB Sudameris | — / GNB Sudameris S.A. | `gnbsudameris.com.co` (mismo Microsoft 365) |
| Banco Pichincha | BANCO PICHINCHA S.A. / Banco Pichincha Colombia | `bancopichincha.com.co` (mismo Microsoft 365, TLS de la organización, en certificado de la organización) |
| MOVii | — / MOVIIRED | `movii.com.co` (mismo Microsoft 365) |
| PSE · solo en mayúsculas | — / ACH Colombia S. A. | `achcolombia.com.co` (mismo Microsoft 365), `pse.com.co` (sitio oficial, semilla) |
| Credibanco | CREDIBANCO S A / Credibanco S.A. | `credibanco.com` (mismo Microsoft 365, TLS de la organización, en certificado de la organización) |
| Redeban | — / Redeban Multicolor | `redeban.com` (mismo Microsoft 365) |
| Efecty | Efectivo Ltda / Efectivo Ltda | `efecty.com.co` (mismo Microsoft 365, TLS de la organización, en certificado de la organización), `payty.com` (mismo Microsoft 365, TLS de la organización, en certificado de la organización), `efectyvirtual.com` (mismo Microsoft 365, TLS de la organización, en certificado de la organización) |
| Wompi | — / Wompi | `wompi.co` (mismo Microsoft 365), `wompi.com` (mismo Microsoft 365) |
| DIAN · solo en mayúsculas | U A E DIRECCION DE IMPUESTOS Y ADUANAS NACIONALES / Direccion de Impuestos y Aduanas Nacionales de Colombia | `dian.gov.co` (mismo Microsoft 365, TLS de la organización, en certificado de la organización) |
| Registraduría Nacional | Registraduría Nacional del Estado Civil / REGISTRADURÍA NACIONAL DEL ESTADO CIVIL | `registraduria.gov.co` (mismo Microsoft 365, TLS de la organización, en certificado de la organización) |
| Policía Nacional | POLICIA NACIONAL DIRECCION LOGISTICA Y FINANCIERA / POLICÍA NACIONAL DE COLOMBIA | `policia.gov.co` (mismo Microsoft 365, TLS de la organización, en certificado de la organización) |
| Fiscalía General de la Nación | Fiscalia General de la Nacion / Fiscalia General de la Nacion | `fiscalia.gov.co` (mismo Microsoft 365, TLS de la organización, en certificado de la organización) |
| Rama Judicial | — / Consejo Superior de la Judicatura | `ramajudicial.gov.co` (mismo Microsoft 365), `cendoj.ramajudicial.gov.co` (mismo Microsoft 365) |
| SIMIT | — / FEDERACION COLOMBIANA DE MUNICIPIOS | `fcm.org.co` (mismo Microsoft 365) |
| RUNT · solo en mayúsculas | CONCESION RUNT 2 0 SAS / Concesión RUNT S.A | `runt.gov.co` (mismo Microsoft 365, TLS de la organización, en certificado de la organización), `runt.com.co` (mismo Microsoft 365, TLS de la organización, en certificado de la organización) |
| Colpensiones | ADMINISTRADORA COLOMBIANA DE PENSIONES COLPENSIONES / COLPENSIONES | `colpensiones.gov.co` (mismo Microsoft 365, TLS de la organización, en certificado de la organización) |
| Migración Colombia | UNIDAD ADMINISTRATIVA ESPECIAL MIGRACION COLOMBIA / migracioncolombia365 | `migracioncolombia.gov.co` (mismo Microsoft 365, TLS de la organización, en certificado de la organización) |
| ICETEX | Instituto Colombiano Crédito Educat y Estudios Técn exter ICETEX / ICETEX | `icetex.gov.co` (mismo Microsoft 365, TLS de la organización, en certificado de la organización) |
| Superintendencia Financiera | Microsoft Corporation / Superfinanciera | `superfinanciera.gov.co` (mismo Microsoft 365, TLS de la organización) |
| Porvenir · solo con homóglifos | Sociedad Administradora Fondos Pensiones y Cesantias Porvenir SA / Central | `porvenir.com.co` (mismo Microsoft 365, TLS de la organización, en certificado de la organización), `porvenir.com` (TLS de la organización, en certificado de la organización) |
| Protección · solo con homóglifos | FONDO DE PENSIONES PROTECCION / Proteccion S.A | `proteccion.com` (mismo Microsoft 365, TLS de la organización, en certificado de la organización), `proteccion.com.co` (mismo Microsoft 365, TLS de la organización, en certificado de la organización) |
| Colfondos | COLFONDOS S A PENSIONES Y CESANTIAS ACCAI / Colfondos S.A. | `colfondos.com.co` (mismo Microsoft 365, TLS de la organización, en certificado de la organización), `colfondos.info` (TLS de la organización, en certificado de la organización), `colfondos.co` (mismo Microsoft 365) |
| SURA | SEGUROS GENERALES SURAMERICANA S.A / Seguros Suramericana, S.A. | `sura.com` (mismo Microsoft 365, TLS de la organización, en certificado de la organización), `segurossura.com.co` (mismo Microsoft 365, TLS de la organización, en certificado de la organización), `epssura.com` (TLS de la organización, en certificado de la organización), `sura.com.co` (mismo Microsoft 365), `sura.co` (TLS de la organización), `segurossura.com` (mismo Microsoft 365, TLS de la organización), `epssura.com.co` (mismo Microsoft 365) |
| Sanitas | COMPAÑIA DE MEDICINA PREPAGADA COLSANITAS S.A. / Keralty | `colsanitas.com` (mismo Microsoft 365, TLS de la organización, en certificado de la organización), `epssanitas.com` (mismo Microsoft 365) |
| Nueva EPS | — / NUEVA EPS | `nuevaeps.com.co` (mismo Microsoft 365) |
| Compensar · solo con homóglifos | Compensar Ltda / Compensar | `compensar.com` (mismo Microsoft 365, TLS de la organización, en certificado de la organización) |
| Colsubsidio | CAJA COLOMBIANA DE SUBSIDIO FAMILIAR COLSUBSIDIO / colsubsidio.com | `colsubsidio.com` (mismo Microsoft 365, TLS de la organización, en certificado de la organización), `colsubsidio.com.co` (mismo Microsoft 365) |
| Cafam | CAJA DE COMPENSACION FAMILIAR CAFAM / Caja de Compensacion Familiar CAFAM | `cafam.com.co` (mismo Microsoft 365, TLS de la organización, en certificado de la organización) |
| Comfama | — / Caja de Compensacion Familiar de Antioquia COMFAMA | `comfama.com` (mismo Microsoft 365), `comfama.com.co` (mismo Microsoft 365) |
| Seguros Bolívar | COMPANIA DE SEGUROS BOLIVAR S.A. / Seguros Bolivar | `segurosbolivar.com` (mismo Microsoft 365, TLS de la organización, en certificado de la organización), `segurosbolivar.com.co` (TLS de la organización, en certificado de la organización), `segurosbolivar.co` (en certificado de la organización) |
| Claro · solo con homóglifos | America Movil\, S.A.B. DE C.V. / Comunicacion Celular S.A.- Comcel S.A. | `claro.com.co` (mismo Microsoft 365, TLS de la organización, en certificado de la organización), `claro.co` (mismo Microsoft 365) |
| Movistar | COLOMBIA TELECOMUNICACIONES S.A E.S.P BIC / — | `movistar.co` (VMC, en certificado de la organización), `telefonica.co` (sitio oficial, semilla), `movistar.com.co` (TLS de la organización) |
| Tigo | Millicom International Services LLC / MIC | `tigo.com.co` (mismo Microsoft 365, TLS de la organización, en certificado de la organización), `tigo.com` (mismo Microsoft 365) |
| WOM · solo en mayúsculas | — / WOM Colombia | `wom.co` (sitio oficial, semilla) |
| ETB · solo en mayúsculas | — / Empresa de Telecomunicaciones de Bogota S.A. E.S.P. | `etb.com.co` (mismo Microsoft 365), `etb.com` (sitio oficial, semilla) |
| EPM · solo en mayúsculas | EMPRESAS PÚBLICAS DE MEDELLÍN / Grupo EPM | `epm.com.co` (mismo Microsoft 365, TLS de la organización, en certificado de la organización), `grupo-epm.com` (mismo Microsoft 365, TLS de la organización, en certificado de la organización), `hidroituango.co` (TLS de la organización, en certificado de la organización), `correoepm.com.co` (mismo Microsoft 365), `epm.co` (mismo Microsoft 365) |
| Enel | — / — | `enel.com.co` (sitio oficial, semilla) |
| Vanti | — / Grupo Vanti | `grupovanti.com` (mismo Microsoft 365) |
| Éxito · solo con homóglifos | — / Grupo-exito.com | `exito.com` (mismo Microsoft 365), `grupoexito.com.co` (sitio oficial, semilla) |
| Alkosto | Colombiana de Comercio S.A. / Colombiana de Comercio S.A. | `alkosto.com` (mismo Microsoft 365, TLS de la organización, en certificado de la organización), `alkosto.com.co` (mismo Microsoft 365), `alkosto.co` (mismo Microsoft 365) |
| Homecenter | — / — | `homecenter.com.co` (sitio oficial, semilla) |
| Rappi | — / Rappi Inc | `rappi.com` (mismo Microsoft 365), `rappi.com.co` (sitio oficial, semilla) |
| Mercado Libre | Mercadolibre S.R.L / Mercado Libre S.R.L. | `mercadolibre.com` (mismo Microsoft 365, VMC, en certificado de la organización), `mercadolibre.com.co` (mismo Microsoft 365, VMC, en certificado de la organización), `mercadolibre.com.mx` (mismo Microsoft 365, VMC, en certificado de la organización), `mercadolibre.com.ar` (VMC, en certificado de la organización), `mercadolibre.cl` (mismo Microsoft 365, VMC, en certificado de la organización), `mercadolivre.com.br` (VMC, en certificado de la organización), `mercadopago.com` (mismo Microsoft 365, VMC), `mercadopago.com.co` (VMC), `mercadopago.com.mx` (tabla manual), `mercadopago.com.ar` (tabla manual), `mercadolibre.com.uy` (VMC, en certificado de la organización), `mercadolibre.com.ni` (VMC, en certificado de la organización), `mercadolibre.com.sv` (VMC, en certificado de la organización), `mercadolibre.com.py` (VMC, en certificado de la organización), `mercadolibre.com.bo` (VMC, en certificado de la organización), `mercadolibre.co.cr` (VMC, en certificado de la organización), `mercadolibre.com.pa` (VMC, en certificado de la organización), `mercadolibre.com.do` (VMC, en certificado de la organización), `mercadolibre.com.ve` (mismo Microsoft 365, VMC, en certificado de la organización), `mercadolibre.com.pe` (VMC, en certificado de la organización), `mercadolibre.com.hn` (VMC, en certificado de la organización), `mercadolibre.com.gt` (VMC, en certificado de la organización), `mercadolivre.com` (mismo Microsoft 365, VMC, en certificado de la organización) |
| Avianca | AEROVIAS DEL CONTINENTE AMERICANO S.A. AVIANCA / Aerovias del Continente Americano S.A. AVIANCA | `avianca.com` (mismo Microsoft 365, VMC, TLS de la organización, en certificado de la organización), `avianca.com.co` (TLS de la organización) |
| Servientrega | Servientrega S.A / Servientrega S.A. | `servientrega.com` (mismo Microsoft 365, TLS de la organización, en certificado de la organización), `comprayamismo.com` (TLS de la organización, en certificado de la organización), `servientrega.com.co` (mismo Microsoft 365, TLS de la organización) |
| Inter Rapidísimo | — / Interrapidisimo SA | `interrapidisimo.com` (mismo Microsoft 365) |
| Coordinadora · solo con homóglifos | — / Coordinadora Mercantil | `coordinadora.com` (mismo Microsoft 365) |
| 4-72 | — / Servicios Postales Nacionales S.A.S | `4-72.com.co` (mismo Microsoft 365) |
| DHL | Deutsche Post IT Services GmbH / DPDHL | `dhl.com` (mismo Microsoft 365, VMC, en certificado de la organización), `dhlecommerce.be` (VMC, en certificado de la organización), `dhl.de` (mismo Microsoft 365, VMC, en certificado de la organización), `dhl.pl` (VMC, en certificado de la organización), `dhlfreight-news.com` (VMC, en certificado de la organización), `dhlparcel.co.uk` (mismo Microsoft 365, VMC, en certificado de la organización), `dhlparcel.lu` (VMC, en certificado de la organización), `dhlparcel.nl` (VMC, en certificado de la organización), `dhlparcel.be` (VMC, en certificado de la organización), `forwarding.dhl` (VMC, en certificado de la organización), `dhlecommerce.nl` (VMC, en certificado de la organización) |
| PayPal | — / — | `paypal.com` (tabla manual), `paypal.me` (tabla manual) |
| Google | — / — | `google.com` (tabla manual), `google.com.co` (tabla manual), `youtube.com` (tabla manual), `withgoogle.com` (tabla manual) |
| Microsoft | — / — | `microsoft.com` (tabla manual), `microsoftonline.com` (tabla manual), `office.com` (tabla manual), `office365.com` (tabla manual) |
| Apple · solo con homóglifos | — / — | `apple.com` (tabla manual) |
| Netflix | Netflix / Netflix | `netflix.com` (mismo Microsoft 365, TLS de la organización, en certificado de la organización), `netflix.ca` (mismo Microsoft 365, en certificado de la organización) |
| Amazon | Amazon Web Services\, Inc. / amazon.com | `amazon.com` (mismo Microsoft 365, VMC, en certificado de la organización), `amazon.eg` (mismo Microsoft 365, VMC, en certificado de la organización), `amazon.in` (mismo Microsoft 365, VMC, en certificado de la organización), `amazon.co.jp` (mismo Microsoft 365, VMC, en certificado de la organización), `amazon.ca` (mismo Microsoft 365, VMC, en certificado de la organización), `amazon.cn` (VMC, en certificado de la organización), `amazon.com.br` (mismo Microsoft 365, VMC, en certificado de la organización), `amazon.com.au` (mismo Microsoft 365, VMC, en certificado de la organización), `amazon.nl` (mismo Microsoft 365, VMC, en certificado de la organización), `amazon.ae` (mismo Microsoft 365, VMC, en certificado de la organización), `amazon.sa` (mismo Microsoft 365, VMC, en certificado de la organización), `amazon.sg` (mismo Microsoft 365, VMC, en certificado de la organización), `amazon.pl` (mismo Microsoft 365, VMC, en certificado de la organización), `amazon.se` (mismo Microsoft 365, VMC, en certificado de la organización), `amazon.co.uk` (mismo Microsoft 365, VMC, en certificado de la organización), `amazon.de` (mismo Microsoft 365, VMC, en certificado de la organización), `amazon.cl` (mismo Microsoft 365, VMC, en certificado de la organización), `amazon.com.co` (mismo Microsoft 365, VMC, en certificado de la organización), `amazon.fr` (mismo Microsoft 365, VMC, en certificado de la organización), `amazon.ie` (mismo Microsoft 365, VMC, en certificado de la organización), `amazon.lu` (mismo Microsoft 365, VMC, en certificado de la organización), `amazon.it` (mismo Microsoft 365, VMC, en certificado de la organización), `amazon.es` (mismo Microsoft 365, VMC, en certificado de la organización) |
| Meta | Meta Platforms\, Inc. / Meta | `facebook.com` (VMC, TLS de la organización, en certificado de la organización), `facebookmail.com` (TLS de la organización, en certificado de la organización), `instagram.com` (mismo Microsoft 365, TLS de la organización, en certificado de la organización), `whatsapp.com` (mismo Microsoft 365, VMC, TLS de la organización, en certificado de la organización), `meta.com` (mismo Microsoft 365, VMC, TLS de la organización, en certificado de la organización), `facebook.net` (en certificado de la organización), `fbcdn.net` (TLS de la organización, en certificado de la organización), `fbsbx.com` (TLS de la organización, en certificado de la organización), `messenger.com` (mismo Microsoft 365, TLS de la organización, en certificado de la organización), `cdninstagram.com` (en certificado de la organización), `igsonar.com` (en certificado de la organización), `whatsapp.net` (TLS de la organización, en certificado de la organización), `wa.me` (TLS de la organización, en certificado de la organización), `facebooknews.com` (TLS de la organización), `facebook.com.co` (TLS de la organización), `facebook.co` (TLS de la organización), `instagram.co` (TLS de la organización) |

## Fuentes manuales

Dominios confirmados a mano (correos reales o páginas oficiales), además de lo anterior.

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
| Mercado Libre | mercadopago.com.mx, mercadopago.com.ar | Sitios oficiales de Mercado Pago por país (lista anterior a tools/brands) | Sí |

La forma más confiable de completar esta tabla es con correos reales: el
dominio del `From` de un correo con DMARC `pass` y política `reject` o
`quarantine` es, en la práctica, un dominio de la marca.
