# Tasks: 001 Autenticación e invitaciones

**Plan:** [plan.md](./plan.md) · Rama `feat/001-auth-invitations`

> `[P]` indica que la tarea se puede hacer en paralelo con otras. Cada tarea termina en un commit (Conventional Commits).

## Fase 1: Preparación
- [x] T001 Crear la app Next.js 16 con TypeScript strict, pnpm, ESLint y alias `@/` en la raíz del repo: `package.json`, `tsconfig.json`
- [x] T002 [P] Instalar Tailwind v4 y shadcn/ui (button, input, label, card, form, sonner, dialog, table, badge): `src/components/ui/`
- [x] T003 [P] Configurar Vitest: `vitest.config.mts`, `tests/unit/`
- [x] T004 Inicializar Supabase CLI (`supabase init`) y configurar `enable_signup=false`, `otp_expiry=3600`, `site_url`: `supabase/config.jsonc`
- [x] T005 [P] Validar las variables de entorno con Zod: `src/lib/env.ts`, `.env.example`
- [x] T006 [P] CI en GitHub Actions (lint, typecheck, unitarias, `supabase test db`): `.github/workflows/ci.yml`

## Fase 2: Pruebas primero (deben fallar antes de implementar)
- [x] T010 [P] Tests unitarios de generación y normalización de códigos: `tests/unit/invitation-code.test.ts`
- [x] T011 [P] Tests unitarios de la política de contraseñas y los esquemas Zod: `tests/unit/auth-schemas.test.ts`
- [x] T012 [P] Tests unitarios del límite de intentos y la inactividad: `tests/unit/rate-limit.test.ts`, `tests/unit/session-inactivity.test.ts`
- [x] T013 Tests pgTAP de RLS, aislamiento entre usuarios (**CE-002**) y permisos de columna: `supabase/tests/01_rls.test.sql`
- [x] T014 Tests pgTAP de invitaciones: un solo uso, vencida, revocada, reserva expirada (**CE-003**), tope de 20 y `no_seats` (**CE-004**), funciones de admin negadas a usuarios: `supabase/tests/02_invitations.test.sql`

## Fase 3: Implementación
- [x] T020 Migración con tablas, RLS, grants, funciones y triggers: `supabase/migrations/20261130000001_auth_invitations.sql` (hace pasar T013 y T014)
- [x] T021 [P] Clientes de Supabase (servidor, navegador, admin) y `proxy.ts` con protección de rutas e inactividad: `src/lib/supabase/*`, `src/proxy.ts`
- [x] T022 [P] Lógica de dominio: `code.ts`, `password-policy.ts`, `rate-limit.ts`, `session-inactivity.ts`, `errors.ts` (hace pasar T010 a T012)
- [x] T023 Server Action `registerWithInvitation` con compensación (HU-1)
- [x] T024 Página `/registro` con checklist de contraseña en vivo y aceptación de la política (HU-1)
- [x] T025 Acciones `login` y `logout`, página `/login` (HU-2)
- [x] T026 Recuperación: `requestPasswordReset`, `/recuperar`, `/auth/confirm`, `/restablecer` (HU-3)
- [x] T027 Administración de invitaciones: acciones y página `/admin/invitaciones` (generar, copiar, nota, lista con estados, revocar) (HU-4)
- [x] T028 Página `/cuenta`: editar nombre, cambiar contraseña, eliminar cuenta (HU-5)
- [x] T029 Página `/dashboard` provisional (saludo y enlace a cuenta), layout privado con menú
- [x] T030 [P] Página `/privacidad` (Ley 1581). El nombre y el email del responsable se leen de `NEXT_PUBLIC_PRIVACY_*` y **están pendientes de definir**.
- [x] T031 Script `scripts/bootstrap-admin.mts` y documentación (RF-011)

## Fase 4: Integración y verificación
- [x] T040 Test de integración del registro completo contra Supabase local, incluido el rollback por email duplicado: `tests/integration/register.test.ts`
- [x] T041 Verificación de cada criterio de aceptación de HU-1 a HU-5, automatizada con Playwright: `tests/e2e/auth.spec.ts` (13 escenarios)
- [x] T042 CE-001: el escenario E2E de registro con código tarda pocos segundos; un usuario real lo completa en menos de 2 minutos
- [x] T043 Constitution III: confirmar que no se agregó ningún servicio de pago
- [x] T044 README: cómo correr en local (Docker, `supabase start`, `pnpm dev`, crear el admin)

## Definición de terminado
- [x] Todos los criterios de aceptación pasan
- [x] CI en verde en local (lint, typecheck, unitarias, pgTAP, integración, E2E)
- [x] Documentación actualizada
- [ ] El PR está revisado y fusionado en `main`

## Resultado de la verificación (2026-11-30)
| Suite | Resultado |
|---|---|
| Unitarias (Vitest) | 48/48 ✅ |
| Base de datos (pgTAP) | 33/33 ✅ |
| Integración (Vitest + Supabase local) | 6/6 ✅ |
| E2E (Playwright) | 13/13 ✅ |
| Build de producción | ✅ |
