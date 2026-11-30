# Tasks: 002 Vinculación y núcleo del bot

**Plan:** [plan.md](./plan.md) · Rama `feat/002-telegram-bot`

## Fase 1: Preparación
- [ ] T001 Instalar grammY y agregar las variables `TELEGRAM_*` en `.env.example` y `env.server.ts`

## Fase 2: Pruebas primero
- [ ] T010 [P] Tests del parser con más de 60 frases (CE-002): `tests/unit/parse-entry.test.ts`
- [ ] T011 [P] Tests de categorización, formato y fechas
- [ ] T012 Tests pgTAP de transactions y telegram: `supabase/tests/03_*.sql`, `04_*.sql`

## Fase 3: Implementación
- [ ] T020 Migración: categories (seed), transactions, telegram_links, tokens, updates y `link_telegram`
- [ ] T021 [P] `parse-entry.ts`, `categorize.ts`, `format.ts`, `dates.ts`
- [ ] T022 Repositorio del bot (siempre con userId)
- [ ] T023 Bot grammY: `/start` (con y sin token), texto, `/hoy`, `/mes`, `/ultimos`, `/ayuda`, `/deshacer`, `/desvincular`, callbacks
- [ ] T024 Webhook: secreto, idempotencia, anti-spam, solo chats privados
- [ ] T025 Web: tarjeta "Vincular Telegram" (dashboard y cuenta), polling del estado, desvincular
- [ ] T026 `scripts/bot-dev.mts` (long polling local) y `scripts/bot-set-webhook.mts` (producción, feature 009)

## Fase 4: Verificación
- [ ] T030 Integración del bot con la API de Telegram simulada (CE-003, CE-004, HU-1 a HU-6)
- [ ] T031 E2E de vinculación desde la web
- [ ] T032 Prueba manual con @cash_gira_bot (la hace el dueño del producto)
- [ ] T033 Constitution III: sin costos
- [ ] T034 README: cómo correr el bot en local
