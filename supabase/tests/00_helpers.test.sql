-- Shared helpers for pgTAP tests (installed in a test-only schema).
begin;
create extension if not exists pgtap with schema extensions;

select plan(1);

create schema if not exists tests;
grant usage on schema tests to anon, authenticated;

create or replace function tests.create_user(p_id uuid, p_email text)
returns void
language sql
as $$
  insert into auth.users (id, instance_id, aud, role, email, encrypted_password, email_confirmed_at)
  values (p_id, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated',
          p_email, '', now());
$$;

create or replace function tests.authenticate_as(p_id uuid)
returns void
language plpgsql
as $$
begin
  perform set_config('request.jwt.claims',
    json_build_object('sub', p_id, 'role', 'authenticated')::text, true);
  perform set_config('role', 'authenticated', true);
end;
$$;

select has_function('tests', 'authenticate_as', array['uuid']);

select * from finish();
commit;
