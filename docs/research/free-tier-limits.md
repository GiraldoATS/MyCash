# Investigación: límites de los planes gratuitos

**Consultado:** 2026-11-29. Los límites cambian con el tiempo: hay que verificarlos de nuevo antes de cada despliegue.

| Servicio | Límite gratuito | Qué pasa al superarlo | Estado |
|---|---|---|---|
| **Supabase Free** | 500 MB de base de datos por proyecto, 2 proyectos activos, 1 GB de storage, 5 GB de egress, 50.000 usuarios activos al mes | Pausa automática tras **7 días sin actividad**. Sin tarjeta no hay cobros. | Fuentes de terceros coinciden; falta confirmar en supabase.com/pricing |
| **Groq Free** | Límites por organización y por modelo (requests por minuto, tokens por minuto, requests por día). Se ven en la consola. | Error HTTP 429 hasta que se reinicia la cuota (no cobra) | Hay que confirmar en console.groq.com el modelo de visión y sus límites |
| **Vercel Hobby** | Pendiente de verificar (invocaciones, duración de funciones, cron) | Pendiente | Se verifica en la spec de despliegue |
| **Telegram Bot API** | Gratis | Hay límites de mensajes por segundo | Ok |

## Implicaciones de diseño
- Se necesita un ping diario a Supabase (GitHub Actions) para que el proyecto no se pause.
- El manejo de errores 429 de Groq debe activar el respaldo de OCR.
- No se guardan imágenes, para no consumir storage.

## Fuentes
- https://ai.google.dev/gemini-api/docs/rate-limits
- https://ai.google.dev/gemini-api/terms-archive/terms_05_14_24
- https://supabase.com/kb/faqs/platform/free-project-pausing
- https://supabase.com/pricing
- https://community.groq.com/t/what-are-the-rate-limits-for-the-groq-api-for-the-free-and-dev-tier-plans/42
- https://www.developersdigest.tech/models/free-api/groq
