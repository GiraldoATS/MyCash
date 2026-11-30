# Data model: 002 Telegram y movimientos

## `categories` (global; las personalizadas llegan en la 005)
| Columna | Tipo | Reglas |
|---|---|---|
| id | text PK | slug, ej. `food` |
| kind | text | `expense` o `income` |
| name | text | nombre en español |
| emoji | text | |
| sort | smallint | |

**RLS:** `select` para `authenticated`, sin escritura.

## `transactions`
| Columna | Tipo | Reglas |
|---|---|---|
| id | uuid PK | |
| user_id | uuid | FK → profiles **on delete cascade** |
| kind | text | `expense` o `income` |
| amount | bigint | entre 1 y 999.999.999 (pesos enteros) |
| occurred_on | date | |
| description | text | 1 a 200 caracteres |
| category_id | text | FK → categories; su `kind` debe coincidir (trigger) |
| source | text | `telegram_text`, `telegram_photo` o `web` |
| raw_text | text null | hasta 1000 caracteres (RF-006) |
| created_at / updated_at | timestamptz | |

Índice `(user_id, occurred_on desc, created_at desc)`. **RLS:** `select`, `insert`, `update` y `delete` solo de las filas propias (para la web en la 004).

## `telegram_links`
| Columna | Tipo | Reglas |
|---|---|---|
| user_id | uuid PK | FK → profiles, on delete cascade |
| telegram_user_id | bigint unique | |
| chat_id | bigint | |
| username | text null | |
| linked_at | timestamptz | |

**RLS:** `select` y `delete` solo del vínculo propio.

## `telegram_link_tokens` (solo servidor)
`token_hash text PK`, `user_id` (FK, cascade), `expires_at`, `used_at`, `created_at`.

## `telegram_updates` (solo servidor)
`update_id bigint PK`, `telegram_user_id bigint`, `received_at`. Sirve para la idempotencia y el anti-spam. Se purgan los registros de más de 2 días.

## Funciones
| Función | Ejecuta | Qué hace |
|---|---|---|
| `link_telegram(token_hash, tg_user_id, chat_id, username)` | servidor | Atómica. Devuelve `user_id`. Falla con `invalid_token` o `telegram_taken`. |
