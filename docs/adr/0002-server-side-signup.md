# ADR 0002: Registro solo desde el servidor, con el registro público de Supabase desactivado

**Fecha:** 2026-11-30 · **Estado:** Propuesta (se acepta con el plan 001)

## Contexto
El registro exige un código de invitación de un solo uso y un tope de 20 usuarios. La clave publicable de Supabase vive en el navegador: si el registro público está activo, cualquiera puede llamar `signUp` directamente y saltarse el código.

## Opciones
1. **Registro público + validar el código en el cliente:** inseguro, se puede saltar.
2. **Auth hook "before user created" que valida el código:** atómico, pero más difícil de depurar y de probar en local, y además consume el código antes de saber si el usuario se creó.
3. **Registro público OFF + Server Action con clave secreta + funciones de Postgres con reserva y confirmación:** ✅

## Decisión
Opción 3. Se reserva el código, se crea el usuario con la Admin API y se confirma, con compensación si algo falla.

## Consecuencias
- La clave secreta solo existe en el servidor (variable de entorno sin `NEXT_PUBLIC_`).
- El admin inicial se crea con un script (`scripts/bootstrap-admin.ts`), no desde la interfaz.
