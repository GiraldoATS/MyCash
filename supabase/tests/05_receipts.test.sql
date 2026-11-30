-- Receipt drafts (spec 003 HU-2, HU-4, RF-007).
begin;
create extension if not exists pgtap with schema extensions;
select plan(11);

select tests.create_user('00000000-0000-0000-0000-00000000000a', 'ana@test.local');
select tests.create_user('00000000-0000-0000-0000-00000000000b', 'beto@test.local');
insert into public.profiles (id, full_name, role, privacy_accepted_at) values
  ('00000000-0000-0000-0000-00000000000a', 'Ana', 'admin', now()),
  ('00000000-0000-0000-0000-00000000000b', 'Beto', 'user', now());

insert into public.receipt_drafts (id, user_id, file_id, file_unique_id, kind, amount, occurred_on, description, category_id, engine, reference, own_transfer, expires_at) values
  ('20000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-00000000000a', 'f1', 'u1', 'expense', 6500, current_date, 'Para Yomaira', 'other_expense', 'groq', 'M001', false, now() + interval '1 hour'),
  ('20000000-0000-0000-0000-000000000002', '00000000-0000-0000-0000-00000000000a', 'f2', 'u1', 'expense', 6500, current_date, 'Otra vez', 'other_expense', 'ocr', null, false, now() + interval '1 hour'),
  ('20000000-0000-0000-0000-000000000003', '00000000-0000-0000-0000-00000000000a', 'f3', 'u3', 'expense', 1000, current_date, 'Vencido', 'other_expense', 'ocr', null, false, now() - interval '1 second'),
  ('20000000-0000-0000-0000-000000000004', '00000000-0000-0000-0000-00000000000a', 'f4', 'u4', 'expense', 44500, current_date, 'Propio', 'other_expense', 'groq', 'B1', true, now() + interval '1 hour'),
  ('20000000-0000-0000-0000-000000000005', '00000000-0000-0000-0000-00000000000a', 'f5', 'u5', 'expense', 2000, current_date, 'Misma ref', 'other_expense', 'groq', 'M001', false, now() + interval '1 hour');

select isnt(public.save_receipt_draft('20000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-00000000000a'), null,
  'A pending draft is saved as a transaction');
select is((select source from public.transactions where receipt_file_unique_id = 'u1'), 'telegram_photo', 'Source is telegram_photo');
select is((select status from public.receipt_drafts where id = '20000000-0000-0000-0000-000000000001'), 'saved', 'Draft is marked saved');

select throws_ok($$ select public.save_receipt_draft('20000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-00000000000a') $$,
  'P0001', 'already_saved', 'Saving twice does not duplicate');
select throws_ok($$ select public.save_receipt_draft('20000000-0000-0000-0000-000000000002', '00000000-0000-0000-0000-00000000000a') $$,
  'P0001', 'duplicate', 'The same image cannot be saved twice');
select throws_ok($$ select public.save_receipt_draft('20000000-0000-0000-0000-000000000005', '00000000-0000-0000-0000-00000000000a') $$,
  'P0001', 'duplicate', 'The same bank reference cannot be saved twice');
select throws_ok($$ select public.save_receipt_draft('20000000-0000-0000-0000-000000000003', '00000000-0000-0000-0000-00000000000a') $$,
  'P0001', 'expired', 'Expired drafts cannot be saved');
select throws_ok($$ select public.save_receipt_draft('20000000-0000-0000-0000-000000000004', '00000000-0000-0000-0000-00000000000a') $$,
  'P0001', 'needs_answer', 'Own-transfer drafts need an answer first');
select throws_ok($$ select public.save_receipt_draft('20000000-0000-0000-0000-000000000004', '00000000-0000-0000-0000-00000000000b') $$,
  'P0001', 'not_found', 'Another user cannot save my draft');

select tests.authenticate_as('00000000-0000-0000-0000-00000000000a');
select throws_ok($$ select * from public.receipt_drafts $$, '42501', null, 'Clients cannot read drafts');
select throws_ok($$ select public.save_receipt_draft('20000000-0000-0000-0000-000000000004', '00000000-0000-0000-0000-00000000000a') $$,
  '42501', null, 'Clients cannot call save_receipt_draft');

select * from finish();
rollback;
