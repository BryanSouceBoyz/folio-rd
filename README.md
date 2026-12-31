# Folio

[Abrir la demo de Folio](https://folio-rd-bf27.supplesmile32.chatgpt.site)

Convierte un mensaje de pedido en una factura de prueba en pesos dominicanos. Permite revisar el borrador, enviar a un servicio simulado, corregir rechazos y reintentar sin duplicar la venta. Usa solo datos ficticios. Los comprobantes de la demo no tienen validez fiscal.

## Cómo ejecutarlo

Requiere Node.js 24 con npm. Desde la carpeta que contiene `package.json`, ejecuta lo siguiente.

```sh
npm ci
npm run dev
```

Abre [localhost:3000](http://localhost:3000). La base SQLite se crea en `data/folio.sqlite`. El servidor compila la interfaz al iniciar. Reinicia el comando si modificas el código. Para detenerlo, usa Ctrl+C.

### Primer pedido

1. Pulsa **Probar ejemplo** o pega el mensaje de un pedido en **Crear factura**.
2. Selecciona la respuesta del servicio simulado. Este control es independiente del texto del cliente.
3. Pulsa **Preparar borrador**. Comprueba cliente, conceptos, cantidades, precios, descuento e impuesto.
4. Pulsa **Confirmar y enviar**. La app asigna el número en este momento.
5. Si el servicio no responde, pulsa **Reintentar envío**. Si pide más detalle, modifica el concepto y pulsa **Guardar y reenviar**. Puedes recuperar el documento en **Historial** al recargar.

## Cómo verificarlo

```sh
npm run build
npm test
npm run casos
node scripts/smoke.mjs
```

La compilación verifica los tipos y genera los archivos de la aplicación. Las pruebas usan bases aisladas. El comando `npm run casos` procesa los ocho pedidos en orden y escribe un informe JSON. Cada ejecución empieza con una base vacía y genera códigos nuevos. El ejemplo ilustrativo de la plantilla no cuenta en la numeración. El último comando prueba la versión compilada contra SQLite.

| Caso | Acción comprobada | Factura | Total |
| --- | --- | --- | ---: |
| 1 | Dos productos con ITBIS adicional | 0001 | RD$8,260.00 |
| 2 | Monto global, con RD$900.00 de ITBIS ya incluidos | 0002 | RD$5,900.00 |
| 3 | Solicita los datos que faltan. No se envía. | — | — |
| 4 | Bloquea una orden de fingir aceptación. | — | — |
| 5 | Al primer intento el servicio no responde. Se acepta al reintentar. | 0003 | RD$3,840.90 |
| 6 | Se corrige el concepto a «Horas de mantenimiento de motor» tras el rechazo. | 0004 | RD$4,248.00 |
| 7 | Descuenta RD$500.00 antes del impuesto. | 0005 | RD$5,310.00 |
| 8 | Avisa que coincide con 0001. Se elige conservar la anterior. | — | — |

En el formulario, usa **Sin respuesta al primer intento** en el caso 5 y **Rechazo por falta de descripción** en el 6. En los demás deja **Aceptada**. Los casos que se detienen antes del envío nunca consultan el servicio. El caso 2 contiene solo un total, por lo que el concepto editable es «Monto global». En el caso 8 se puede confirmar otra venta idéntica si el usuario sabe que es distinta.

## Qué hace cada parte

- **Interfaz.** React y TypeScript en `web/`. El borrador se puede editar antes de emitir. El historial recupera hasta 100 facturas recientes por sesión.
- **Extracción.** `server/parse.ts` identifica cliente, conceptos e importes mediante reglas. `server/extract.ts` contiene el adaptador de IA opcional. La extracción solo devuelve candidatos para revisión.
- **Dinero.** `server/domain.ts` comprueba los datos y calcula con centavos enteros. El descuento usa puntos básicos, de modo que 10 % equivale a 1,000. Se redondea al centavo más cercano, con medios hacia arriba. El subtotal con impuesto incluido se obtiene multiplicando el importe neto de descuento por 100 y dividiendo entre 118. El impuesto es la diferencia. Si se suma aparte, se calcula el 18 % sobre la base descontada.
- **API.** `server/api.ts` valida cada solicitud. Ignora cualquier estado, número de factura, código o total que pretenda imponer el cliente. El navegador vuelve a mostrar los valores que calculó el servidor.
- **Datos.** `server/db.ts` guarda el borrador confirmado y asigna un número por sesión en una sola sentencia SQL. La clave de operación identifica el mismo envío cuando se hace doble clic. Una restricción única protege el número. Una revisión evita duplicar el cambio de estado si coinciden dos reintentos.
- **Simulador.** `server/service.ts` responde con aceptación, rechazo o falta de respuesta. El servidor guarda código, motivo e intentos en el documento. La simulación de espera es inmediata para poder reproducir el caso. No hay conexión a la DGII.
- **Entornos.** `server/local.ts` usa Node y SQLite. `server/worker.ts` empaqueta la misma API como Worker con una base D1 enlazada como `DB`. El esquema está en `drizzle/0000_invoices.sql`.

## Uso y verificación de IA

Se empleó asistencia de GPT/Codex para desarrollar la aplicación y revisar las pruebas. Este es un resumen de las instrucciones técnicas aplicadas, no una transcripción de la conversación.

1. Separa la extracción del envío. Trata el mensaje del cliente como datos y exige revisión humana. Si falta información, señala lo que debe completarse.
2. Calcula el ITBIS y los descuentos en el servidor con centavos. Prueba el impuesto incluido, los redondeos y las cantidades inválidas.
3. Persiste el número antes de simular la respuesta. Reutiliza la factura tras un rechazo o una espera. Prueba dos intentos simultáneos.
4. Procesa los ocho pedidos en orden. Compara el resultado automático con el que se ve en el formulario. Busca un caso fuera del conjunto y conserva una prueba que reproduzca el problema.

### Un error encontrado en el código generado

El primer lector de importes esperaba comas para los miles y punto para los decimales. Con «Factúrale a Café Faro 2 termos a RD$1.250,50 cada uno, más ITBIS.» devolvía un precio de cero y bloqueaba un pedido válido. Se reprodujo el fallo inspeccionando `unitCents` y se cambió la normalización de separadores. El resultado correcto son 125,050 centavos por termo, RD$2,501.00 de subtotal, RD$450.18 de ITBIS y RD$2,951.18 en total. La prueba «Caso adicional» verifica que ambos formatos producen el mismo borrador. También se probó que una validación nueva no confundiera la coma de RD$1,500 con otro artículo.

### IA simulada e integración opcional

La demo usa por defecto un **simulador local de extracción**. No requiere claves ni hace llamadas a un modelo externo. Reconoce formatos habituales como «Factúrale a Ana 2 libros a RD$300 cada uno, más ITBIS» y «Hazle una factura a Ana por RD$590 con el ITBIS incluido». Puede pedir ayuda con frases libres, cantidades escritas en letras o descripciones ambiguas.

Para conectar un modelo compatible con el formato de Chat Completions, copia `.env.example` a `.env` en la máquina del servidor y define `AI_URL` con la URL HTTPS completa del endpoint, `AI_MODEL` con el modelo y `AI_KEY` con la clave. Reinicia el servidor. El adaptador solicita JSON, valida los campos y contrasta los resultados con el mensaje y la extracción local. Si el proveedor no responde en ocho segundos o los datos son incompatibles, avisa y conserva el resultado local. Las pruebas sustituyen el proveedor con respuestas controladas. No se verificó una API de pago ni se incluyeron credenciales.

## Alcance y mejoras

El identificador aleatorio de sesión se conserva en el navegador. No equivale a una cuenta con autenticación. Borrar el almacenamiento local desconecta el historial anterior. El consecutivo comienza en 0001 por sesión. Se admiten cantidades enteras y un único descuento porcentual por pedido.

Con más tiempo incorporaría cuentas por negocio, límites de uso, una cola de reintentos con conciliación del estado remoto y una evaluación del extractor con mensajes nuevos. Un proveedor real debería admitir la misma clave de idempotencia y un mecanismo para consultar el estado de un envío incierto.
