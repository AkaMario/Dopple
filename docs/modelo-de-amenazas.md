# Modelo de amenazas

El adversario es un remitente de phishing que controla su propio dominio y su
infraestructura de envío, pero no los servidores de la marca que suplanta.

| Ataque | Ejemplo | Señal | Prueba |
| --- | --- | --- | --- |
| Homóglifo en el nombre visible | «Bаncolombia» con «а» cirílica | Skeleton de marca con dominio no oficial (60) + scripts mezclados (30) | `threat-model.test.ts`, `corpus/phishing/display-homoglyph` |
| Homóglifo en el dominio (IDN) | `xn--bncolombia-zqi.com` | Punycode → Unicode → skeleton (60) | `corpus/phishing/idn-domain` |
| Scripts mezclados | Latino y cirílico en una palabra | Moderately Restrictive de UTS #39 (30) | `corpus/phishing/mixed-script` |
| Nombre visible engañoso | «Nequi Soporte» desde un Gmail | Marca en el nombre sin dominio oficial (60) | `corpus/phishing/display-name-brand` |
| Reply-To desviado | Remitente falsificado, respuestas a otro dominio | Reply-To distinto (15) + DMARC fail (20) | `corpus/phishing/reply-to` |
| Enlace engañoso | Texto `davivienda.com`, destino otro | Texto vs. destino (25) + marca mostrada (60) | `corpus/phishing/link-deceptive` |
| Caracteres invisibles | Espacio de ancho cero dentro de la marca | Cf entre letras (15) + marca tras normalizar (60) | `corpus/phishing/invisible-chars` |

## Límites conocidos

- Doppel no verifica SPF, DKIM ni DMARC; solo usa el resultado si lo recibe.
- Typosquatting solo con letras latinas (`bancolombla.com`) no se detecta.
- Homóglifos que no están en `confusables.txt` (por ejemplo «ɢ», G versalita).
- Marcas que son palabras comunes (`apple`) solo alertan si llevan homóglifos.
- Una cuenta legítima comprometida de la marca no activa ninguna señal.
