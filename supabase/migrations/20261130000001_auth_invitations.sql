-- Feature 001: authentication and invitations
-- See specs/001-auth-invitations/data-model.md

-- ---------------------------------------------------------------------------
-- Tables
-- ---------------------------------------------------------------------------

create table public.app_settings (
  id boolean primary key default true check (id),
  max_users integer not null default 20 check (max_users > 0),
  updated_at timestamptz not null default now()
);

insert into public.app_settings default values;

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  full_name text not null check (char_length(btrim(full_name)) between 1 and 60),
  role text not null default 'user' check (role in ('admin', 'user')),
  privacy_accepted_at timestamptz not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.invitations (
  id uuid primary key default gen_random_uuid(),
  code text not null unique
    check (code ~ '^MYC-[ABCDEFGHJKMNPQRSTUVWXYZ23456789]{4}-[ABCDEFGHJKMNPQRSTUVWXYZ23456789]{4}$'),
  note text check (note is null or char_length(note) <= 60),
  status text not null default 'available'
    check (status in ('available', 'reserved', 'used', 'revoked')),
  created_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default (now() + interval '7 days'),
  reserved_at timestamptz,
  used_by uuid references public.profiles (id) on delete set null,
  used_at timestamptz,
  revoked_at timestamptz
);

create index invitations_status_idx on public.invitations (status, expires_at);

create table public.auth_attempts (
  id bigint generated always as identity primary key,
  kind text not null check (kind in ('login', 'invite')),
  key_hash text not null,
  success boolean not null,
  created_at timestamptz not null default now()
);

create index auth_attempts_lookup_idx on public.auth_attempts (kind, key_hash, created_at desc);

-- ---------------------------------------------------------------------------
-- Triggers
-- ---------------------------------------------------------------------------

create function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create trigger profiles_set_updated_at
before update on public.profiles
for each row execute function public.set_updated_at();

-- The last admin can never be deleted (spec 001, edge cases).
create function public.prevent_last_admin_delete()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if old.role = 'admin'
     and not exists (
       select 1 from public.profiles where role = 'admin' and id <> old.id
     ) then
    raise exception 'last_admin';
  end if;
  return old;
end;
$$;

create trigger profiles_prevent_last_admin_delete
before delete on public.profiles
for each row execute function public.prevent_last_admin_delete();

-- ---------------------------------------------------------------------------
-- Row Level Security and grants
-- ---------------------------------------------------------------------------

alter table public.app_settings enable row level security;
alter table public.profiles enable row level security;
alter table public.invitations enable row level security;
alter table public.auth_attempts enable row level security;

revoke all on public.app_settings, public.profiles, public.invitations, public.auth_attempts
  from anon, authenticated;

-- Users can read their own profile and update only their name.
grant select on public.profiles to authenticated;
grant update (full_name) on public.profiles to authenticated;

create policy profiles_select_own on public.profiles
  for select to authenticated
  using (id = (select auth.uid()));

create policy profiles_update_own on public.profiles
  for update to authenticated
  using (id = (select auth.uid()))
  with check (id = (select auth.uid()));

-- invitations, app_settings and auth_attempts: no client policies.
-- Access happens only through the functions below or with the secret key.

-- ---------------------------------------------------------------------------
-- Helpers
-- ---------------------------------------------------------------------------

create function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.profiles
    where id = (select auth.uid()) and role = 'admin'
  );
$$;

-- Seats taken = registered users + reservations in progress (< 10 min).
create function public.taken_seats(p_exclude_invitation uuid default null)
returns integer
language sql
stable
security definer
set search_path = ''
as $$
  select (
    (select count(*) from public.profiles)
    + (select count(*) from public.invitations
       where status = 'reserved'
         and reserved_at >= now() - interval '10 minutes'
         and id is distinct from p_exclude_invitation)
  )::integer;
$$;

-- ---------------------------------------------------------------------------
-- Registration (server only: service_role)
-- ---------------------------------------------------------------------------

create function public.reserve_invitation(p_code text)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_id uuid;
  v_max integer;
