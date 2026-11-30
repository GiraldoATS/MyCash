# MyCash 💸

App de finanzas personales que registra tus movimientos a partir de **comprobantes de pago enviados a un bot de Telegram** y los muestra en un **dashboard web** para administrar ingresos, gastos, presupuestos y metas. Cada persona tiene su propia cuenta individual.

> **Estado:** ✅ 001 (cuentas e invitaciones) · ✅ 002 (bot de Telegram) · ✅ 003 (lectura de comprobantes) · ✅ 004 (dashboard, movimientos y rediseño). Siguiente: 005, presupuestos y gastos fijos.

## Principios
- **Costo $0:** solo usa planes gratuitos, sin tarjeta de crédito y con límites fijos que se detienen en vez de cobrar.
- **Privacidad:** los datos financieros no se envían a proveedores que entrenen con ellos, las imágenes no se guardan y cada cuenta está aislada con Row Level Security.
- **Spec-Driven Development:** no se escribe código sin una especificación aprobada.

Ver [la constitución](.specify/memory/constitution.md).

## Stack
| Capa | Tecnología |
|---|---|
| Web + API | Next.js (App Router) + TypeScript en Vercel Hobby |
| Datos + Auth | Supabase Free (Postgres, Auth, RLS) |
| Bot | Telegram Bot API (webhook) |
| Lectura de comprobantes | Groq (modelo con visión), con respaldo de OCR local (Tesseract) y reglas para Bancolombia y Nequi |
| UI | Tailwind CSS, shadcn/ui, Recharts |

## Correr en local

**Requisitos:** Node 24+, pnpm 11+ y Docker Desktop encendido.

```bash
pnpm install
pnpm db:start                 # Supabase local en Docker; imprime las claves locales
cp .env.example .env.local    # pega PUBLISHABLE_KEY y SECRET_KEY, y genera AUTH_ATTEMPTS_SECRET
pnpm admin:bootstrap --email tu@correo.com --name "Tu Nombre"   # crea el admin inicial (una sola vez)
pnpm dev                      # http://127.0.0.1:3000
```

| Herramienta local | URL |
|---|---|
| App | http://127.0.0.1:3000 |
| Supabase Studio (base de datos) | http://127.0.0.1:54323 |
| Mailpit (correos de recuperación) | http://127.0.0.1:54324 |

### Bot de Telegram en local
No hace falta exponer tu PC a internet: un script lee los mensajes del bot (*long polling*) y los envía a la app local.

```bash
pnpm dev        # terminal 1
pnpm bot:dev    # terminal 2: escucha @tu_bot y reenvía a /api/telegram/webhook
```

Requiere en `.env.local`: `TELEGRAM_BOT_TOKEN` (de @BotFather), `TELEGRAM_WEBHOOK_SECRET` y `NEXT_PUBLIC_TELEGRAM_BOT_USERNAME`. En producción se usa `pnpm bot:set-webhook --url https://tu-app` (feature 009).

### Comprobantes (feature 003)
El bot lee capturas de Bancolombia y Nequi con **Groq** (si configuras `GROQ_API_KEY`) y, como respaldo, con **OCR local** (tesseract.js, gratis). Para probar la lectura con tus capturas de `samples/` (nunca se suben a GitHub):

```bash
pnpm receipts:check         # OCR + Groq si hay key
pnpm receipts:check --ocr   # solo OCR local
```

### Pruebas
| Comando | Qué prueba |
|---|---|
| `pnpm test` | Unitarias: códigos, contraseñas, límites de intentos, inactividad |
| `pnpm test:db` | Base de datos (pgTAP): RLS, invitaciones de un solo uso, tope de usuarios |
| `pnpm test:integration` | Registro completo contra Supabase local, incluida la carrera por un mismo código |
| `pnpm test:e2e` | Navegador real (Playwright): todos los criterios de aceptación de la spec 001 |
| `pnpm lint` · `pnpm typecheck` · `pnpm build` | Calidad y build |

La CI de GitHub Actions corre todo esto en cada Pull Request.

## Estructura
```
src/
  app/            rutas: (public) login, registro, recuperar, restablecer, privacidad
                         (private) dashboard, cuenta, admin/invitaciones
  features/       lógica por dominio (auth, invitations): actions, schemas, components
  lib/            supabase (clientes y proxy), auth (DAL, intentos), env, errores
  proxy.ts        protege rutas y cierra la sesión tras 30 días sin uso
supabase/
  migrations/     esquema, RLS y funciones
  tests/          pruebas pgTAP
scripts/          bootstrap del admin
tests/            unit, integration, e2e
```

## Metodología: Spec-Driven Development (GitHub Spec Kit)
```
.specify/
  memory/constitution.md   ← principios no negociables
  templates/               ← plantillas de spec, plan y tasks
specs/
  ROADMAP.md               ← orden de las features
  NNN-feature/
    spec.md                ← QUÉ y POR QUÉ (sin tecnología)
    plan.md                ← CÓMO (arquitectura, datos, contratos)
    tasks.md               ← pasos ejecutables y verificables
docs/
  adr/                     ← decisiones de arquitectura
  research/                ← investigación (límites gratuitos, proveedores)
  vision/                  ← brief inicial
```

Flujo por feature: **Spec → Clarificar → Plan → Tasks → Implementar → Verificar**, cada uno en su rama y con su Pull Request.

## Flujo de Git
- `main` siempre está estable y desplegable.
- Ramas: `docs/NNN-...`, `feat/NNN-...`, `fix/...`, `chore/...`.
- Commits con [Conventional Commits](https://www.conventionalcommits.org/): `feat(bot): ...`, `docs(spec): ...`.
- Todo cambio entra a `main` por Pull Request.

## Roadmap
Ver [specs/ROADMAP.md](specs/ROADMAP.md).

## Licencia
[MIT](LICENSE)
