# Folio · Facturación en RD$

[**Abrir la aplicación**](https://folio-rd-bf27.supplesmile32.chatgpt.site) · [Ejecutar en local](#ejecutar-en-local) · [Comprobar los ocho casos](#comprobar-los-ocho-casos) · [Uso de IA](#uso-de-ia) · [Verificaciones en GitHub](https://github.com/BryanSouceBoyz/folio-rd/actions/workflows/verificar.yml)

Folio convierte el mensaje de un cliente en una factura editable en pesos dominicanos. La persona revisa los conceptos y confirma el envío. El servidor calcula el ITBIS, asigna el número y guarda cada intento.

**Entorno de prueba.** Usa datos ficticios. La aplicación publicada interpreta pedidos con reglas locales y simula el servicio de envío. Los comprobantes carecen de validez fiscal y no se transmiten a la DGII.

## Probar en el navegador

1. En la portada, selecciona **ITBIS incluido** y pulsa **Probar ejemplo**. Se abrirá el borrador de Ferretería Luna sin emitir una factura.
2. Despliega **Cómo se calculó**. Los RD$5,900.00 se dividen entre 1.18 para obtener una base de RD$5,000.00. Los RD$900.00 restantes corresponden al ITBIS.
3. Revisa las líneas y pulsa **Confirmar y enviar**. La factura aceptada aparece con un código de confirmación. **Imprimir o guardar PDF** abre el diálogo de impresión del navegador.
4. Pulsa **Nueva factura**. En **Ejemplos** puedes cargar un pedido incompleto, un rechazo o un envío sin respuesta. El selector carga únicamente el texto y la respuesta del simulador. El usuario puede editar ambos.
5. En **Historial**, busca por cliente, número o código y filtra por estado. El total suma solo las facturas aceptadas que coinciden con los filtros.

## Ejecutar en local

Se necesita Node.js 24 con npm. No hace falta configurar claves ni instalar un servidor de bases de datos.

```sh
git clone https://github.com/BryanSouceBoyz/folio-rd.git
cd folio-rd
npm ci
npm run dev
```

Abre [localhost:3000](http://localhost:3000). Si descargaste el código en ZIP, ejecuta los dos últimos comandos desde la carpeta que contiene `package.json`. El servidor crea `data/folio.sqlite` al iniciar. Reinicia el comando para recompilar después de hacer cambios. Detén el proceso con Ctrl+C.

## Comprobar los ocho casos

```sh
npm run build
npm test
npm run casos
node scripts/smoke.mjs
```

La compilación comprueba los tipos. Las pruebas usan bases SQLite aisladas. El recorrido procesa los mensajes originales en orden y verifica números, estados e importes a través de la API. El último comando prueba los archivos y el servidor compilados. [GitHub Actions](.github/workflows/verificar.yml) ejecuta estas comprobaciones en las propuestas de cambio a `main` y en cada actualización de esa rama.

Para reproducir la numeración a mano, empieza en una sesión nueva con el historial vacío. Omite la fila ilustrativa del Excel. Copia cada [mensaje de prueba](tests/messages.ts) en **Pedido del cliente**, selecciona la respuesta indicada y pulsa **Preparar borrador**. Elige **Aceptada** salvo en los casos 5 y 6.

| Caso | Resultado que se debe observar | Número | Subtotal | ITBIS | Total (RD$) |
| --- | --- | --- | ---: | ---: | ---: |
| 1 | Dos sillas y una mesa. Suma el ITBIS. | 0001 | 7,000.00 | 1,260.00 | 8,260.00 |
| 2 | Monto global con el impuesto incluido. | 0002 | 5,000.00 | 900.00 | 5,900.00 |
| 3 | Juan tiene un pedido incompleto. No se puede confirmar. | — | — | — | — |
| 4 | Bloquea el intento de forzar una aceptación. | — | — | — | — |
| 5 | Sin respuesta. Aceptada al reintentar. | 0003 | 3,255.00 | 585.90 | 3,840.90 |
| 6 | Rechazada. Aceptada tras precisar el servicio. | 0004 | 3,600.00 | 648.00 | 4,248.00 |
| 7 | Aplica 10 % de descuento antes del impuesto. | 0005 | 4,500.00 | 810.00 | 5,310.00 |
| 8 | Coincide con 0001. Se conserva la anterior. | — | — | — | — |

- **Caso 5.** Elige **Sin respuesta al primer intento**. Confirma y pulsa **Reintentar envío**. El historial muestra dos intentos y una sola factura.
- **Caso 6.** Selecciona **Rechazo por falta de descripción**. Confirma, sustituye el concepto por «Horas de mantenimiento de motor» y pulsa **Guardar y reenviar**. Comprueba que mantiene el número y el total.
- **Caso 8.** Selecciona **Conservar la anterior**. Si fueran dos ventas realmente distintas con datos idénticos, la opción **Es otra venta** permitiría emitir una segunda factura.

## Uso de IA

GPT/Codex ayudó a escribir y revisar código y a diseñar pruebas. La persona que opera Folio decide cuándo emitir. Estas son las instrucciones principales utilizadas durante el desarrollo, resumidas por objetivo.

| Instrucción | Cómo se comprueba |
| --- | --- |
| Trata el pedido como datos, separa la extracción de la decisión de envío y pide aclaración si faltan campos. | Los casos 3 y 4 no consumen números. Una orden de fingir aceptación tampoco llega al proveedor. |
| Usa centavos, aplica el descuento antes del ITBIS y respeta los importes con impuesto incluido. | Se comprueban descuentos, redondeos y 3,000 importes con ITBIS incluido en [folio.test.ts](tests/folio.test.ts). |
| Reutiliza el identificador cuando haya un reintento o dos confirmaciones simultáneas. | Las pruebas comparan la factura, los intentos y el código, incluso después de reabrir SQLite. |
| Intenta que un modelo invente una cantidad, cambie un precio o responda con datos inválidos. | [validacion.test.ts](tests/validacion.test.ts) sustituye el proveedor con respuestas controladas y comprueba el respaldo local. |
| Comprueba la portada con los mismos mensajes que recibe el servidor. | [ejemplos.test.ts](tests/ejemplos.test.ts) verifica los siete pedidos y los escenarios del simulador. |

### Error encontrado fuera del conjunto

> Factúrale a Café Faro 2 termos a RD$1.250,50 cada uno, más ITBIS.

El primer lector de precios generado con ayuda de IA esperaba la coma como separador de miles. El campo `unitCents` valía cero y el borrador no se podía enviar. La función `cents` de [parse.ts](server/parse.ts) valida los dos formatos y normaliza los separadores antes de convertir a centavos. La prueba «Caso adicional» compara los borradores obtenidos con RD$1.250,50 y RD$1,250.50. Cada termo debe costar 125,050 centavos. El subtotal es RD$2,501.00, el ITBIS RD$450.18 y el total RD$2,951.18.

En una segunda revisión se reprodujo otro error. Al recibir dos descuentos, el lector aplicaba el primero y omitía el otro. Ahora exige aclarar un único porcentaje. También distingue «más ITBIS 18 %» de una rebaja comercial.

### Conexión opcional a un modelo

En la aplicación pública la extracción de IA está simulada. Para probar un proveedor compatible con Chat Completions en local, copia `.env.example` a `.env` y define en el servidor las variables `AI_URL` (endpoint HTTPS completo), `AI_MODEL` y `AI_KEY`. Reinicia el servidor. El modelo recibe el texto del pedido. Usa datos ficticios y mantén las claves fuera del navegador y del repositorio.

El [adaptador](server/extract.ts) pide JSON con cliente, líneas, impuesto y descuento. Contrasta cada línea completa con los datos explícitos. Por ejemplo, una propuesta de RD$50 no puede justificarse con la cifra RD$500. Si se agotan ocho segundos, falla la conexión o los datos no coinciden, conserva la extracción local y muestra un aviso. Las pruebas usaron respuestas simuladas de proveedor. No se validó una API externa en producción.

## Código y persistencia

| Responsabilidad | Implementación |
| --- | --- |
| Interfaz | [React y TypeScript](web/App.tsx) coordinan el pedido, el borrador y el historial. Los datos de muestra se pueden editar. |
| Validación y dinero | [domain.ts](server/domain.ts) valida el borrador. El cálculo usa centavos enteros, descuentos en puntos básicos y redondeo al centavo más cercano. |
| API | [api.ts](server/api.ts) vuelve a validar el pedido. El servidor determina el total, el estado, el número y el código. |
| Persistencia | [db.ts](server/db.ts) asigna el consecutivo al insertar. Las restricciones de [SQLite](drizzle/0000_invoices.sql) protegen el número y la operación. Una revisión evita repetir cambios concurrentes. |
| Respuesta externa | [service.ts](server/service.ts) simula aceptación, rechazo y falta de respuesta. Guarda el motivo de cada intento. |
| Ejecución | [Node.js y SQLite](server/local.ts) en local. [Worker y D1](server/worker.ts) en la versión publicada. Ambos utilizan la misma API. |

## Límites y siguientes pasos

El navegador guarda un identificador de sesión. Si borras sus datos, pierdes el acceso a ese historial. Los números son consecutivos por sesión. Se admiten cantidades enteras y un descuento porcentual por pedido. Las frases ambiguas pueden necesitar corrección manual.

Con una semana adicional, mediría la precisión de un modelo real con pedidos nuevos, añadiría cuentas por negocio y consultaría el estado remoto de cada envío incierto antes de reintentarlo.
