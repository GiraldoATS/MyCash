# Plan: 001 Autenticación e invitaciones

**Spec:** [spec.md](./spec.md) · **Estado:** ✅ Aprobado (2026-11-30) · **Fecha:** 2026-11-30
**Anexos:** [research.md](./research.md) · [data-model.md](./data-model.md)

## 1. Resumen técnico
Una sola app **Next.js 16 (App Router, TypeScript strict)** en la raíz del repo, con **Supabase** para la base de datos y el login. El registro público de Supabase queda **desactivado**: las cuentas se crean solo desde el servidor (Server Actions) después de validar el código de invitación con funciones de Postgres atómicas. Todo se desarrolla y prueba **en local** con Supabase CLI y Docker. En esta feature no se crean cuentas en la nube.

## 2. Constitution Check
| Principio | ¿Cumple? | Nota |
|---|---|---|
| I. Spec primero | ✅ | Spec 001 aprobada el 2026-11-30 |
| II. Cero suposiciones | ✅ | Sin dudas abiertas. Una pregunta de contenido para la política de privacidad (§10) no bloquea el diseño. |
| III. Costo cero | ✅ | Supabase local (Docker) y Free; correo incluido (2 por hora, suficiente para recuperar contraseñas); GitHub Actions gratis en repos públicos |
| IV. Privacidad y seguridad | ✅ | RLS en todas las tablas; registro público apagado; clave secreta solo en el servidor; intentos guardados como hash |
| V. Proveedores intercambiables | ✅ | El acceso a Supabase está concentrado en `src/lib/supabase/*` |
| VI. Calidad | ✅ | TS strict, Zod en todas las entradas, Vitest y pgTAP |
| VII. Producto | ✅ | Solo email y contraseña, solo en la web, código obligatorio, cuentas individuales |
| VIII. Idioma | ✅ | Interfaz en español; código en inglés |

## 3. Arquitectura
```
Navegador ──► Next.js (Vercel en la feature 009; local por ahora)
               ├─ proxy.ts ─────────── refresca la sesión, protege rutas, cierra sesión tras 30 días sin uso
               ├─ Server Actions ────┬─ supabase (publishable key + cookies) → login, logout, recuperación
               │                     └─ supabase admin (secret key)          → createUser, deleteUser, RPC
               └─ Páginas (RSC)  ───── leen datos con la sesión del usuario (RLS)
                                   │
                              Supabase: Auth (signup OFF) + Postgres (RLS + funciones)
```

### Flujo de registro (`registerWithInvitation`)
1. Validar con Zod: nombre, email, contraseña (política RF-006), código normalizado y casilla de privacidad.
2. Revisar el límite por IP para códigos inválidos.
3. Llamar `reserve_invitation(code)`. Si falla, devolver *Código inválido o vencido* o *Cupo lleno* y registrar el intento.
4. `auth.admin.createUser({ email, password, email_confirm: true })`. Si falla (por ejemplo, el email ya existe), `release_invitation` y devolver error: **el código no se consume**.
5. `complete_registration(...)`. Si falla, `deleteUser` y `release_invitation`.
6. `signInWithPassword` para crear la sesión y redirigir a `/dashboard`.

### Recuperación de contraseña
`resetPasswordForEmail` → enlace a `/auth/confirm` (verifica el token tipo `recovery`, vigencia de 1 h en `config.toml`) → `/restablecer` → `updateUser({ password })`. La respuesta siempre dice lo mismo, para no revelar qué emails existen.

### Inactividad de 30 días
`proxy.ts` mantiene la cookie httpOnly `mc_last_active`, actualizada como máximo una vez cada 24 horas. Si hay sesión y la cookie tiene más de 30 días, hace `signOut` y redirige a `/login`.

## 4. Modelo de datos
Ver [data-model.md](./data-model.md).

