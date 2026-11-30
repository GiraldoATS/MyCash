# Spec: 001 Autenticación e invitaciones

**Rama:** `feat/001-auth-invitations` · **Estado:** En revisión (pendiente de aprobación) · **Fecha:** 2026-11-30

## 1. Contexto y objetivo
MyCash es de uso privado por invitación. El administrador (Brayan) genera **códigos de invitación**; quien recibe uno crea su **cuenta individual en la web** con email y contraseña. Esa cuenta es la que después se vincula con el bot de Telegram (feature 002). Así se controla quién usa la app y se mantiene dentro de los límites gratuitos (máximo 20 usuarios).

**Flujo completo para un invitado**
```
Admin genera código ──► se lo envía a la persona (WhatsApp, etc.)
        │
        ▼
Persona abre la web ─► "Crear cuenta" ─► código + nombre + email + contraseña
        │
        ▼
Cuenta creada (código consumido) ─► entra al dashboard
        │
        ▼
(Feature 002) Desde la web: "Vincular Telegram" ─► abre el bot ─► listo
```

## 2. Historias de usuario

### HU-1: Registrarse con código de invitación (P1)
**Como** persona invitada **quiero** crear mi cuenta con el código que me dieron **para** empezar a usar MyCash.

**Criterios de aceptación**
1. **Dado** un código válido, **cuando** completo nombre, email, contraseña y acepto la política de privacidad, **entonces** se crea mi cuenta, el código queda consumido e ingreso directamente al dashboard (sin confirmar el correo).
2. **Dado** un código inexistente, vencido, revocado o ya usado, **cuando** intento registrarme, **entonces** veo el mensaje "Código de invitación inválido o vencido" y no se crea la cuenta.
3. **Dado** un email que ya tiene cuenta, **cuando** intento registrarme, **entonces** veo un error y el código **no** se consume.
4. **Dado** que ya hay 20 usuarios registrados, **cuando** alguien intenta registrarse, **entonces** ve el mensaje "Cupo lleno" y no se crea la cuenta.
5. **Dado** una contraseña que no cumple la política (RF-006), **cuando** envío el formulario, **entonces** veo qué le falta antes de enviarlo.

### HU-2: Iniciar y cerrar sesión (P1)
**Como** usuario registrado **quiero** entrar con mi email y contraseña **para** ver mis finanzas.

**Criterios de aceptación**
1. **Dado** credenciales correctas, **cuando** inicio sesión, **entonces** entro al dashboard.
2. **Dado** credenciales incorrectas, **cuando** inicio sesión, **entonces** veo "Email o contraseña incorrectos", sin revelar cuál de los dos falló.
3. **Dado** varios intentos fallidos seguidos, **entonces** el sistema frena temporalmente los nuevos intentos (RNF-003).
4. **Dado** una sesión activa, **cuando** cierro sesión, **entonces** no puedo volver a las páginas privadas sin iniciar sesión de nuevo.
5. **Dado** que no he iniciado sesión, **cuando** abro una página privada, **entonces** me lleva al login.

### HU-3: Recuperar contraseña olvidada (P1)
**Como** usuario **quiero** restablecer mi contraseña por correo **para** recuperar el acceso.

**Criterios de aceptación**
1. **Dado** que pido recuperación con mi email, **entonces** recibo un enlace de un solo uso que vence en 1 hora.
2. **Dado** un email que no existe, **cuando** pido recuperación, **entonces** veo el mismo mensaje que si existiera ("Si el correo está registrado, te enviamos un enlace"). Así no se revela quién tiene cuenta.
3. **Dado** un enlace válido, **cuando** defino una nueva contraseña, **entonces** queda guardada y puedo entrar con ella.
4. **Dado** un enlace vencido o ya usado, **entonces** veo un error y la opción de pedir otro.

### HU-4: Administrar códigos de invitación (P1, solo admin)
**Como** administrador **quiero** generar y controlar códigos **para** decidir quién usa MyCash.

**Criterios de aceptación**
1. **Cuando** genero un código, **entonces** obtengo un código único, fácil de dictar (ej. `MYC-7K4P-Q2XD`), con un botón para copiarlo y una nota opcional (ej. "Mamá").
2. **Entonces** veo la lista de códigos con su estado: *Disponible*, *Usado (por quién y cuándo)*, *Vencido* o *Revocado*.
3. **Cuando** revoco un código disponible, **entonces** deja de servir de inmediato.
4. **Dado** que usuarios registrados + códigos disponibles = 20, **cuando** intento generar otro, **entonces** el sistema no lo permite y me explica por qué. Así nunca se entrega un código que no podrá usarse.
5. **Dado** un usuario que no es admin, **cuando** intenta entrar a la gestión de códigos, **entonces** no tiene acceso.

### HU-5: Gestionar mi cuenta (P2)
**Como** usuario **quiero** ver y editar mi perfil, cambiar mi contraseña y eliminar mi cuenta **para** tener control sobre mis datos.

**Criterios de aceptación**
1. Puedo editar mi nombre (es el que usará el bot para saludarme).
2. Puedo cambiar mi contraseña escribiendo la actual.
3. Puedo **eliminar mi cuenta** confirmando con mi contraseña. Se borran de forma permanente todos mis datos (movimientos, presupuestos, vínculo con Telegram) y se libera un cupo.

