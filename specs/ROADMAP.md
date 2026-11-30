# Roadmap de MyCash

Cada feature tiene su carpeta `specs/NNN-nombre/` con `spec.md`, `plan.md` y `tasks.md`, y se desarrolla en su propia rama.

| # | Feature | Objetivo | Depende de | Estado |
|---|---|---|---|---|
| 000 | Constitución y fundamentos | Principios, plantillas, flujo de trabajo | — | ✅ Hecho |
| 001 | Autenticación e invitaciones | Registro en la web con código de invitación, login con email y contraseña, recuperación de contraseña, gestión básica de códigos por el admin | 000 | En spec |
| 002 | Vinculación y núcleo del bot | Vincular la cuenta de Telegram con la web, comandos base, registro por texto | 001 | Pendiente |
| 003 | Lectura de comprobantes | Foto → Groq → OCR de respaldo → confirmación con botones; Bancolombia y Nequi | 002 | Pendiente (necesita ejemplos en `samples/`) |
| 004 | Movimientos y dashboard | Lista con filtros, edición, gráficas, resumen del mes | 001 | Pendiente |
| 005 | Administración del dinero | Ingresos, gastos fijos, presupuestos (50/30/20), categorías | 004 | Pendiente |
| 006 | Metas de ahorro | Metas con progreso y aporte sugerido | 005 | Pendiente |
| 007 | Alertas y resúmenes | Alertas de presupuesto, resúmenes semanal y mensual por el bot | 003, 005 | Pendiente |
| 008 | Límites de uso y panel admin | Contadores, topes, gestión de usuarios e invitaciones | 001, 003 | Pendiente |
| 009 | Despliegue con costo cero | Vercel, Supabase, webhook, ping anti-pausa, checklist sin costos | Todas | Pendiente |

> El orden es una propuesta y se puede ajustar. El MVP comprende las features 001 a 004.
