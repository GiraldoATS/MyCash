-- Transactions isolation (spec 002 RNF-003) and data rules.
begin;
create extension if not exists pgtap with schema extensions;
select plan(11);

select tests.create_user('00000000-0000-0000-0000-00000000000a', 'ana@test.local');
select tests.create_user('00000000-0000-0000-0000-00000000000b', 'beto@test.local');
insert into public.profiles (id, full_name, role, privacy_accepted_at) values
  ('00000000-0000-0000-0000-00000000000a', 'Ana', 'admin', now()),
  ('00000000-0000-0000-0000-00000000000b', 'Beto', 'user', now());

insert into public.transactions (id, user_id, kind, amount, occurred_on, description, category_id, source) values
  ('10000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-00000000000a', 'expense', 25000, current_date, 'Almuerzo', 'food', 'telegram_text'),
  ('10000000-0000-0000-0000-000000000002', '00000000-0000-0000-0000-00000000000b', 'income', 2500000, current_date, 'Salario', 'salary', 'telegram_text');

select is((select count(*)::int from public.categories), 15, 'Categories are seeded');

select throws_ok(
  $$ insert into public.transactions (user_id, kind, amount, occurred_on, description, category_id, source)
     values ('00000000-0000-0000-0000-00000000000a', 'expense', 1000, current_date, 'x', 'salary', 'web') $$,
  'P0001', 'category_kind_mismatch', 'An expense cannot use an income category');

select throws_ok(
  $$ insert into public.transactions (user_id, kind, amount, occurred_on, description, category_id, source)
     values ('00000000-0000-0000-0000-00000000000a', 'expense', 0, current_date, 'x', 'food', 'web') $$,
  '23514', null, 'Amounts must be positive');

-- As Ana
select tests.authenticate_as('00000000-0000-0000-0000-00000000000a');
select is((select count(*)::int from public.transactions), 1, 'Ana sees only her transaction');
select is((select count(*)::int from public.categories), 15, 'Users can read categories');

update public.transactions set amount = 1 where id = '10000000-0000-0000-0000-000000000002';
delete from public.transactions where id = '10000000-0000-0000-0000-000000000002';

select throws_ok(
  $$ insert into public.transactions (user_id, kind, amount, occurred_on, description, category_id, source)
     values ('00000000-0000-0000-0000-00000000000b', 'expense', 1000, current_date, 'x', 'food', 'web') $$,
  '42501', null, 'Ana cannot insert transactions for Beto');

select throws_ok(
  $$ update public.transactions set user_id = '00000000-0000-0000-0000-00000000000b'
     where id = '10000000-0000-0000-0000-000000000001' $$,
  '42501', null, 'Ana cannot move a transaction to another user');

select throws_ok($$ insert into public.categories values ('hack', 'expense', 'X', 'x', 1) $$,
  '42501', null, 'Users cannot create global categories');

reset role;
select is((select amount from public.transactions where id = '10000000-0000-0000-0000-000000000002'), 2500000::bigint,
  'Ana could not modify Beto''s transaction');
select is((select count(*)::int from public.transactions where id = '10000000-0000-0000-0000-000000000002'), 1,
  'Ana could not delete Beto''s transaction');

delete from auth.users where id = '00000000-0000-0000-0000-00000000000b';
select is((select count(*)::int from public.transactions where user_id = '00000000-0000-0000-0000-00000000000b'), 0,
  'Deleting an account deletes its transactions');

select * from finish();
rollback;
