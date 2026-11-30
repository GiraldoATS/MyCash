# Tasks: 001 Autenticación e invitaciones

**Plan:** [plan.md](./plan.md) · Rama `feat/001-auth-invitations`

> `[P]` indica que la tarea se puede hacer en paralelo con otras. Cada tarea termina en un commit (Conventional Commits).

## Fase 1: Preparación
- [ ] T001 Crear la app Next.js 16 con TypeScript strict, pnpm, ESLint y alias `@/` en la raíz del repo: `package.json`, `tsconfig.json`
- [ ] T002 [P] Instalar Tailwind v4 y shadcn/ui (button, input, label, card, form, sonner, dialog, table, badge): `src/components/ui/`
- [ ] T003 [P] Configurar Vitest: `vitest.config.ts`, `tests/unit/`
- [ ] T004 Inicializar Supabase CLI (`supabase init`) y configurar `enable_signup=false`, `otp_expiry=3600`, `site_url`: `supabase/config.toml`
- [ ] T005 [P] Validar las variables de entorno con Zod: `src/lib/env.ts`, `.env.example`
- [ ] T006 [P] CI en GitHub Actions (lint, typecheck, unitarias, `supabase test db`): `.github/workflows/ci.yml`

## Fase 2: Pruebas primero (deben fallar antes de implementar)
- [ ] T010 [P] Tests unitarios de generación y normalización de códigos: `tests/unit/invitation-code.test.ts`
- [ ] T011 [P] Tests unitarios de la política de contraseñas y los esquemas Zod: `tests/unit/auth-schemas.test.ts`
- [ ] T012 [P] Tests unitarios del límite de intentos y la inactividad: `tests/unit/rate-limit.test.ts`, `tests/unit/session-inactivity.test.ts`
- [ ] T013 Tests pgTAP de RLS, aislamiento entre usuarios (**CE-002**) y permisos de columna: `supabase/tests/rls.test.sql`
- [ ] T014 Tests pgTAP de invitaciones: un solo uso, vencida, revocada, reserva expirada (**CE-003**), tope de 20 y `no_seats` (**CE-004**), funciones de admin negadas a usuarios: `supabase/tests/invitations.test.sql`

## Fase 3: Implementación
- [ ] T020 Migración con tablas, RLS, grants, funciones y triggers: `supabase/migrations/0001_auth_invitations.sql` (hace pasar T013 y T014)
- [ ] T021 [P] Clientes de Supabase (servidor, navegador, admin) y `proxy.ts` con protección de rutas e inactividad: `src/lib/supabase/*`, `src/proxy.ts`
- [ ] T022 [P] Lógica de dominio: `code.ts`, `password-policy.ts`, `rate-limit.ts`, `session-inactivity.ts`, `errors.ts` (hace pasar T010 a T012)
- [ ] T023 Server Action `registerWithInvitation` con compensación (HU-1)
- [ ] T024 Página `/registro` con checklist de contraseña en vivo y aceptación de la política (HU-1)
- [ ] T025 Acciones `login` y `logout`, página `/login` (HU-2)
- [ ] T026 Recuperación: `requestPasswordReset`, `/recuperar`, `/auth/confirm`, `/restablecer` (HU-3)
- [ ] T027 Administración de invitaciones: acciones y página `/admin/invitaciones` (generar, copiar, nota, lista con estados, revocar) (HU-4)
- [ ] T028 Página `/cuenta`: editar nombre, cambiar contraseña, eliminar cuenta (HU-5)
- [ ] T029 Página `/dashboard` provisional (saludo y enlace a cuenta), layout privado con menú
- [ ] T030 [P] Página `/privacidad` (Ley 1581): **necesita el nombre y el email de contacto del responsable**
- [ ] T031 Script `scripts/bootstrap-admin.ts` y documentación (RF-011)

## Fase 4: Integración y verificación
- [ ] T040 Test de integración del registro completo contra Supabase local, incluido el rollback por email duplicado: `tests/integration/register.test.ts`
- [ ] T041 Verificación manual de cada criterio de aceptación de HU-1 a HU-5 (checklist en el PR)
- [ ] T042 Medir CE-001: registro con código en menos de 2 minutos
- [ ] T043 Constitution III: confirmar que no se agregó ningún servicio de pago
- [ ] T044 README: cómo correr en local (Docker, `supabase start`, `pnpm dev`, crear el admin)

## Definición de terminado
- [ ] Todos los criterios de aceptación pasan
- [ ] CI en verde (lint, typecheck, unitarias, pgTAP, integración)
- [ ] Documentación actualizada
- [ ] El PR está revisado y fusionado en `main`
