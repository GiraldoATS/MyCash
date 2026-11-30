# Tasks: 004 Movimientos, dashboard y rediseño

**Spec:** [spec.md](./spec.md) · Rama `feat/004-dashboard`

## Plan resumido
- **Datos:** sin migraciones. Se usan `transactions` y RLS de la 002 y 003. Consultas con la sesión del usuario (`src/features/transactions/queries.ts`); agregaciones puras en `summary.ts`.
- **UI:** app shell con menú lateral y barra inferior (`components/app-shell/nav.tsx`); dashboard con tarjetas y gráficas (shadcn chart + Recharts 3); movimientos con filtros en la URL, diálogos de crear y editar, eliminar, ver comprobante y CSV.
- **Gráficas (guía dataviz):** forma según el trabajo (titulares como tarjetas, categorías como barras horizontales de un solo tono con etiqueta, tendencia como barras agrupadas); paleta validada con `validate_palette.js` (azul `#257de0`/`#338ced` = ingresos, naranja `#f47230`/`#e76624` = gastos; el naranja claro está bajo 3:1, compensado con leyenda, valores visibles y la tabla de movimientos).
- **Comprobante:** `/api/receipts/[id]` trae la imagen de Telegram en el momento (`private, no-store`); el token nunca llega al navegador.

## Tareas
- [x] T001 Componentes shadcn: chart, select, sheet, skeleton, tabs, popover, textarea
- [x] T010 Tests unitarios: totales, tasa de ahorro, variación, gasto diario, categorías con "Otras", tendencia, meses, validación del formulario (`tests/unit/summary.test.ts`)
- [x] T020 App shell responsive (HU-1)
- [x] T021 Dashboard: selector de mes, tarjetas, gráficas, últimos movimientos, estados vacíos (HU-2)
- [x] T022 Movimientos: filtros en la URL, totales del filtro, paginación de 25 (HU-3)
- [x] T023 Crear, editar y eliminar; ver comprobante (HU-4)
- [x] T024 Exportar CSV con separador `;`, BOM y protección contra inyección de fórmulas (HU-5)
- [x] T030 E2E: CE-001 (crear, editar, filtrar, exportar, eliminar) y CE-002 (aislamiento) (`tests/e2e/movements.spec.ts`)
- [x] T031 Revisión visual con capturas (claro, oscuro y celular)

## Resultado (2026-11-30)
| Suite | Resultado |
|---|---|
| Unitarias | 190/190 ✅ |
| pgTAP | 67/67 ✅ |
| Integración | 28/28 ✅ |
| E2E | 19/19 ✅ |
| Build | ✅ |

**Bug encontrado por las E2E:** el diálogo de edición dentro del menú desplegable bloqueaba la página al cerrarse. Se sacó del menú.
