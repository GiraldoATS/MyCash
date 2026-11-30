# Constitución de MyCash

**Versión:** 1.1.0 · **Ratificada:** 2026-11-29 · **Última enmienda:** 2026-11-30

Esta constitución define los principios **no negociables** del proyecto. Toda spec, plan, tarea y línea de código debe cumplirlos. Si algo los contradice, gana la constitución; para cambiarla se necesita una enmienda (ver el final del documento).

---

## I. Spec primero (Spec-Driven Development)
- No se escribe código de producción sin una `spec.md` **aprobada por el dueño del producto** (Brayan).
- Orden obligatorio por feature: `spec.md` → clarificación → `plan.md` → `tasks.md` → implementación → verificación.
- La spec describe **qué** y **por qué**, sin tecnología. El plan describe **cómo**.
- Si el código y la spec divergen, se corrige primero la spec y después el código.

## II. Cero suposiciones
- Toda ambigüedad se marca en la spec como `[NEEDS CLARIFICATION: pregunta]` y se le pregunta al dueño del producto.
- Una spec con marcas `[NEEDS CLARIFICATION]` abiertas **no puede pasar a plan**.
- Las decisiones tomadas se registran con su fecha en la sección *Clarificaciones* de la spec, o en un ADR si son de arquitectura.

## III. Costo cero (no negociable)
- Solo se usan servicios con plan gratuito que **no requieran tarjeta de crédito** o cuyo plan gratuito tenga **límites fijos que bloqueen en vez de cobrar**.
- Ningún servicio puede tener facturación activada.
- Cada servicio nuevo requiere documentar en `docs/research/` su límite gratuito actual, qué pasa al superarlo y la fuente consultada.
- El diseño minimiza el consumo: no se almacenan imágenes, las consultas se paginan y se agregan en la base de datos.
- Límites de uso iniciales (configurables desde el panel admin):
  - Máximo **20 usuarios** registrados.
  - Por usuario: **15 comprobantes al día** y **200 al mes** procesados con IA o OCR.
  - Registros escritos a mano: sin límite, salvo el anti-spam.
  - Un tope global diario por debajo de la cuota gratuita del proveedor de IA.

## IV. Privacidad y seguridad de datos financieros
- Los datos financieros **no se envían a proveedores que los usen para entrenar** modelos. El proveedor de IA vigente es Groq, con retención de datos desactivada cuando sea posible.
- **No se almacenan imágenes de comprobantes.** Solo se guarda el `file_id` de Telegram y los datos extraídos.
- **Row Level Security** está activo en todas las tablas: un usuario solo ve y modifica **sus propios datos**.
- Los secretos solo viven en variables de entorno y nunca en el repositorio. Se mantiene un `.env.example` sin valores reales.
- Los comprobantes reales nunca se versionan (`samples/` está en `.gitignore`). Las pruebas usan fixtures anonimizados.
- El webhook de Telegram se valida con su secret token.

## V. Proveedores intercambiables
- Las dependencias externas susceptibles de cambio (lectura de comprobantes, mensajería) se acceden detrás de **interfaces o adaptadores**.
- La lectura de comprobantes tiene una cadena de respaldo: Groq (visión) → OCR local + reglas por banco → registro manual guiado.

## VI. Calidad
- TypeScript en modo `strict`, sin `any` injustificados.
- Toda entrada externa (Telegram, respuesta de la IA, formularios) se valida con esquemas (Zod).
- La lógica de dominio (extracción, límites, presupuestos, cálculos) tiene tests automáticos.
- Los montos se manejan como **enteros en pesos COP**, nunca como `float`.
- La zona horaria es `America/Bogota`.

## VII. Producto
- La única moneda es **COP**.
- Bancos objetivo iniciales: **Bancolombia** y **Nequi**.
- Login web con **email + contraseña**.
- **Cuentas individuales:** cada persona administra solo su propio dinero. No hay espacios compartidos ni familiares; para compartir la app se le da a otra persona un código para que cree su propia cuenta.
- El registro se hace **solo en la web**, con un **código de invitación** que genera el administrador.
- No se pide confirmación de correo. El correo solo se usa para recuperar la contraseña.
- La interfaz es profesional, responsive (mobile first) y en español.

## VIII. Idioma y convenciones
- Documentación, specs y textos para el usuario: **español**.
- Código, nombres de tablas, variables y mensajes de commit: **inglés**.
- Commits con **Conventional Commits**.
- Ramas: `main` es estable. El trabajo va en `docs/NNN-*`, `feat/NNN-*`, `fix/*` o `chore/*`, y todo entra por Pull Request.

---

## Gobernanza
- Las enmiendas se hacen por Pull Request que modifique este archivo e incremente la versión (SemVer: MAJOR si se elimina o redefine un principio, MINOR si se agrega uno, PATCH si se aclara uno).
- Toda revisión de `plan.md` incluye un **Constitution Check** que verifica cada principio.

## Historial de enmiendas
| Versión | Fecha | Cambio |
|---|---|---|
| 1.0.0 | 2026-11-29 | Versión inicial |
| 1.1.0 | 2026-11-30 | VII: cuentas individuales sin espacios familiares; registro solo en la web; sin confirmación de correo. IV: RLS por usuario. |
