-- CE-003 (single-use / expired / revoked codes) and CE-004 (user cap).
begin;
create extension if not exists pgtap with schema extensions;
select plan(20);

select tests.create_user('00000000-0000-0000-0000-00000000000a', 'admin@test.local');
select tests.create_user('00000000-0000-0000-0000-00000000000b', 'ana@test.local');
select tests.create_user('00000000-0000-0000-0000-00000000000c', 'nuevo@test.local');

insert into public.profiles (id, full_name, role, privacy_accepted_at) values
  ('00000000-0000-0000-0000-00000000000a', 'Admin', 'admin', now()),
  ('00000000-0000-0000-0000-00000000000b', 'Ana', 'user', now());

-- ---- Admin-only management ----------------------------------------------
select tests.authenticate_as('00000000-0000-0000-0000-00000000000b');
select throws_ok($$ select public.create_invitation('MYC-AAAA-AAAA') $$,
  'P0001', 'forbidden', 'A regular user cannot create invitations');
select throws_ok($$ select * from public.list_invitations() $$,
  'P0001', 'forbidden', 'A regular user cannot list invitations');
select throws_ok($$ select public.reserve_invitation('MYC-AAAA-AAAA') $$,
  '42501', null, 'Clients cannot execute server-only functions');

select tests.authenticate_as('00000000-0000-0000-0000-00000000000a');
select lives_ok($$ select public.create_invitation('MYC-AAAA-AAAA', 'Mamá') $$,
  'The admin can create an invitation');
select lives_ok($$ select public.create_invitation('MYC-BBBB-BBBB') $$,
  'The admin can create a second invitation');
select throws_ok($$ select public.create_invitation('bad-code') $$,
  '23514', null, 'Malformed codes are rejected');
select is((select count(*)::int from public.list_invitations()), 2, 'The admin lists the invitations');
select is((select note from public.list_invitations() where code = 'MYC-AAAA-AAAA'), 'Mamá',
  'The note is stored');
reset role;

-- ---- Single use ----------------------------------------------------------
select isnt(public.reserve_invitation('MYC-AAAA-AAAA'), null, 'A valid code can be reserved');
select throws_ok($$ select public.reserve_invitation('MYC-AAAA-AAAA') $$,
  'P0001', 'invalid_code', 'A reserved code cannot be reserved again');

select lives_ok(
  $$ select public.complete_registration(
       (select id from public.invitations where code = 'MYC-AAAA-AAAA'),
       '00000000-0000-0000-0000-00000000000c', '  Nuevo  ') $$,
  'Registration completes');
select is((select full_name from public.profiles where id = '00000000-0000-0000-0000-00000000000c'),
  'Nuevo', 'The profile is created with a trimmed name');
select is((select status from public.invitations where code = 'MYC-AAAA-AAAA'), 'used',
  'The code is marked as used');

-- ---- Release on failure ----------------------------------------------------
select public.reserve_invitation('MYC-BBBB-BBBB');
select public.release_invitation((select id from public.invitations where code = 'MYC-BBBB-BBBB'));
select is((select status from public.invitations where code = 'MYC-BBBB-BBBB'), 'available',
  'A released code becomes available again');

-- ---- Stale reservation -----------------------------------------------------
select public.reserve_invitation('MYC-BBBB-BBBB');
update public.invitations set reserved_at = now() - interval '11 minutes' where code = 'MYC-BBBB-BBBB';
select lives_ok($$ select public.reserve_invitation('MYC-BBBB-BBBB') $$,
  'A reservation older than 10 minutes can be taken again');
select public.release_invitation((select id from public.invitations where code = 'MYC-BBBB-BBBB'));

-- ---- Expired and revoked ---------------------------------------------------
insert into public.invitations (code, expires_at) values ('MYC-CCCC-CCCC', now() - interval '1 minute');
select throws_ok($$ select public.reserve_invitation('MYC-CCCC-CCCC') $$,
  'P0001', 'invalid_code', 'An expired code is rejected');

select set_config('test.bbbb_id', (select id::text from public.invitations where code = 'MYC-BBBB-BBBB'), true);
select tests.authenticate_as('00000000-0000-0000-0000-00000000000a');
select public.revoke_invitation(current_setting('test.bbbb_id')::uuid);
reset role;
select throws_ok($$ select public.reserve_invitation('MYC-BBBB-BBBB') $$,
  'P0001', 'invalid_code', 'A revoked code is rejected');

-- ---- Capacity --------------------------------------------------------------
-- Works with pre-existing data: N registered users, pending codes are revoked first.
update public.invitations set status = 'revoked' where status = 'available';
update public.app_settings set max_users = (select count(*) from public.profiles) + 1;
insert into public.invitations (code) values ('MYC-DDDD-DDDD');

select tests.authenticate_as('00000000-0000-0000-0000-00000000000a');
select throws_ok($$ select public.create_invitation('MYC-EEEE-EEEE') $$,
  'P0001', 'no_seats', 'Cannot create codes when users + pending codes reach the cap');
reset role;

update public.app_settings set max_users = (select count(*) from public.profiles);
select throws_ok($$ select public.reserve_invitation('MYC-DDDD-DDDD') $$,
  'P0001', 'capacity_full', 'Registration is blocked when the cap is reached');

update public.app_settings set max_users = (select count(*) from public.profiles) + 1;
select lives_ok($$ select public.reserve_invitation('MYC-DDDD-DDDD') $$,
  'Registration works while there is room');

select * from finish();
rollback;
