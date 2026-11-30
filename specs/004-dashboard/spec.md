# Spec: 004 Movimientos, dashboard y rediseño del front

**Rama:** `feat/004-dashboard` · **Estado:** ✅ Aprobada (2026-11-30, por delegación del dueño del producto: "organízame ese front") · **Depende de:** 002, 003

## 1. Contexto y objetivo
Ya se registran movimientos desde Telegram. Ahora la web debe **mostrarlos y permitir administrarlos** con un diseño profesional: navegación clara, un resumen del mes que se entienda de un vistazo y una lista completa para buscar, corregir y exportar.

## 2. Historias de usuario

### HU-1: Navegación de la app (P1)
1. En escritorio, un **menú lateral** fijo con Inicio, Movimientos, Mi cuenta e Invitaciones (solo admin), además de mi nombre y Cerrar sesión.
2. En celular, una **barra inferior** con las mismas secciones principales.
3. La sección actual se ve resaltada.

### HU-2: Resumen del mes (P1)
1. Un **selector de mes** (← noviembre 2026 →), que no avanza más allá del mes actual.
2. **Tarjetas**: Ingresos, Gastos, Balance y Tasa de ahorro (balance ÷ ingresos), con la variación de los gastos frente al mes anterior.
3. **Gasto por día** del mes (columnas, con el valor al pasar el mouse o tocar).
4. **Gastos por categoría** (barras horizontales ordenadas; máximo 6 más "Otras").
5. **Últimos 6 meses**: ingresos frente a gastos (barras agrupadas con leyenda).
6. **Últimos movimientos** (5) con un enlace a la lista completa.
7. Si no tengo movimientos, veo un estado vacío que me explica cómo registrar el primero (Telegram o manual).
8. La tarjeta de Telegram aparece destacada solo si **no** estoy vinculado.

### HU-3: Lista de movimientos (P1)
1. Una tabla (o tarjetas en celular) con fecha, descripción, categoría, tipo, monto y origen (texto, foto o web).
2. Filtros: mes, tipo (todos, gastos, ingresos), categoría y búsqueda por descripción. Los filtros quedan en la URL, así que se pueden compartir y sobreviven a recargar la página.
3. 25 por página, ordenados del más reciente al más antiguo.
4. Totales del filtro actual (ingresos, gastos y balance).

### HU-4: Administrar movimientos (P1)
1. **Nuevo movimiento** manual: tipo, monto, fecha, descripción y categoría (origen: web).
2. **Editar** cualquier campo de un movimiento propio.
3. **Eliminar**, con confirmación.
4. **Ver comprobante**: si el movimiento vino de una foto, se abre la imagen, que se trae de Telegram en el momento (no se guarda).

### HU-5: Exportar (P2)
1. **Exportar CSV** del filtro actual (fecha, tipo, categoría, descripción, monto y origen), listo para abrir en Excel.

## 3. Casos borde
- Mes sin datos → las gráficas muestran un estado vacío, no ejes en blanco.
- Ingresos en $0 → la tasa de ahorro muestra "—".
- Comprobante cuyo archivo ya no existe en Telegram → mensaje "No se pudo cargar el comprobante".
- Montos negativos, $0 o fuera de rango → error de validación.
- Intentar editar o ver un movimiento ajeno (manipulando la URL) → 404.

## 4. Requisitos
- **RF-001**: Todo se lee y escribe con la sesión del usuario (RLS): cada persona solo ve lo suyo.
- **RF-002**: Las validaciones de la web son las mismas que las del bot (monto entre 1 y 999.999.999, descripción de 1 a 200 caracteres, categoría del tipo correcto).
- **RF-003**: La imagen del comprobante se sirve a través de la app (el token del bot nunca llega al navegador) y no se almacena.
- **RNF-001**: Responsive (primero celular), modo claro y oscuro, accesible (los gráficos tienen tooltip, leyenda y una alternativa en tabla: la lista de movimientos).
- **RNF-002 (Costo $0)**: Sin servicios nuevos; los cálculos se hacen en el servidor de la app.
- **RNF-003**: Colores de gráficas validados para daltonismo (azul = ingresos, naranja = gastos).

## 5. Fuera de alcance
Presupuestos y metas (005 y 006), categorías personalizadas (005), importar extractos y adjuntar comprobantes desde la web.

## 6. Criterios de éxito
- **CE-001**: Pruebas E2E: crear, editar, filtrar, exportar y eliminar un movimiento desde la web.
- **CE-002**: Las pruebas confirman que no se puede editar, eliminar ni ver el comprobante de un movimiento ajeno.
- **CE-003**: Los cálculos del resumen (totales, tasa de ahorro, agrupación por día y categoría) tienen pruebas unitarias.

## 7. Decisiones a criterio de Claude
1. Menú lateral en escritorio y barra inferior en celular.
2. Las gráficas usan la paleta validada de la guía de visualización: azul para ingresos, naranja para gastos, y barras de un solo tono por categoría (no 15 colores).
3. Máximo 6 categorías en la gráfica, más "Otras".
4. 25 movimientos por página.
