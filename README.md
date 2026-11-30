# MyCash 💸

App de finanzas personales que registra tus movimientos a partir de **comprobantes de pago enviados a un bot de Telegram** y los muestra en un **dashboard web** para administrar ingresos, gastos, presupuestos y metas. Cada persona tiene su propia cuenta individual.

> **Estado:** Feature 001 (autenticación e invitaciones) en especificación. Todavía no hay código de la aplicación.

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
