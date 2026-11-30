> **Nota (2026-11-29):** este es el brief inicial, conservado como referencia histórica. Las decisiones vigentes están en la [constitución](../../.specify/memory/constitution.md) y en los ADR. Por ejemplo, se eligió Groq en lugar de Gemini ([ADR 0001](../adr/0001-ai-provider-groq.md)) y COP como única moneda.

# Prompt maestro – MyCash

> Copia todo lo que está debajo de la línea y pégalo en Claude Code (o en la IA que uses) dentro de la carpeta del proyecto.

---

## Rol
Actúa como un ingeniero full-stack senior y diseñador de producto. Vas a construir conmigo **MyCash**, una app de finanzas personales profesional, **100 % gratuita de operar**. Trabaja por fases, y al terminar cada fase muéstrame qué hiciste, cómo probarlo y espera mi confirmación antes de seguir.

## Objetivo del producto
1. El usuario envía **comprobantes de pago** (capturas de Nequi, Daviplata, Bancolombia, PSE, facturas, etc.) o mensajes de texto a un **bot de Telegram**.
2. El sistema **extrae automáticamente** los datos del comprobante: monto, fecha, comercio/destinatario, tipo (gasto / ingreso / transferencia), medio de pago y una categoría sugerida.
3. El bot **confirma** lo detectado con botones inline (✅ Guardar / ✏️ Corregir categoría / ❌ Descartar).
4. Todo se refleja en un **dashboard web** dinámico donde el usuario administra su dinero.
5. Cualquier persona a la que le comparta el bot puede usarlo, con **límites de uso** para no salir del plan gratuito.
6. Tiene **login** y permite crear un **espacio familiar** compartido.

## Restricción crítica: costo $0
- Ningún servicio debe poder generar una factura. Usa solo planes gratuitos que **no requieran tarjeta de crédito** o que tengan límites duros (se detienen en vez de cobrar).
- Antes de elegir cada servicio, indícame su límite gratuito actual y qué pasa si se supera.
- Diseña la app para minimizar consumo: no guardar imágenes pesadas, cachear, paginar, comprimir.

## Stack propuesto (todo con plan gratuito)
| Pieza | Servicio | Motivo |
|---|---|---|
| Frontend + API | **Next.js (App Router) + TypeScript** desplegado en **Vercel Hobby** | Gratis, límites duros, sin tarjeta |
| Base de datos + Auth + Storage | **Supabase Free** (Postgres, Auth, Row Level Security) | 500 MB DB, auth incluida, sin tarjeta |
| Bot | **Telegram Bot API** con webhook hacia una ruta API de Next.js (`/api/telegram`) | Gratis e ilimitado |
| Lectura de comprobantes (IA visión) | **Google Gemini API – free tier** (modelo Flash) sin facturación activada; fallback **Tesseract.js** (OCR local) si se agota la cuota | Extrae datos estructurados en JSON |
| UI | **Tailwind CSS + shadcn/ui + Recharts**, modo claro/oscuro, responsive (mobile first) | Look profesional |
| Validación | **Zod** | Validar el JSON que devuelve la IA |
| Tareas programadas | **Vercel Cron** (plan Hobby) o **GitHub Actions** gratis | Resúmenes y alertas |

Notas:
- Supabase Free pausa el proyecto tras ~7 días sin actividad: crea un cron gratuito (GitHub Actions) que haga un ping diario.
- **No guardes las imágenes**: guarda solo el `file_id` de Telegram (se puede volver a descargar del servidor de Telegram) y los datos extraídos.
- Todos los secretos en variables de entorno; incluye un `.env.example`.

## Funcionalidades

### Bot de Telegram
- `/start` → bienvenida y **vinculación de cuenta** con un código de un solo uso generado en la web (o registro rápido si no tiene cuenta).
- Enviar foto/PDF de comprobante → extracción con IA → confirmación con botones.
- Registro por texto natural: `gasté 25000 en almuerzo`, `me pagaron 2.500.000 de salario`.
- `/resumen` (mes actual), `/hoy`, `/presupuesto`, `/meta`, `/limite` (cuánto uso le queda), `/ayuda`.
- Alertas: "Llevas el 80 % de tu presupuesto de Comida".
- Resumen automático semanal y mensual.
- Detección de **duplicados** (mismo monto, fecha y comercio).

