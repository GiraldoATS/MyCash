-- CE-002: a user can never read or modify another user's data.
begin;
create extension if not exists pgtap with schema extensions;
select plan(12);

-- Fixtures
select tests.create_user('00000000-0000-0000-0000-00000000000a', 'admin@test.local');
select tests.create_user('00000000-0000-0000-0000-00000000000b', 'ana@test.local');
select tests.create_user('00000000-0000-0000-0000-00000000000c', 'beto@test.local');

insert into public.profiles (id, full_name, role, privacy_accepted_at) values
  ('00000000-0000-0000-0000-00000000000a', 'Admin', 'admin', now()),
  ('00000000-0000-0000-0000-00000000000b', 'Ana', 'user', now()),
  ('00000000-0000-0000-0000-00000000000c', 'Beto', 'user', now());

-- RLS is enabled on every table
select ok(
  (select bool_and(relrowsecurity) from pg_class
   where oid in ('public.profiles'::regclass, 'public.invitations'::regclass,
                 'public.app_settings'::regclass, 'public.auth_attempts'::regclass)),
  'RLS is enabled on all public tables'
);

-- As Ana
select tests.authenticate_as('00000000-0000-0000-0000-00000000000b');

select is((select count(*)::int from public.profiles), 1, 'Ana sees only one profile');
select is((select full_name from public.profiles), 'Ana', 'The profile Ana sees is her own');

update public.profiles set full_name = 'Hacked' where id = '00000000-0000-0000-0000-00000000000c';
select tests.authenticate_as('00000000-0000-0000-0000-00000000000c');
select is((select full_name from public.profiles), 'Beto', 'Ana cannot rename Beto');

select tests.authenticate_as('00000000-0000-0000-0000-00000000000b');
update public.profiles set full_name = 'Ana María' where id = '00000000-0000-0000-0000-00000000000b';
select is((select full_name from public.profiles), 'Ana María', 'Ana can rename herself');

select throws_ok(
  $$ update public.profiles set role = 'admin' where id = '00000000-0000-0000-0000-00000000000b' $$,
  '42501', null, 'Ana cannot change her own role'
);

select throws_ok(
  $$ insert into public.profiles (id, full_name, privacy_accepted_at)
     values ('00000000-0000-0000-0000-00000000000d', 'X', now()) $$,
  '42501', null, 'Clients cannot insert profiles'
);

select throws_ok($$ select * from public.invitations $$, '42501', null,
  'Clients cannot read invitations directly');
select throws_ok($$ select * from public.auth_attempts $$, '42501', null,
  'Clients cannot read auth_attempts');
select throws_ok($$ select * from public.app_settings $$, '42501', null,
  'Clients cannot read app_settings');

reset role;

-- Account deletion cascades (RF-013)
delete from auth.users where id = '00000000-0000-0000-0000-00000000000c';
select is(
  (select count(*)::int from public.profiles where id = '00000000-0000-0000-0000-00000000000c'),
  0, 'Deleting the auth user deletes the profile'
);

-- The last admin cannot be deleted (demote any pre-existing admins inside this rolled-back transaction)
update public.profiles set role = 'user' where id <> '00000000-0000-0000-0000-00000000000a';
select throws_ok(
  $$ delete from auth.users where id = '00000000-0000-0000-0000-00000000000a' $$,
  'P0001', 'last_admin', 'The last admin cannot be deleted'
);

select * from finish();
rollback;
