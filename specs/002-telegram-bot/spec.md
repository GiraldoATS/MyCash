# Spec: 002 Vinculación y núcleo del bot de Telegram

**Rama:** `feat/002-telegram-bot` · **Estado:** En revisión (pendiente de aprobación) · **Fecha:** 2026-11-30
**Depende de:** 001 (cuentas)

## 1. Contexto y objetivo
El bot de Telegram es la forma principal de registrar movimientos. Esta feature conecta la cuenta web de cada persona con su Telegram y permite registrar gastos e ingresos **escribiendo un mensaje**, además de consultar resúmenes básicos. Los comprobantes en foto llegan en la feature 003.

**Flujo de vinculación**
```
Web (Mi cuenta / Inicio) ─► "Vincular Telegram" ─► botón "Abrir en Telegram"
        │                                         (enlace de un solo uso, 10 min)
        ▼
Telegram abre el bot ─► [Iniciar] ─► "¡Hola Ana! Tu cuenta quedó vinculada ✅"
        │
        ▼
"gasté 25.000 en almuerzo" ─► "✅ Gasto $25.000 · Alimentación · hoy"  [Cambiar categoría] [Eliminar]
```

## 2. Historias de usuario

### HU-1: Vincular mi Telegram (P1)
**Como** usuario registrado **quiero** conectar mi Telegram con mi cuenta **para** registrar movimientos desde el chat.

**Criterios de aceptación**
1. **Dado** que estoy en la web, **cuando** pulso "Vincular Telegram", **entonces** veo un botón que abre el bot con un enlace de un solo uso que vence en 10 minutos.
2. **Dado** un enlace válido, **cuando** pulso *Iniciar* en el bot, **entonces** el bot me saluda por mi nombre y la web muestra "Telegram vinculado" con mi usuario de Telegram.
3. **Dado** un enlace vencido o ya usado, **entonces** el bot me dice que genere uno nuevo desde la web.
4. **Dado** un Telegram que ya está vinculado a otra cuenta de MyCash, **entonces** el bot rechaza la vinculación y explica que primero hay que desvincularlo.
5. **Dado** que mi cuenta ya tiene un Telegram, **cuando** vinculo otro, **entonces** el nuevo reemplaza al anterior.

### HU-2: Desvincular (P1)
1. Desde la web puedo desvincular mi Telegram.
2. Desde el bot, con `/desvincular` y una confirmación.
3. Una vez desvinculado, el bot deja de aceptar mis mensajes hasta que vincule de nuevo.

### HU-3: Personas no vinculadas (P1)
1. **Dado** alguien que escribe al bot sin vincular, **entonces** el bot explica que MyCash es por invitación, que se crea la cuenta en la web y se vincula desde allí, y **no guarda nada** de lo que esa persona envió.
2. El bot solo funciona en **chats privados**; en grupos no responde.

### HU-4: Registrar por texto (P1)
**Como** usuario vinculado **quiero** escribir un gasto o ingreso en lenguaje natural **para** registrarlo en segundos.

**Criterios de aceptación**
1. Se entienden montos en formatos colombianos: `25000`, `25.000`, `$25.000`, `25k`, `25 mil`, `1,5 millones`, `2.500.000`.
2. Por defecto es **gasto**. Es **ingreso** si el mensaje empieza con `+` o contiene palabras como *me pagaron, recibí, ingreso, salario, sueldo, me consignaron, vendí*.
3. La fecha es **hoy** (hora de Colombia). Si el mensaje dice *ayer* o *antier*, se usa esa fecha.
4. El resto del texto es la **descripción** y sirve para sugerir la **categoría** (ej. *almuerzo* → Alimentación, *uber* → Transporte). Si no hay pista, queda en "Otros".
5. Se registra de inmediato y el bot responde con el resumen y los botones **[Cambiar categoría]** y **[Eliminar]**.
6. **Dado** un mensaje sin monto reconocible, **entonces** el bot responde con ejemplos de cómo escribirlo y no registra nada.
7. **Dado** un monto de $0 o mayor a $999.999.999, **entonces** se rechaza.

### HU-5: Corregir lo registrado (P1)
1. **[Cambiar categoría]** muestra las categorías del tipo correspondiente (gasto o ingreso) como botones; al elegir una se actualiza el registro.
2. **[Eliminar]** borra el registro y el bot confirma. Funciona solo sobre registros propios.
3. `/deshacer` elimina mi último registro, si tiene menos de 24 horas.

### HU-6: Consultas rápidas (P2)
| Comando | Respuesta |
|---|---|
| `/hoy` | Gastos e ingresos de hoy y su total |
| `/mes` | Ingresos, gastos y balance del mes actual, más el top 3 de categorías de gasto |
| `/ultimos` | Los últimos 5 movimientos |
| `/ayuda` | Cómo escribir movimientos y la lista de comandos |
| `/desvincular` | HU-2 |

### HU-7: Web (P1)
1. Mi cuenta o Inicio muestra el estado: *No vinculado* (con el botón para vincular) o *Vinculado como @usuario desde [fecha]* (con el botón para desvincular).

