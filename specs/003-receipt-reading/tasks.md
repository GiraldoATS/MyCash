# Tasks: 003 Lectura de comprobantes

**Plan:** [plan.md](./plan.md) · Rama `feat/003-receipt-reading`

- [x] T001 Instalar tesseract.js 7; variables `GROQ_*` y `RECEIPTS_*`
- [x] T010 Tests unitarios: plantillas con OCR anonimizado, montos, fechas, nombres propios, validación de la IA, fallback, límites (`tests/unit/receipts.test.ts`)
- [x] T011 pgTAP: `save_receipt_draft` (una vez, duplicados por imagen y referencia, vencido, ajeno, needs_answer) (`supabase/tests/05_receipts.test.sql`)
- [x] T020 Migración `20261130000003_receipts.sql`
- [x] T021 Extractores: Groq (JSON + Zod) y OCR + plantillas; cadena con respaldo
- [x] T022 Borrador: tipo, categoría, descripción, fecha, detección de "mis cuentas"
- [x] T023 Handlers del bot: foto, archivo de imagen, `/limite`, botones `rs`, `rc`, `rk`, `rb`, `rd`, `ro` y `rg`
- [x] T024 Integración del bot con extractores falsos (`tests/integration/receipts-bot.test.ts`)
- [x] T025 `pnpm receipts:check` con `samples/` (CE-001)
- [ ] T026 Prueba manual en Telegram (**pendiente: la hace el dueño del producto**)
- [ ] T027 Configurar `GROQ_API_KEY` con Zero Data Retention (**opcional, la hace el dueño del producto**)

## Resultado (2026-11-30)
| Suite | Resultado |
|---|---|
| Unitarias | 174/174 ✅ (38 de la 003) |
| pgTAP | 67/67 ✅ (11 de la 003) |
| Integración | 28/28 ✅ (8 de la 003) |
| E2E | 15/15 ✅ |
| CE-001 con OCR local sobre los 2 comprobantes reales | ✅ Monto, fecha, contraparte, banco y referencia correctos (~1 s cada uno) |
| CE-001 con Groq | ⏳ Pendiente de `GROQ_API_KEY` |
