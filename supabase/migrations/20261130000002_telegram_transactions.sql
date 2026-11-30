-- Feature 002: Telegram linking and transactions
-- See specs/002-telegram-bot/data-model.md

-- ---------------------------------------------------------------------------
-- Categories (global seed; custom categories arrive in feature 005)
-- ---------------------------------------------------------------------------

create table public.categories (
  id text primary key check (id ~ '^[a-z_]{2,20}$'),
  kind text not null check (kind in ('expense', 'income')),
  name text not null,
  emoji text not null,
  sort smallint not null
);

insert into public.categories (id, kind, name, emoji, sort) values
  ('food',            'expense', 'Alimentación',            '🍽️', 10),
  ('transport',       'expense', 'Transporte',              '🚌', 20),
  ('housing',         'expense', 'Vivienda',                '🏠', 30),
  ('utilities',       'expense', 'Servicios',               '💡', 40),
  ('health',          'expense', 'Salud',                   '🩺', 50),
  ('education',       'expense', 'Educación',               '📚', 60),
  ('entertainment',   'expense', 'Entretenimiento',         '🎉', 70),
  ('shopping',        'expense', 'Compras',                 '🛍️', 80),
  ('debt',            'expense', 'Deudas',                  '💳', 90),
  ('pets',            'expense', 'Mascotas',                '🐾', 100),
  ('other_expense',   'expense', 'Otros',                   '📦', 110),
  ('salary',          'income',  'Salario',                 '💼', 10),
  ('sales',           'income',  'Ventas',                  '🧾', 20),
  ('transfers_in',    'income',  'Transferencias recibidas','🔁', 30),
  ('other_income',    'income',  'Otros ingresos',          '➕', 40);

-- ---------------------------------------------------------------------------
-- Transactions
-- ---------------------------------------------------------------------------

create table public.transactions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  kind text not null check (kind in ('expense', 'income')),
  amount bigint not null check (amount between 1 and 999999999),
  occurred_on date not null,
  description text not null check (char_length(description) between 1 and 200),
  category_id text not null references public.categories (id),
  source text not null check (source in ('telegram_text', 'telegram_photo', 'web')),
  raw_text text check (raw_text is null or char_length(raw_text) <= 1000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index transactions_user_date_idx
  on public.transactions (user_id, occurred_on desc, created_at desc);

create trigger transactions_set_updated_at
before update on public.transactions
for each row execute function public.set_updated_at();

-- The category must match the transaction kind.
create function public.check_transaction_category()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if not exists (
    select 1 from public.categories c where c.id = new.category_id and c.kind = new.kind
  ) then
    raise exception 'category_kind_mismatch';
  end if;
  return new;
end;
$$;

create trigger transactions_check_category
before insert or update of kind, category_id on public.transactions
for each row execute function public.check_transaction_category();

-- ---------------------------------------------------------------------------
-- Telegram
-- ---------------------------------------------------------------------------

create table public.telegram_links (
  user_id uuid primary key references public.profiles (id) on delete cascade,
  telegram_user_id bigint not null unique,
  chat_id bigint not null,
  username text,
  linked_at timestamptz not null default now()
);

create table public.telegram_link_tokens (
  token_hash text primary key check (token_hash ~ '^[0-9a-f]{64}$'),
  user_id uuid not null references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default (now() + interval '10 minutes'),
  used_at timestamptz
);

create index telegram_link_tokens_user_idx on public.telegram_link_tokens (user_id);

create table public.telegram_updates (
  update_id bigint primary key,
  telegram_user_id bigint,
  received_at timestamptz not null default now()
);

create index telegram_updates_user_idx on public.telegram_updates (telegram_user_id, received_at desc);

-- ---------------------------------------------------------------------------
-- RLS and grants
-- ---------------------------------------------------------------------------

alter table public.categories enable row level security;
alter table public.transactions enable row level security;
alter table public.telegram_links enable row level security;
alter table public.telegram_link_tokens enable row level security;
alter table public.telegram_updates enable row level security;

revoke all on public.categories, public.transactions, public.telegram_links,
  public.telegram_link_tokens, public.telegram_updates
  from anon, authenticated;

grant select on public.categories to authenticated;
create policy categories_read on public.categories
  for select to authenticated using (true);

grant select, insert, delete on public.transactions to authenticated;
grant update (kind, amount, occurred_on, description, category_id) on public.transactions to authenticated;

create policy transactions_select_own on public.transactions
  for select to authenticated using (user_id = (select auth.uid()));
create policy transactions_insert_own on public.transactions
  for insert to authenticated with check (user_id = (select auth.uid()));
create policy transactions_update_own on public.transactions
  for update to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));
create policy transactions_delete_own on public.transactions
  for delete to authenticated using (user_id = (select auth.uid()));

grant select, delete on public.telegram_links to authenticated;
create policy telegram_links_select_own on public.telegram_links
  for select to authenticated using (user_id = (select auth.uid()));
create policy telegram_links_delete_own on public.telegram_links
  for delete to authenticated using (user_id = (select auth.uid()));

-- telegram_link_tokens and telegram_updates: server only (no policies).

-- ---------------------------------------------------------------------------
-- Linking (server only)
-- ---------------------------------------------------------------------------

create function public.link_telegram(
  p_token_hash text,
  p_telegram_user_id bigint,
  p_chat_id bigint,
  p_username text
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user uuid;
begin
  select user_id into v_user
  from public.telegram_link_tokens
  where token_hash = p_token_hash and used_at is null and expires_at > now()
  for update;

  if v_user is null then
    raise exception 'invalid_token';
  end if;

  if exists (
    select 1 from public.telegram_links
    where telegram_user_id = p_telegram_user_id and user_id <> v_user
  ) then
    raise exception 'telegram_taken';
  end if;

  insert into public.telegram_links (user_id, telegram_user_id, chat_id, username, linked_at)
  values (v_user, p_telegram_user_id, p_chat_id, p_username, now())
  on conflict (user_id) do update
    set telegram_user_id = excluded.telegram_user_id,
        chat_id = excluded.chat_id,
        username = excluded.username,
        linked_at = now();

  update public.telegram_link_tokens set used_at = now() where token_hash = p_token_hash;

  return v_user;
end;
$$;

revoke execute on function
  public.check_transaction_category(),
  public.link_telegram(text, bigint, bigint, text)
from public, anon, authenticated;

grant execute on function public.link_telegram(text, bigint, bigint, text) to service_role;