### Dashboard web
- **Inicio**: saldo del mes (ingresos − gastos), gasto del día/semana/mes, comparación con el mes anterior, tasa de ahorro.
- **Gráficas**: gastos por categoría (dona), evolución diaria/mensual (líneas), ingresos vs gastos (barras), top comercios.
- **Movimientos**: tabla con filtros (fecha, categoría, tipo, medio de pago), búsqueda, edición, eliminación, ver comprobante original, exportar a CSV.
- **Presupuestos**: método 50/30/20 sugerido (necesidades / gustos / ahorro) editable, presupuesto por categoría con barras de progreso.
- **Ingresos**: salario y otros ingresos fijos o variables, día de pago.
- **Gastos fijos y suscripciones**: arriendo, servicios, celular, streaming; recordatorio antes del vencimiento.
- **Metas de ahorro**: nombre, monto objetivo, fecha, progreso, aporte mensual sugerido.
- **Deudas** (opcional): tarjetas/créditos, saldo, cuota, plan bola de nieve.
- **Insights**: mensajes automáticos tipo "Este mes gastaste 30 % más en domicilios".
- **Categorías** personalizables con ícono y color.
- Moneda configurable (por defecto COP) y zona horaria `America/Bogota`.

### Usuarios y familia
- Login con email + contraseña y/o magic link (Supabase Auth); opcional Google OAuth.
- **Espacios (workspaces)**: cada usuario tiene un espacio personal y puede crear un espacio "Familia" e invitar miembros por enlace.
- Roles: `owner`, `admin`, `member`, `viewer`.
- Cada movimiento pertenece a un espacio; el usuario elige en el bot a qué espacio se registra (por defecto el personal).
- Seguridad con **Row Level Security** en todas las tablas: nadie ve datos de otro espacio.

### Límites para mantenerlo gratis
- Acceso por **código de invitación** (yo los genero desde un panel admin) y tope máximo de usuarios (configurable, ej. 50).
- Por usuario: **máx. 15 comprobantes con IA por día y 200 por mes**; registros por texto ilimitados (no gastan IA).
- Límite global diario de llamadas a la IA por debajo de la cuota gratuita; si se alcanza, usar OCR local o pedir registro manual.
- Rate limiting en el webhook (anti-spam) y tamaño máximo de archivo.
- Panel **admin** para mí: usuarios, uso de IA por día, bloquear usuarios, ajustar límites.

## Modelo de datos (mínimo)
`profiles`, `workspaces`, `workspace_members`, `telegram_links`, `categories`, `transactions` (monto, tipo, fecha, comercio, categoría, medio de pago, `telegram_file_id`, `raw_ai_json`, `confidence`, `source`: foto/texto/web), `budgets`, `recurring_items`, `savings_goals`, `invitations`, `usage_counters`. Incluye migraciones SQL, índices y políticas RLS.

## Requisitos de calidad
- Código limpio en TypeScript estricto, estructura por features, componentes reutilizables.
- Manejo de errores claro en bot y web; mensajes en español.
- Prompt de extracción de la IA documentado, con salida JSON validada con Zod y nivel de confianza; si la confianza es baja, el bot pide confirmación.
- Tests básicos de la lógica de extracción y de límites.
- README con: arquitectura, cómo crear el bot con BotFather, crear proyecto en Supabase, obtener API key de Gemini sin facturación, desplegar en Vercel, registrar el webhook y verificar que nada genera cobros.

## Fases de trabajo
1. **Fase 0 – Plan**: confirma stack, límites gratuitos actuales de cada servicio, diagrama de arquitectura y esquema de BD.
2. **Fase 1 – MVP**: auth, BD con RLS, bot que recibe foto → IA → guarda; dashboard con resumen y lista de movimientos.
3. **Fase 2 – Administración**: presupuestos, ingresos, gastos fijos, metas, categorías, gráficas completas.
4. **Fase 3 – Familia y límites**: workspaces, invitaciones, roles, códigos de acceso, contadores de uso, panel admin.
5. **Fase 4 – Inteligencia y pulido**: alertas, resúmenes automáticos, insights, exportar CSV, PWA instalable, modo oscuro.
6. **Fase 5 – Despliegue**: Vercel + Supabase + webhook, cron de ping, checklist de costo $0.

Empieza por la **Fase 0** y hazme las preguntas que necesites antes de escribir código.
