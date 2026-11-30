# Plan: 003 Lectura de comprobantes

**Spec:** [spec.md](./spec.md) · **Estado:** ✅ Aprobado (2026-11-30)

## 1. Resumen técnico
El handler de fotos del bot descarga la imagen de Telegram **en memoria** (nunca la escribe a disco ni la sube a otro lado) y la pasa por una **cadena de extractores** detrás de la interfaz `ReceiptExtractor`:

1. **Groq** (visión, `GROQ_VISION_MODEL`, por defecto `meta-llama/llama-4-scout-17b-16e-instruct`), con salida JSON validada con Zod.
2. **Respaldo local**: **tesseract.js 7** (OCR en español) + **plantillas** de Bancolombia y Nequi con expresiones regulares.
3. Si ninguno lo logra: mensaje pidiendo escribirlo como texto.

El resultado se guarda como **lectura pendiente** (`receipt_drafts`) con botones. Solo al confirmar se crea el movimiento.

## 2. Constitution Check
| Principio | ✅ | Nota |
|---|---|---|
| III Costo cero | ✅ | Groq Free con tope global diario (`GROQ_DAILY_LIMIT`); al superarlo o con un 429 se pasa al OCR local, que es gratis. Límites por persona: 15 al día y 200 al mes |
| IV Privacidad | ✅ | Imágenes solo en memoria; se guarda `file_id` y `file_unique_id`; Zero Data Retention de Groq (lo activa el dueño en la consola) |
| V Intercambiable | ✅ | `ReceiptExtractor[]` en cadena; el modelo se configura por env |
| VI Calidad | ✅ | Zod en la salida de la IA; plantillas probadas con textos OCR anonimizados; prueba local opcional con `samples/` |

## 3. Datos (migración `20261130000003_receipts.sql`)
- `transactions` + `receipt_file_id text`, `receipt_file_unique_id text`, `receipt_reference text`, con índices únicos parciales por `(user_id, receipt_file_unique_id)` y `(user_id, receipt_reference)` (RF-007).
- `receipt_drafts`: `id`, `user_id` (cascade), `file_id`, `file_unique_id`, `kind`, `amount`, `occurred_on`, `date_guessed`, `counterparty`, `bank`, `reference`, `description`, `category_id`, `engine` (`groq` u `ocr`), `own_transfer` (bool), `status` (`pending`, `saved`, `discarded`, `own_transfer`), `transaction_id`, `created_at`, `expires_at` (+24 h). Solo servidor (RLS sin políticas).
- `receipt_usage`: `id`, `user_id` (cascade), `engine`, `created_at`. Solo servidor; se purga a los 40 días.
- Función `save_receipt_draft(draft_id, user_id)`: **atómica**. Bloquea el draft, verifica que esté `pending` y vigente, inserta la transacción (los índices únicos evitan duplicados) y marca `saved`. Así Guardar dos veces solo crea un movimiento.

## 4. Componentes
```
src/features/receipts/
  types.ts            ReceiptData (Zod), ReceiptExtractor
  groq.ts             extractor con IA (fetch, data URL base64, json_object, timeout 20 s)
  ocr.ts              extractor tesseract.js (worker por invocación; datos 'spa' desde CDN, cache en /tmp)
  templates.ts        Bancolombia y Nequi: monto, fecha, contraparte, referencia, dirección (puro)
  extract.ts          cadena + fallback + normalización (monto entero, fecha ISO)
  own-transfer.ts     comparación de nombres (puro)
  limits.ts           límites día/mes en America/Bogota
  telegram-file.ts    getFile + descarga con límite de tamaño
src/features/telegram/bot.ts      handlers message:photo, message:document (imagen), callbacks r:*
src/features/telegram/repository.ts  drafts, usage, duplicados
```

**Callback data:** `rs:<draftId>` guardar · `rc:<draftId>` categorías · `rk:<draftId>:<cat>` asignar categoría · `rd:<draftId>` descartar · `ro:<draftId>` es entre mis cuentas · `rg:<draftId>` es un gasto.

**Variables nuevas:** `GROQ_API_KEY`, `GROQ_VISION_MODEL` (opcional), `GROQ_DAILY_LIMIT` (por defecto 500), `RECEIPTS_PER_DAY` (15), `RECEIPTS_PER_MONTH` (200).

## 5. Pruebas
| Nivel | Cubre |
|---|---|
| Unitarias | Plantillas con textos OCR anonimizados de Bancolombia y Nequi (salida, entrada, centavos, fechas en español); nombres propios (RF-006); normalización y validación de la respuesta de la IA; límites |
| pgTAP | `save_receipt_draft` (una sola vez, vencido, ajeno), índices de duplicados, RLS de las tablas nuevas |
| Integración del bot | Foto → draft → Guardar, Descartar, Categoría, mis cuentas, duplicado, límites, IA caída → respaldo (extractores falsos inyectados) |
| Local (opcional) | `pnpm receipts:check`: lee `samples/*.jpeg` con la cadena real (CE-001); no corre en CI |
