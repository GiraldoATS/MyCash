# Spec: 003 Lectura de comprobantes

**Rama:** `feat/003-receipt-reading` · **Estado:** ✅ Aprobada (2026-11-30, por delegación del dueño del producto) · **Fecha:** 2026-11-30
**Depende de:** 002 (bot y movimientos)

## 1. Contexto y objetivo
Lo más rápido para registrar un pago es reenviar la captura que ya genera la app del banco. Esta feature permite enviar al bot la **captura de un comprobante de Bancolombia o Nequi**: el bot lee el monto, la fecha, la contraparte y la referencia, muestra lo que entendió y **solo guarda cuando la persona confirma**.

```
📷 Captura ─► "🔎 Leyendo tu comprobante…"
                     │
                     ▼
💸 Gasto · $6.500 · 29 nov · Para: Yomaira Izquierdo · Nequi
   Categoría: 📦 Otros
   [✅ Guardar] [🏷️ Categoría] [❌ Descartar]

Transferencia a tu propio nombre (ej. Bancolombia → tu Nequi):
🔁 Parece un movimiento entre tus cuentas ($44.500 a Brayan Giraldo Ortiz · Nequi)
   [🔁 Es entre mis cuentas, no registrar] [💸 Es un gasto, guardar]
```

## 2. Historias de usuario

### HU-1: Enviar un comprobante (P1)
1. **Dado** que estoy vinculado, **cuando** envío una captura o foto (como imagen o como archivo de imagen), **entonces** el bot responde de inmediato "Leyendo tu comprobante…" y en pocos segundos lo reemplaza con lo que entendió.
2. Lo que entiende: tipo (**gasto** si salió dinero, **ingreso** si lo recibí), monto en pesos, fecha, contraparte (a quién o de quién), banco o app, referencia o número de comprobante y categoría sugerida.
3. **Dado** que la imagen no es un comprobante o no se puede leer el monto, **entonces** el bot lo dice y sugiere escribir el movimiento como texto. **No se guarda nada.**

### HU-2: Confirmar antes de guardar (P1)
1. **[✅ Guardar]** crea el movimiento (origen: foto) y el mensaje pasa a mostrar "Guardado", con los botones de la 002 ([Cambiar categoría] [Eliminar]).
2. **[🏷️ Categoría]** permite cambiar la categoría **antes** de guardar.
3. **[❌ Descartar]** no guarda nada.
4. Una lectura sin confirmar vence a las **24 horas**; después, los botones responden "Este comprobante venció, envíalo de nuevo".

### HU-3: Movimientos entre mis cuentas (P1)
1. **Dado** un comprobante de salida cuyo destinatario tiene **mi mismo nombre** (por ejemplo, de mi Bancolombia a mi Nequi), **entonces** el bot pregunta si es un movimiento entre mis cuentas.
2. **[🔁 Es entre mis cuentas]**: no se registra nada y el bot lo confirma.
3. **[💸 Es un gasto]**: pasa al flujo normal de confirmación (HU-2).

### HU-4: Comprobantes repetidos (P1)
1. **Dado** que envío la **misma imagen** o un comprobante con una **referencia que ya guardé**, **entonces** el bot avisa "Ya registraste este comprobante el [fecha]" y no ofrece guardarlo de nuevo.

### HU-5: Límites gratuitos (P1)
1. Cada persona puede procesar **15 comprobantes al día y 200 al mes**, en hora de Colombia (constitución III).
2. Al llegar al límite, el bot lo explica y recuerda que **escribir el movimiento como texto no tiene límite**.
3. Si se agota la cuota gratuita global del lector con IA, se usa el **lector de respaldo** (reconocimiento de texto local); si este tampoco puede, se pide escribirlo como texto.
4. `/limite` muestra cuántos comprobantes me quedan hoy y este mes.

