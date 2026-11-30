# Plan: 002 Vinculación y núcleo del bot de Telegram

**Spec:** [spec.md](./spec.md) · **Estado:** ✅ Aprobado (2026-11-30) · **Bot:** `@cash_gira_bot`
**Anexos:** [data-model.md](./data-model.md) · [tasks.md](./tasks.md)

## 1. Resumen técnico
El bot vive **dentro de la misma app Next.js**, como un Route Handler `POST /api/telegram/webhook`. Usa **grammY 1.48** para el ruteo de comandos y callbacks. La interpretación del texto es un **parser puro en TypeScript** (sin IA). En desarrollo local, un script de *long polling* lee las actualizaciones de Telegram y las reenvía a la ruta local, así que **no hay que exponer la PC a internet**.

## 2. Constitution Check
| Principio | ¿Cumple? | Nota |
|---|---|---|
| I. Spec primero | ✅ | Spec 002 aprobada |
| II. Cero suposiciones | ✅ | Las decisiones a criterio quedaron listadas en la spec y fueron aprobadas |
| III. Costo cero | ✅ | Telegram Bot API es gratis; el parser es local, sin IA; mismo hosting |
| IV. Privacidad | ✅ | Los tokens de vinculación se guardan como hash; no se guarda nada de personas no vinculadas; el webhook se valida con secret token |
| V. Proveedores intercambiables | ✅ | `apiRoot` de Telegram configurable; el parser no depende del canal |
| VI. Calidad | ✅ | Parser con más de 60 frases de prueba, pgTAP e integración del bot con la API de Telegram simulada |
| VII. Producto | ✅ | COP; cuentas individuales |
| VIII. Idioma | ✅ | Respuestas del bot en español |

## 3. Arquitectura
```
Telegram ──(webhook, X-Telegram-Bot-Api-Secret-Token)──► /api/telegram/webhook
   ▲                                                          │ 1. valida el secreto
   │ sendMessage / editMessageText                            │ 2. idempotencia: insert update_id (on conflict → ignorar)
   │                                                          │ 3. anti-spam: actualizaciones del usuario en el último minuto
   └──────────────── grammY bot.handleUpdate ◄────────────────┘ 4. handlers → repositorio (clave secreta, siempre filtrado por user_id)

Local: scripts/bot-dev.mts ──getUpdates (long polling)──► POST http://127.0.0.1:3000/api/telegram/webhook
```

### Vinculación
1. Web: `createTelegramLinkAction` genera un token aleatorio de 24 bytes (base64url, 32 caracteres), guarda **sha256(token)** y su vencimiento (10 min) y devuelve `https://t.me/cash_gira_bot?start=<token>`.
2. Bot: `/start <token>` llama `link_telegram(hash, tg_user_id, chat_id, username)`, una función atómica: valida que el token exista, no esté usado ni vencido y que ese Telegram no esté en otra cuenta; reemplaza el vínculo anterior de la cuenta y marca el token como usado.
3. Web: mientras el diálogo está abierto, consulta el estado cada 3 segundos y muestra "Vinculado" en cuanto ocurre.

### Registro por texto
`parseEntry(text, today)` → `{ kind, amount, date, description, categoryId, multipleAmounts }`. Lo usan los handlers y se prueba de forma aislada.

## 4. Contratos
**Callback data** (máximo 64 bytes)
| Dato | Acción |
|---|---|
| `c:<txId>` | Mostrar el teclado de categorías |
| `s:<txId>:<categoryId>` | Asignar la categoría |
| `d:<txId>` | Eliminar |
| `u:yes` / `u:no` | Confirmar o cancelar la desvinculación |

**Variables de entorno nuevas:** `TELEGRAM_BOT_TOKEN`, `TELEGRAM_WEBHOOK_SECRET`, `NEXT_PUBLIC_TELEGRAM_BOT_USERNAME` y, opcional, `TELEGRAM_API_ROOT` para tests.

**Server Actions web:** `createTelegramLinkAction`, `getTelegramLinkStatusAction`, `unlinkTelegramAction`.

## 5. Estructura de archivos
```
src/features/telegram/
  parse-entry.ts      parser de montos, tipo, fecha y descripción (puro)
  categorize.ts       palabras clave → categoría (puro)
  format.ts           $25.000, fechas en español, escape HTML (puro)
  dates.ts            hoy, ayer y antier en America/Bogota (puro)
  bot.ts              instancia de grammY y registro de handlers
  handlers/*.ts       start, texto, comandos, callbacks
  repository.ts       acceso a datos con clave secreta, siempre filtrado por userId
  link-token.ts       generación y hash del token
  actions.ts          Server Actions web
  components/telegram-link-card.tsx
src/app/api/telegram/webhook/route.ts
scripts/bot-dev.mts
supabase/migrations/20261130000002_telegram_transactions.sql
supabase/tests/03_transactions.test.sql, 04_telegram.test.sql
tests/unit/parse-entry.test.ts, categorize.test.ts, format.test.ts
tests/integration/bot.test.ts    (API de Telegram simulada con un transformer de grammY)
tests/e2e/telegram-link.spec.ts
```

## 6. Estrategia de pruebas
| Nivel | Cubre |
|---|---|
| Unitarias | **CE-002**: más de 60 frases colombianas (montos, tipo, fecha, descripción, categoría) |
| pgTAP | RLS de `transactions` y `telegram_links`; `link_telegram` (un solo uso, vencido, Telegram en otra cuenta, reemplazo); cascada al borrar la cuenta |
| Integración del bot | Vinculación por `/start`, registro por texto, botones, **CE-003** (botones sobre movimientos ajenos), **CE-004** (update duplicado), personas no vinculadas, anti-spam y grupos ignorados |
| E2E | Tarjeta "Vincular Telegram" en la web, vinculación vía webhook y desvinculación |
| Manual | Conversación real con `@cash_gira_bot` usando `pnpm bot:dev` |

## 7. Riesgos
| Riesgo | Mitigación |
|---|---|
| Telegram reintenta si la respuesta tarda | Idempotencia por `update_id`; siempre se responde 200 |
| La clave secreta salta RLS en el bot | Repositorio único con `userId` obligatorio y tests de ownership (CE-003) |
| Frases que el parser no entiende | Respuesta con ejemplos; el set de pruebas crece con casos reales |

## 8. Notas de implementación (2026-11-30)
- En grammY 1.48 el tipo de `botInfo` es `BotFullInfo` (en versiones anteriores era `UserFromGetMe`).
- `telegram_updates` guarda solo `update_id`, `telegram_user_id` y la hora de llegada, nunca el contenido (RF-004). Se purga a los 2 días.
- El webhook queda fuera del `proxy` de sesión (no usa cookies) y se valida con `timingSafeEqual`.
- Las variables del bot se validan de forma *lazy*, para que la web pueda construirse sin el bot configurado.
- Las E2E y la CI usan un servidor falso de la API de Telegram (`tests/e2e/mock-telegram.mjs`) mediante `TELEGRAM_API_ROOT`.