## 5. Contratos (Server Actions)
| Acción | Entrada | Errores posibles |
|---|---|---|
| `registerWithInvitation` | fullName, email, password, code, acceptPrivacy | `invalid_code`, `capacity_full`, `email_taken`, `rate_limited`, `validation` |
| `login` | email, password | `invalid_credentials`, `rate_limited` |
| `logout` | — | — |
| `requestPasswordReset` | email | (siempre ok; `rate_limited` se muestra como mensaje genérico) |
| `resetPassword` | password (sesión de recuperación) | `invalid_link`, `validation` |
| `updateProfile` | fullName | `validation` |
| `changePassword` | currentPassword, newPassword | `invalid_credentials`, `validation` |
| `deleteAccount` | password | `invalid_credentials`, `last_admin` |
| `createInvitation` (admin) | note? | `forbidden`, `no_seats` |
| `revokeInvitation` (admin) | id | `forbidden`, `not_revocable` |

Todas devuelven `{ ok: true, data } | { ok: false, error, fieldErrors? }`, y los mensajes en español se toman de un diccionario central.

## 6. Estructura de archivos
```
├── src/
│   ├── app/
│   │   ├── (public)/login, registro, recuperar, restablecer, privacidad
│   │   ├── (private)/dashboard, cuenta, admin/invitaciones
│   │   ├── auth/confirm/route.ts
│   │   └── layout.tsx, globals.css
│   ├── features/
│   │   ├── auth/         actions.ts, schemas.ts, password-policy.ts, components/
│   │   └── invitations/  actions.ts, schemas.ts, code.ts, components/
│   ├── lib/
│   │   ├── supabase/     server.ts, browser.ts, admin.ts, proxy.ts
│   │   ├── rate-limit.ts, session-inactivity.ts, errors.ts, env.ts
│   ├── components/ui/    (shadcn/ui)
│   └── proxy.ts
├── supabase/
│   ├── config.toml       (enable_signup=false, otp_expiry=3600)
│   ├── migrations/       0001_auth_invitations.sql
│   ├── tests/            *.test.sql (pgTAP)
│   └── seed.sql
├── scripts/bootstrap-admin.mts   (crea el admin inicial por configuración, RF-011)
├── tests/unit/
├── .github/workflows/ci.yml
└── .env.example
```

## 7. Estrategia de pruebas
| Nivel | Herramienta | Cubre |
|---|---|---|
| Unitarias | Vitest | Generar y normalizar códigos, política de contraseñas, esquemas Zod, límite de intentos, lógica de inactividad |
| Base de datos | pgTAP (`supabase test db`) | **CE-002** (un usuario no ve ni modifica datos de otro), **CE-003** (código de un solo uso, vencido, revocado), **CE-004** (tope de 20), los no-admin no ejecutan funciones de admin, cascada al borrar la cuenta |
| Integración | Vitest + Supabase local | El flujo de registro completo, incluido el rollback cuando el email ya existe |
| Manual | Checklist en `tasks.md` | Cada criterio de aceptación de HU-1 a HU-5 y CE-001 (menos de 2 minutos) |
| CI | GitHub Actions | lint, typecheck, unitarias y `supabase test db` en cada PR |

## 8. Riesgos y mitigaciones
| Riesgo | Mitigación |
|---|---|
| Solo 2 correos por hora con el proveedor incluido | Suficiente para 20 usuarios; plan B: SMTP gratuito (Brevo) |
| No poder editar las plantillas de correo en el plan Free | Usar el flujo PKCE con la plantilla por defecto; si el enlace se abre en otro navegador, mostrar "pide otro enlace" |
| Alguien llama directo a la API de Auth para probar contraseñas | Límites propios de Supabase; más adelante, CAPTCHA con Cloudflare Turnstile (gratis) |
| Carrera al usar el mismo código | Lock (advisory) + cambio de estado atómico en `reserve_invitation` |
| Docker pesado en Windows | Solo hace falta en desarrollo y en CI |

## 9. Decisiones (ADR)
- [ADR 0002: Registro solo desde el servidor con el registro público de Supabase desactivado](../../docs/adr/0002-server-side-signup.md)

## 10. Pendiente de contenido (no bloquea)
Página `/privacidad` (Ley 1581): el **nombre** y el **email de contacto** del responsable se configuran con `NEXT_PUBLIC_PRIVACY_CONTROLLER_NAME` y `NEXT_PUBLIC_PRIVACY_CONTACT_EMAIL`. Falta que el dueño del producto los defina antes del despliegue (feature 009).
