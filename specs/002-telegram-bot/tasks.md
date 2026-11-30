# Tasks: 002 Vinculación y núcleo del bot

**Plan:** [plan.md](./plan.md) · Rama `feat/002-telegram-bot`

## Fase 1: Preparación
- [x] T001 Instalar grammY y agregar las variables `TELEGRAM_*` en `.env.example` y `env.server.ts`

## Fase 2: Pruebas primero
- [x] T010 [P] Tests del parser con más de 60 frases (CE-002): `tests/unit/parse-entry.test.ts`
- [x] T011 [P] Tests de categorización, formato y fechas
- [x] T012 Tests pgTAP de transactions y telegram: `supabase/tests/03_*.sql`, `04_*.sql`

## Fase 3: Implementación
- [x] T020 Migración: categories (seed), transactions, telegram_links, tokens, updates y `link_telegram`
- [x] T021 [P] `parse-entry.ts`, `categorize.ts`, `format.ts`, `dates.ts`
- [x] T022 Repositorio del bot (siempre con userId)
- [x] T023 Bot grammY: `/start` (con y sin token), texto, `/hoy`, `/mes`, `/ultimos`, `/ayuda`, `/deshacer`, `/desvincular`, callbacks
- [x] T024 Webhook: secreto, idempotencia, anti-spam, solo chats privados
- [x] T025 Web: tarjeta "Vincular Telegram" (dashboard y cuenta), polling del estado, desvincular
- [x] T026 `scripts/bot-dev.mts` (long polling local) y `scripts/bot-set-webhook.mts` (producción, feature 009)

## Fase 4: Verificación
- [x] T030 Integración del bot con la API de Telegram simulada (CE-003, CE-004, HU-1 a HU-6)
- [x] T031 E2E de vinculación desde la web
- [ ] T032 Prueba manual con @cash_gira_bot (**pendiente: la hace el dueño del producto** con `pnpm dev` y `pnpm bot:dev`)
- [x] T033 Constitution III: sin costos
- [x] T034 README: cómo correr el bot en local

## Resultado de la verificación (2026-11-30)
| Suite | Resultado |
|---|---|
| Unitarias: parser con 66 frases (CE-002), formato y fechas | 136/136 ✅ (incluye la 001) |
| pgTAP: transactions y telegram | 56/56 ✅ (incluye la 001) |
| Integración del bot (API de Telegram simulada): CE-003, CE-004, HU-1 a HU-6 | 14/14 ✅ |
| E2E: vinculación web, webhook con y sin secreto | 2/2 ✅ (15/15 en total) |
| Build | ✅ |