## 3. Casos borde
- Comprobante de dinero **recibido** ("Recibiste", "Te enviaron") → ingreso, categoría *Transferencias recibidas*.
- Montos con centavos (`$ 6.500,00`) → $6.500.
- Fecha ilegible → hoy, y se indica en el resumen.
- Foto muy grande (más de 10 MB) o formato no soportado (PDF, audio, video) → mensaje explicando qué se acepta.
- Varias fotos en un solo envío (álbum) → cada una se procesa por separado.
- Se pulsa Guardar dos veces → se guarda una sola vez.
- Cuenta desvinculada mientras hay lecturas pendientes → los botones dejan de funcionar.

## 4. Requisitos funcionales
- **RF-001**: Se aceptan capturas y fotos (JPEG, PNG, WebP) enviadas como foto o como archivo, hasta 10 MB.
- **RF-002**: La lectura DEBE producir un resultado estructurado y validado; si no es válido, se trata como "no se pudo leer".
- **RF-003**: Nada se guarda como movimiento sin la confirmación de la persona.
- **RF-004**: **No se guardan imágenes.** Solo se guarda la referencia de Telegram del archivo (para verlo después) y los datos extraídos (constitución IV).
- **RF-005**: Las lecturas pendientes se borran a las 24 horas.
- **RF-006**: La detección de "mis cuentas" compara el nombre del destinatario con el nombre de la cuenta, sin importar mayúsculas, tildes ni el orden de los apellidos.
- **RF-007**: Se detectan duplicados por imagen idéntica y por referencia bancaria, solo entre los movimientos propios.
- **RF-008**: Los límites por persona (15 al día, 200 al mes) y el tope global diario son configurables.
- **RF-009**: El proveedor de lectura con IA es intercambiable y tiene un respaldo local (constitución V).

## 5. Requisitos no funcionales
- **RNF-001 (Costo $0)**: IA solo en plan gratuito, con cuota controlada; respaldo local sin costo.
- **RNF-002 (Privacidad)**: El proveedor de IA no debe entrenar con los datos (Groq con retención desactivada, ADR 0001). Los comprobantes reales nunca se versionan.
- **RNF-003 (Velocidad)**: Lectura en menos de 10 segundos en el caso normal.
- **RNF-004 (Precisión)**: Los dos comprobantes de ejemplo (Bancolombia y Nequi) se leen con monto, fecha, tipo y contraparte correctos.

## 6. Entidades clave
- **Lectura pendiente**: persona, archivo de Telegram, datos extraídos, motor usado (IA o respaldo), sospecha de "mis cuentas", estado, vencimiento.
- **Uso de lectura**: persona, fecha y hora (para los límites).
- **Movimiento** (de la 002) + referencia bancaria + archivo de Telegram.

## 7. Fuera de alcance
- PDF y recibos de tienda (decisión del 2026-11-30: solo capturas y fotos).
- Ver la imagen del comprobante desde la web (feature 004, usando la referencia guardada).
- Extractos bancarios con muchos movimientos.

## 8. Criterios de éxito medibles
- **CE-001**: Los comprobantes de ejemplo se leen correctamente (prueba local con `samples/`).
- **CE-002**: Las pruebas automáticas confirman que nada se guarda sin confirmación y que no hay duplicados.
- **CE-003**: Las pruebas confirman los límites de 15 por día y 200 por mes.
- **CE-004**: Si la IA falla o responde 429, se usa el respaldo sin error para la persona.

## 9. Clarificaciones
| Fecha | Pregunta | Respuesta |
|---|---|---|
| 2026-11-30 | ¿Movimientos entre cuentas propias? | Detectar por nombre y preguntar |
| 2026-11-30 | ¿Guardar de inmediato o confirmar? | Mostrar y confirmar |
| 2026-11-30 | ¿Formatos? | Solo capturas y fotos |

### Decisiones a criterio de Claude
1. Las lecturas pendientes vencen a las 24 horas.
2. Tamaño máximo: 10 MB.
3. Se agrega el comando `/limite`.
4. Fecha ilegible → hoy, avisándolo.
