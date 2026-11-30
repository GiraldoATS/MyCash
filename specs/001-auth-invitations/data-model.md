# Data model: 001 Autenticación e invitaciones

Postgres (Supabase). Todo en el esquema `public`, con RLS activo en **todas** las tablas.

## Diagrama
```
auth.users (Supabase) 1───1 profiles ───┐
                                        │ used_by / created_by
                              invitations
app_settings (1 fila)        auth_attempts (solo servidor)
```

## `profiles`
| Columna | Tipo | Reglas |
|---|---|---|
| id | uuid PK | FK → `auth.users(id)` **on delete cascade** |
| full_name | text | not null, de 1 a 60 caracteres (con trim) |
| role | text | `'admin'` o `'user'`, por defecto `'user'` |
| privacy_accepted_at | timestamptz | not null |
| created_at / updated_at | timestamptz | `now()`; trigger en updated_at |

**RLS:** `select` solo la fila propia (`id = auth.uid()`). `update` solo la propia, y por permiso de columna solo `full_name` (nadie puede cambiarse el rol). Sin `insert` ni `delete` para clientes: los hacen las funciones del servidor.

## `invitations`
| Columna | Tipo | Reglas |
|---|---|---|
| id | uuid PK | |
| code | text unique | formato `MYC-XXXX-XXXX`; alfabeto sin caracteres confusos `ABCDEFGHJKMNPQRSTUVWXYZ23456789` |
| note | text null | hasta 60 caracteres |
| status | text | `available`, `reserved`, `used` o `revoked` |
| created_by | uuid null | FK → profiles, on delete set null |
| created_at | timestamptz | |
| expires_at | timestamptz | `created_at + 7 days` |
| reserved_at | timestamptz null | reserva temporal durante el registro (10 min) |
| used_by | uuid null | FK → profiles, on delete set null |
| used_at / revoked_at | timestamptz null | |

El estado **"Vencido"** se calcula: `status = 'available' and expires_at < now()`.

**RLS:** sin acceso directo para clientes. El admin lee y escribe a través de funciones `security definer` que verifican el rol.

## `app_settings`
Una sola fila: `max_users int not null default 20`. RLS sin políticas: solo lo usan el servidor y las funciones. Se podrá editar en la feature 008.

## `auth_attempts`
| Columna | Tipo |
|---|---|
| id | bigint identity PK |
| kind | `'login'` o `'invite'` |
| key_hash | text (SHA-256 de email o IP; no se guardan datos en claro) |
| success | boolean |
| created_at | timestamptz, indexado por (kind, key_hash, created_at) |

RLS sin políticas (solo el servidor). Se purgan los registros de más de 1 día al insertar.

## Funciones (Postgres)
| Función | Quién la ejecuta | Qué hace |
|---|---|---|
| `reserve_invitation(code)` | solo el servidor | Toma un lock (advisory). Valida que el código esté disponible, no vencido (o con una reserva de más de 10 min) y que haya cupo (`profiles + reserved < max_users`). Lo marca `reserved`. Si no, falla con `invalid_code` o `capacity_full`. |
| `complete_registration(invitation_id, user_id, full_name)` | solo el servidor | Crea el perfil y marca el código `used`, en una sola transacción. |
| `release_invitation(invitation_id)` | solo el servidor | Vuelve un código `reserved` a `available` si el registro falla. |
| `create_invitation(code, note)` | admin (verifica `role`) | Inserta el código si `profiles + disponibles vigentes + reservados < max_users`; si no, `no_seats`. |
| `revoke_invitation(id)` | admin | Solo funciona sobre códigos `available`. |
| `list_invitations()` | admin | Devuelve los códigos con su estado calculado y el nombre y email de quien los usó. |
| `is_admin()` | interna | `true` si `auth.uid()` tiene rol admin. |

`revoke` de `execute` a `public`, `anon` y `authenticated` en todas las funciones del servidor; solo `service_role` las ejecuta.
