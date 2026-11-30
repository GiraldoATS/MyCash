-- Feature 003: receipt reading (drafts, usage limits, duplicates)
-- See specs/003-receipt-reading/plan.md §3

alter table public.transactions
  add column receipt_file_id text,
  add column receipt_file_unique_id text,
  add column receipt_reference text check (receipt_reference is null or char_length(receipt_reference) <= 80);

-- RF-007: the same image or bank reference cannot be saved twice by the same user.
create unique index transactions_receipt_file_uidx
  on public.transactions (user_id, receipt_file_unique_id) where receipt_file_unique_id is not null;
create unique index transactions_receipt_reference_uidx
  on public.transactions (user_id, receipt_reference) where receipt_reference is not null;

create table public.receipt_drafts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  file_id text not null,
  file_unique_id text not null,
  kind text not null check (kind in ('expense', 'income')),
  amount bigint not null check (amount between 1 and 999999999),
  occurred_on date not null,
  date_guessed boolean not null default false,
  counterparty text check (counterparty is null or char_length(counterparty) <= 120),
  bank text check (bank is null or char_length(bank) <= 40),
  reference text check (reference is null or char_length(reference) <= 80),
  description text not null check (char_length(description) between 1 and 200),
  category_id text not null references public.categories (id),
  engine text not null check (engine in ('groq', 'ocr')),
  own_transfer boolean not null default false,
  status text not null default 'pending' check (status in ('pending', 'saved', 'discarded', 'own_transfer')),
  transaction_id uuid references public.transactions (id) on delete set null,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default (now() + interval '24 hours')
);

create index receipt_drafts_user_idx on public.receipt_drafts (user_id, created_at desc);
create index receipt_drafts_expires_idx on public.receipt_drafts (expires_at);

create table public.receipt_usage (
  id bigint generated always as identity primary key,
  user_id uuid not null references public.profiles (id) on delete cascade,
  engine text not null check (engine in ('groq', 'ocr', 'none')),
  created_at timestamptz not null default now()
);

create index receipt_usage_user_idx on public.receipt_usage (user_id, created_at desc);
create index receipt_usage_engine_idx on public.receipt_usage (engine, created_at desc);

alter table public.receipt_drafts enable row level security;
alter table public.receipt_usage enable row level security;
revoke all on public.receipt_drafts, public.receipt_usage from anon, authenticated;
-- Server only: no policies.

-- Atomic confirmation (HU-2.1, "Guardar" twice saves once).
create function public.save_receipt_draft(p_draft_id uuid, p_user_id uuid)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  d public.receipt_drafts;
  v_tx uuid;
begin
  select * into d from public.receipt_drafts
  where id = p_draft_id and user_id = p_user_id
  for update;

  if d.id is null then
    raise exception 'not_found';
  end if;
  if d.status = 'saved' then
    raise exception 'already_saved';
  end if;
  if d.status <> 'pending' or d.expires_at <= now() then
    raise exception 'expired';
  end if;
  if d.own_transfer then
    raise exception 'needs_answer';
  end if;

  begin
    insert into public.transactions (
      user_id, kind, amount, occurred_on, description, category_id, source,
      receipt_file_id, receipt_file_unique_id, receipt_reference
    ) values (
      d.user_id, d.kind, d.amount, d.occurred_on, d.description, d.category_id, 'telegram_photo',
      d.file_id, d.file_unique_id, d.reference
    )
    returning id into v_tx;
  exception when unique_violation then
    raise exception 'duplicate';
  end;

  update public.receipt_drafts set status = 'saved', transaction_id = v_tx where id = d.id;
  return v_tx;
end;
$$;

revoke execute on function public.save_receipt_draft(uuid, uuid) from public, anon, authenticated;
grant execute on function public.save_receipt_draft(uuid, uuid) to service_role;
