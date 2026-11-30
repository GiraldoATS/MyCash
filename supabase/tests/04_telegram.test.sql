-- Telegram linking (spec 002 HU-1, HU-2).
begin;
create extension if not exists pgtap with schema extensions;
select plan(12);

select tests.create_user('00000000-0000-0000-0000-00000000000a', 'ana@test.local');
select tests.create_user('00000000-0000-0000-0000-00000000000b', 'beto@test.local');
insert into public.profiles (id, full_name, role, privacy_accepted_at) values
  ('00000000-0000-0000-0000-00000000000a', 'Ana', 'admin', now()),
  ('00000000-0000-0000-0000-00000000000b', 'Beto', 'user', now());

insert into public.telegram_link_tokens (token_hash, user_id) values
  (repeat('a', 64), '00000000-0000-0000-0000-00000000000a'),
  (repeat('b', 64), '00000000-0000-0000-0000-00000000000b'),
  (repeat('c', 64), '00000000-0000-0000-0000-00000000000a');
insert into public.telegram_link_tokens (token_hash, user_id, expires_at) values
  (repeat('e', 64), '00000000-0000-0000-0000-00000000000a', now() - interval '1 second');

select is(public.link_telegram(repeat('a', 64), 111, 111, 'ana_tg'),
  '00000000-0000-0000-0000-00000000000a'::uuid, 'A valid token links the account');
select is((select telegram_user_id from public.telegram_links where user_id = '00000000-0000-0000-0000-00000000000a'),
  111::bigint, 'The link is stored');

select throws_ok($$ select public.link_telegram(repeat('a', 64), 111, 111, 'ana_tg') $$,
  'P0001', 'invalid_token', 'A token is single use');
select throws_ok($$ select public.link_telegram(repeat('e', 64), 111, 111, 'ana_tg') $$,
  'P0001', 'invalid_token', 'An expired token is rejected');
select throws_ok($$ select public.link_telegram(repeat('f', 64), 111, 111, 'ana_tg') $$,
  'P0001', 'invalid_token', 'An unknown token is rejected');

select throws_ok($$ select public.link_telegram(repeat('b', 64), 111, 111, 'ana_tg') $$,
  'P0001', 'telegram_taken', 'A Telegram already linked to another account is rejected');

select lives_ok($$ select public.link_telegram(repeat('c', 64), 222, 222, 'ana_nuevo') $$,
  'Linking another Telegram replaces the previous one');
select is((select count(*)::int from public.telegram_links where user_id = '00000000-0000-0000-0000-00000000000a'),
  1, 'An account keeps a single link');

-- Clients
select tests.authenticate_as('00000000-0000-0000-0000-00000000000b');
select is((select count(*)::int from public.telegram_links), 0, 'Beto does not see Ana''s link');
select throws_ok($$ select * from public.telegram_link_tokens $$, '42501', null, 'Clients cannot read link tokens');
select throws_ok($$ select public.link_telegram(repeat('b', 64), 333, 333, 'x') $$,
  '42501', null, 'Clients cannot call link_telegram');

select tests.authenticate_as('00000000-0000-0000-0000-00000000000a');
delete from public.telegram_links;
reset role;
select is((select count(*)::int from public.telegram_links where user_id = '00000000-0000-0000-0000-00000000000a'), 0, 'Ana can unlink her own Telegram');

select * from finish();
rollback;