## 3. Casos borde
- Dos personas usan el mismo código al mismo tiempo: solo una lo consigue; la otra ve "Código inválido".
- El código se escribe en minúsculas o con espacios: se acepta igual (se normaliza).
- El registro falla a mitad de camino: el código no queda consumido.
- El administrador elimina su propia cuenta: no se permite mientras sea el único admin.
- Varias solicitudes de recuperación seguidas: se aplica el límite de envíos (RNF-004).

## 4. Requisitos funcionales
- **RF-001**: El registro DEBE hacerse solo en la web y DEBE exigir un código de invitación válido.
- **RF-002**: Cada código DEBE ser de **un solo uso** y **vencer a los 7 días** de creado.
- **RF-003**: Solo el administrador PUEDE generar, listar y revocar códigos.
- **RF-004**: El sistema DEBE impedir más de **20 usuarios** registrados. El tope es configurable más adelante (feature 008).
- **RF-005**: NO DEBE pedirse confirmación de correo al registrarse.
- **RF-006**: La contraseña DEBE tener al menos 8 caracteres, con al menos una letra y un número.
- **RF-007**: El registro DEBE pedir que se acepte la política de privacidad y guardar la fecha de aceptación.
- **RF-008**: Recuperar la contraseña DEBE hacerse por enlace al correo, de un solo uso y con 1 hora de vigencia.
- **RF-009**: Las páginas privadas DEBEN exigir sesión iniciada.
- **RF-010**: Cada usuario DEBE ver y modificar **solo sus propios datos**.
- **RF-011**: Existe **un administrador inicial (Brayan)**, definido en la configuración, no desde la interfaz.
- **RF-012**: La sesión DEBE mantenerse hasta que el usuario la cierre o pasen 30 días sin uso.
- **RF-013**: Eliminar la cuenta DEBE borrar de forma permanente todos los datos del usuario.

## 5. Requisitos no funcionales
- **RNF-001 (Costo $0)**: Solo servicios gratuitos según la constitución. El único correo que se envía es el de recuperación.
- **RNF-002 (Privacidad)**: Las contraseñas nunca se guardan en texto plano, y los mensajes de error no revelan qué emails existen.
- **RNF-003 (Seguridad)**: Se limitan los intentos fallidos de login y de uso de códigos para frenar ataques de fuerza bruta.
- **RNF-004 (Correo)**: Los envíos de recuperación se limitan según la cuota gratuita del proveedor de correo. El límite exacto se verifica en el plan.
- **RNF-005 (UX)**: Las pantallas son responsive (primero celular), en español, con estados de carga y errores claros.
- **RNF-006 (Legal)**: Hay una página de política de privacidad pública, en línea con la Ley 1581 de 2012 de Colombia (Habeas Data).

## 6. Entidades clave
- **Usuario**: nombre, email, rol (`admin` o `user`), fecha de registro, fecha de aceptación de la política, código usado.
- **Código de invitación**: código, nota opcional, creado por, fecha de creación, fecha de vencimiento, estado, usado por y cuándo.

## 7. Fuera de alcance
- Vinculación con Telegram (feature 002).
- Espacios compartidos o familiares (descartados por la constitución v1.1.0).
- Login con Google, magic link o Telegram.
- Cambio de email.
- Desactivar usuarios, cambiar límites o ver métricas de uso (feature 008).
- Autenticación en dos pasos (2FA).

## 8. Criterios de éxito medibles
- **CE-001**: Una persona con código crea su cuenta en menos de 2 minutos.
- **CE-002**: Las pruebas automáticas confirman que un usuario **no puede** leer ni modificar datos de otro.
- **CE-003**: Ningún código sirve dos veces, ni vencido ni revocado (cubierto por tests).
- **CE-004**: Nunca hay más de 20 usuarios (cubierto por tests).
- **CE-005**: Ningún servicio usado genera cobro (checklist de la constitución III).

## 9. Clarificaciones
| Fecha | Pregunta | Respuesta |
|---|---|---|
| 2026-11-29 | Método de login | Email + contraseña |
| 2026-11-29 | Control de acceso | Código de invitación |
| 2026-11-29 | Tope de usuarios | 20 |
| 2026-11-30 | ¿Registro en la web o en el bot? | Solo en la web (decisión a criterio de Claude, delegada por Brayan) |
| 2026-11-30 | ¿Confirmación de correo? | No. El correo solo se usa para recuperar la contraseña. |
| 2026-11-30 | ¿Cómo funcionan las invitaciones? | A criterio de Claude: un solo uso, vence en 7 días, solo el admin las genera |
| 2026-11-30 | ¿Espacios familiares? | No: cuentas individuales; cada persona responde por su cuenta |

### Decisiones tomadas a criterio de Claude (validar al aprobar)
1. Los códigos son de un solo uso y vencen a los 7 días.
2. No se pueden generar códigos si usuarios + códigos disponibles = 20.
3. Contraseña de 8 caracteres o más, con al menos una letra y un número.
4. La sesión dura hasta 30 días sin uso.
5. Se incluye la eliminación de cuenta y la aceptación de la política de privacidad (Ley 1581).
6. El administrador inicial se define por configuración.

## 10. Checklist de revisión
- [x] Sin marcas `[NEEDS CLARIFICATION]` abiertas
- [x] Cada requisito es verificable
- [x] Sin detalles de implementación
- [x] Alineada con la constitución v1.1.0
- [ ] **Aprobada por el dueño del producto**
