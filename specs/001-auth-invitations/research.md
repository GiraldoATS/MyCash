# Research: 001 Autenticación e invitaciones

**Fecha:** 2026-11-30

## R1. Versiones del stack (npm, 2026-11-30)
| Paquete | Versión |
|---|---|
| next | 16.4.6 |
| @supabase/supabase-js | 2.119.2 |
| @supabase/ssr | 0.12.7 |
| tailwindcss | 4.3.5 |
| zod | 4.6.7 |
| vitest | 5.1.2 |

Entorno local: Node 24.14, pnpm 11, Docker 29.4 (necesario para Supabase local).

## R2. Correos de Supabase Auth
- El proveedor de correo incluido envía **2 correos por hora en todo el proyecto**, en cualquier plan.
- Con SMTP propio el límite inicial sube a 30 por hora y es configurable.
- **Decisión:** como el único correo es la recuperación de contraseña y hay como máximo 20 usuarios, se usa el proveedor incluido. Si se queda corto, se conecta un SMTP gratuito (por ejemplo, Brevo) sin cambiar código.
- **Riesgo:** una fuente de terceros de junio de 2026 dice que los proyectos nuevos del plan Free con el correo incluido no pueden editar las plantillas. Esto se verifica al crear el proyecto en la nube (feature 009).

## R3. Sesión de 30 días por inactividad
- El *inactivity timeout* de Supabase Auth requiere un plan de pago.
- **Decisión:** se implementa en la app. El `proxy.ts` de Next.js 16 mantiene una cookie `mc_last_active`; si pasaron más de 30 días, cierra la sesión.

## R4. Bloquear el registro público
- La clave publicable de Supabase es pública. Si el registro público está activo, cualquiera podría crear cuentas saltándose el código.
- **Decisión:** `enable_signup = false` en Supabase. Las cuentas se crean **solo desde el servidor** con la Admin API (clave secreta), después de validar el código.

## R5. Límite de intentos (fuerza bruta)
- Supabase Auth trae límites por IP propios.
- **Decisión:** se suma un control en la app (tabla `auth_attempts`): 5 intentos fallidos de login por email en 15 minutos, y 10 códigos inválidos por IP en 15 minutos.
- **Riesgo aceptado:** alguien que llame directo a la API de Supabase Auth solo está frenado por los límites de Supabase. Mitigación futura gratuita: CAPTCHA con Cloudflare Turnstile.

## R6. Vercel Hobby (referencia para la feature 009)
Funciones de hasta 300 s; cron limitado (una vez al día según la página clásica, cada 15 minutos según la nueva página *Schedules*, en beta); solo uso no comercial. No afecta a la 001.

## Fuentes
- https://supabase.com/docs/guides/auth/rate-limits
- https://supabase.com/docs/guides/auth/auth-smtp
- https://supabase.com/docs/guides/auth/sessions
- https://vercel.com/docs/plans/hobby
- https://vercel.com/docs/cron-jobs/usage-and-pricing

## R7. Hallazgos durante la implementación (2026-11-30)
- **Next.js 16** trae `cacheComponents: true` por defecto. Se desactivó: todas las pantallas son privadas y por usuario, así que renderizar en cada petición es más simple y seguro.
- **Supabase CLI 3.4** usa `supabase/config.jsonc` (ya no `config.toml`) y entrega claves `sb_publishable_…` y `sb_secret_…`.
- **Redirecciones:** `request.nextUrl` puede devolver otro host (`localhost` en vez de `127.0.0.1`), y así se pierden las cookies de sesión. Las redirecciones se construyen con el header `Host` (`src/lib/request-url.ts`). Lo detectó la prueba E2E de recuperación de contraseña.
- **Política de contraseñas:** Supabase `letters_digits` exige letras A–Z, así que la regla local usa `[A-Za-z]` para coincidir.
- **Correo de recuperación:** el flujo PKCE genera un `token_hash` con prefijo `pkce_`, que `verifyOtp` acepta. Verificado de punta a punta con Mailpit.