## 3. Casos borde
- Telegram reenvía el mismo mensaje dos veces (reintentos): se registra **una sola vez**.
- Un mensaje con varios montos (`almuerzo 25000 y taxi 12000`): se toma **solo el primero** y el bot avisa que registre uno por mensaje.
- Fotos, audios, stickers o archivos (antes de la 003): el bot responde que por ahora solo entiende texto.
- Botones de un mensaje viejo sobre un registro ya eliminado: el bot responde "Este movimiento ya no existe".
- La cuenta web se elimina: el vínculo desaparece y el bot vuelve a tratar a la persona como no vinculada.
- Más de 20 mensajes por minuto de un mismo usuario: el bot pide esperar (anti-spam, constitución III).

## 4. Requisitos funcionales
- **RF-001**: La vinculación DEBE usar un enlace de un solo uso, que vence en 10 minutos, generado desde la web.
- **RF-002**: Una cuenta DEBE tener como máximo un Telegram, y un Telegram DEBE pertenecer como máximo a una cuenta.
- **RF-003**: El bot DEBE ignorar los chats que no son privados.
- **RF-004**: El bot NO DEBE guardar mensajes de personas no vinculadas.
- **RF-005**: Los mensajes de texto con monto DEBEN generar un movimiento (tipo, monto en COP, fecha, descripción, categoría, origen = "telegram-texto").
- **RF-006**: El texto original del mensaje DEBE guardarse junto al movimiento para poder auditar lo que se interpretó.
- **RF-007**: Cada actualización de Telegram DEBE procesarse una sola vez.
- **RF-008**: El bot DEBE verificar que las peticiones vienen de Telegram (token secreto del webhook).
- **RF-009**: Se DEBE usar un conjunto inicial de categorías (ver §6). Las categorías personalizadas llegan en la feature 005.
- **RF-010**: Las respuestas del bot DEBEN usar el formato colombiano (`$25.000`).

## 5. Requisitos no funcionales
- **RNF-001 (Costo $0)**: Telegram Bot API (gratis) y el mismo hosting. La interpretación de texto **no usa IA**: se hace con reglas locales, para no gastar cuota.
- **RNF-002 (Velocidad)**: El bot responde en menos de 3 segundos en condiciones normales.
- **RNF-003 (Privacidad)**: Un usuario solo puede ver, cambiar o eliminar sus propios movimientos, también desde los botones.
- **RNF-004 (Desarrollo local)**: El bot se puede probar en la PC sin publicar nada en internet.

## 6. Entidades clave
- **Vínculo de Telegram**: cuenta, id de usuario de Telegram, id del chat, @usuario, fecha de vinculación.
- **Token de vinculación**: cuenta, token, vencimiento, usado o no.
- **Movimiento**: cuenta, tipo (gasto o ingreso), monto (pesos enteros), fecha, descripción, categoría, origen, texto original, fecha de creación.
- **Categoría** (lista inicial propuesta):
  - **Gastos:** 🍽️ Alimentación · 🚌 Transporte · 🏠 Vivienda · 💡 Servicios · 🩺 Salud · 📚 Educación · 🎉 Entretenimiento · 🛍️ Compras · 💳 Deudas · 🐾 Mascotas · 📦 Otros
  - **Ingresos:** 💼 Salario · 🧾 Ventas · 🔁 Transferencias recibidas · ➕ Otros ingresos

## 7. Fuera de alcance
- Fotos y PDF de comprobantes (003).
- Pantalla web de movimientos y gráficas (004).
- Presupuestos, alertas y resúmenes automáticos (005 y 007).
- Categorías personalizadas (005).
- Editar el monto o la descripción desde el bot (se hará desde la web en la 004).

## 8. Criterios de éxito medibles
- **CE-001**: Vincular Telegram toma menos de 1 minuto desde la web.
- **CE-002**: Al menos el 95 % de un set de 60 frases de prueba en formato colombiano se interpreta con el monto y el tipo correctos (test automático).
- **CE-003**: Los tests confirman que nadie puede modificar movimientos ajenos desde los botones del bot.
- **CE-004**: Un mismo update de Telegram reenviado no crea duplicados (test).

## 9. Clarificaciones
| Fecha | Pregunta | Respuesta |
|---|---|---|
| 2026-11-30 | ¿Registro por texto con IA o con reglas? | Reglas locales: costo cero y sin cuota (decisión a criterio de Claude, delegada) |

### Decisiones tomadas a criterio de Claude (validar al aprobar)
1. El enlace de vinculación es de un solo uso y vence en 10 minutos.
2. Lo escrito se registra de inmediato, con botones para corregir. No se pide confirmación antes.
3. Por defecto es gasto; los ingresos se detectan con `+` o con palabras clave.
4. Se usa la lista inicial de categorías de §6.
5. `/deshacer` funciona sobre el último registro de las últimas 24 horas.
6. Anti-spam: 20 mensajes por minuto por usuario.

## 10. Checklist de revisión
- [x] Sin marcas `[NEEDS CLARIFICATION]` abiertas
- [x] Cada requisito es verificable
- [x] Sin detalles de implementación
- [x] Alineada con la constitución v1.1.0
- [ ] **Aprobada por el dueño del producto**