begin
  perform pg_advisory_xact_lock(hashtext('mycash.seats'));

  select id into v_id
  from public.invitations
  where code = p_code
    and expires_at > now()
    and (
      status = 'available'
      or (status = 'reserved' and reserved_at < now() - interval '10 minutes')
    )
  for update;

  if v_id is null then
    raise exception 'invalid_code';
  end if;

  select max_users into v_max from public.app_settings;

  if public.taken_seats(v_id) >= v_max then
    raise exception 'capacity_full';
  end if;

  update public.invitations
  set status = 'reserved', reserved_at = now()
  where id = v_id;

  return v_id;
end;
$$;

create function public.complete_registration(
  p_invitation_id uuid,
  p_user_id uuid,
  p_full_name text
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, full_name, privacy_accepted_at)
  values (p_user_id, btrim(p_full_name), now());

  update public.invitations
  set status = 'used', used_by = p_user_id, used_at = now(), reserved_at = null
  where id = p_invitation_id and status = 'reserved';

  if not found then
    raise exception 'invalid_code';
  end if;
end;
$$;

create function public.release_invitation(p_invitation_id uuid)
returns void
language sql
security definer
set search_path = ''
as $$
  update public.invitations
  set status = 'available', reserved_at = null
  where id = p_invitation_id and status = 'reserved';
$$;

-- ---------------------------------------------------------------------------
-- Invitation management (admin only, checked inside)
-- ---------------------------------------------------------------------------

create function public.create_invitation(p_code text, p_note text default null)
returns public.invitations
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_row public.invitations;
  v_max integer;
  v_pending integer;
begin
  if not public.is_admin() then
    raise exception 'forbidden';
  end if;

  perform pg_advisory_xact_lock(hashtext('mycash.seats'));

  select max_users into v_max from public.app_settings;

  select count(*) into v_pending
  from public.invitations
  where status = 'available' and expires_at > now();

  if public.taken_seats() + v_pending >= v_max then
    raise exception 'no_seats';
  end if;

  insert into public.invitations (code, note, created_by)
  values (p_code, nullif(btrim(p_note), ''), (select auth.uid()))
  returning * into v_row;

  return v_row;
end;
$$;

create function public.revoke_invitation(p_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.is_admin() then
    raise exception 'forbidden';
  end if;

  update public.invitations
  set status = 'revoked', revoked_at = now()
  where id = p_id and status = 'available' and expires_at > now();

  if not found then
    raise exception 'not_revocable';
  end if;
end;
$$;

create function public.list_invitations()
returns table (
  id uuid,
  code text,
  note text,
  status text,
  created_at timestamptz,
  expires_at timestamptz,
  used_at timestamptz,
  used_by_name text,
  used_by_email text
)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not public.is_admin() then
    raise exception 'forbidden';
  end if;

  return query
  select
    i.id,
    i.code,
    i.note,
    case
      when i.status = 'used' then 'used'
      when i.status = 'revoked' then 'revoked'
      when i.expires_at <= now() then 'expired'
      else 'available'
    end as status,
    i.created_at,
    i.expires_at,
    i.used_at,
    p.full_name as used_by_name,
    u.email::text as used_by_email
  from public.invitations i
  left join public.profiles p on p.id = i.used_by
  left join auth.users u on u.id = i.used_by
  order by i.created_at desc;
end;
$$;

-- Seats summary for the admin page.
create function public.seats_summary()
returns table (max_users integer, registered integer, pending integer)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not public.is_admin() then
    raise exception 'forbidden';
  end if;

  return query
  select
    s.max_users,
    (select count(*) from public.profiles)::integer,
    (select count(*) from public.invitations
      where status = 'available' and expires_at > now())::integer
  from public.app_settings s;
end;
$$;

-- ---------------------------------------------------------------------------
-- Function privileges
-- ---------------------------------------------------------------------------

revoke execute on function
  public.set_updated_at(),
  public.prevent_last_admin_delete(),
  public.is_admin(),
  public.taken_seats(uuid),
  public.reserve_invitation(text),
  public.complete_registration(uuid, uuid, text),
  public.release_invitation(uuid),
  public.create_invitation(text, text),
  public.revoke_invitation(uuid),
  public.list_invitations(),
  public.seats_summary()
from public, anon, authenticated;

grant execute on function
  public.reserve_invitation(text),
  public.complete_registration(uuid, uuid, text),
  public.release_invitation(uuid)
to service_role;

grant execute on function
  public.is_admin(),
  public.create_invitation(text, text),
  public.revoke_invitation(uuid),
  public.list_invitations(),
  public.seats_summary()
to authenticated, service_role;
