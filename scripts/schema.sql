-- 1. Users
create table if not exists users (
  clerk_id text primary key,
  email text not null,
  name text,
  image_url text,
  currency text, -- null until onboarding completes
  created_at timestamp with time zone default now()
);

alter table users enable row level security;

create policy "Users can insert own row" on users
  for insert with check (clerk_id = auth.jwt()->>'sub');

create policy "Users can read own row" on users
  for select using (clerk_id = auth.jwt()->>'sub');

create policy "Users can update own row" on users
  for update using (clerk_id = auth.jwt()->>'sub');

-- 2. Accounts
create table if not exists accounts (
  id uuid default gen_random_uuid() primary key,
  user_id text not null references users(clerk_id) on delete cascade,
  name text not null,
  type text not null check (type in ('CASH', 'BANK', 'CREDIT_CARD', 'SAVINGS')),
  balance numeric not null default 0,
  is_default boolean not null default false,
  created_at timestamp with time zone default now()
);

alter table accounts enable row level security;

create policy "Users can manage own accounts" on accounts
  for all using (user_id = auth.jwt()->>'sub')
  with check (user_id = auth.jwt()->>'sub');

-- 3. Transactions
create table if not exists transactions (
  id uuid default gen_random_uuid() primary key,
  user_id text not null references users(clerk_id) on delete cascade,
  account_id uuid not null references accounts(id) on delete cascade,
  type text not null check (type in ('INCOME', 'EXPENSE')),
  amount numeric not null check (amount > 0),
  category text not null,
  description text,
  date timestamp with time zone not null default now(),
  status text not null default 'COMPLETED',
  input_method text not null default 'MANUAL' check (input_method in ('MANUAL', 'RECEIPT_SCAN', 'VOICE')),
  voice_transcript text,
  is_flagged boolean not null default false,
  flag_reason text,
  created_at timestamp with time zone default now(),
  updated_at timestamp with time zone default now()
);

alter table transactions enable row level security;

create policy "Users can manage own transactions" on transactions
  for all using (user_id = auth.jwt()->>'sub')
  with check (user_id = auth.jwt()->>'sub');

-- 4. Budgets (one monthly budget per user)
create table if not exists budgets (
  id uuid default gen_random_uuid() primary key,
  user_id text not null unique references users(clerk_id) on delete cascade,
  amount numeric not null check (amount >= 0),
  last_alert_sent timestamp with time zone,
  last_alert_threshold numeric, -- 80 or 100, resets each calendar month
  created_at timestamp with time zone default now(),
  updated_at timestamp with time zone default now()
);

alter table budgets enable row level security;

create policy "Users can manage own budget" on budgets
  for all using (user_id = auth.jwt()->>'sub')
  with check (user_id = auth.jwt()->>'sub');

-- 5. Running Balance Trigger
create or replace function apply_transaction_delta(p_account_id uuid, p_type text, p_amount numeric, p_sign int)
returns void language plpgsql as $$
declare
  delta numeric;
begin
  delta := case when p_type = 'INCOME' then p_amount else -p_amount end * p_sign;
  update accounts
  set balance = balance + delta
  where id = p_account_id;
end;
$$;

create or replace function sync_account_balance()
returns trigger language plpgsql as $$
begin
  if (TG_OP = 'INSERT') then
    perform apply_transaction_delta(NEW.account_id, NEW.type, NEW.amount, 1);
    return NEW;
  elsif (TG_OP = 'UPDATE') then
    perform apply_transaction_delta(OLD.account_id, OLD.type, OLD.amount, -1);
    perform apply_transaction_delta(NEW.account_id, NEW.type, NEW.amount, 1);
    return NEW;
  elsif (TG_OP = 'DELETE') then
    perform apply_transaction_delta(OLD.account_id, OLD.type, OLD.amount, -1);
    return OLD;
  end if;
  return null;
end;
$$;

drop trigger if exists trg_sync_account_balance on transactions;
create trigger trg_sync_account_balance
after insert or update or delete on transactions
for each row execute function sync_account_balance();

-- 6. Table Permissions for Clerk Authenticated Role
grant usage on schema public to authenticated;
grant select, insert, update, delete on table
  public.users,
  public.accounts,
  public.transactions,
  public.budgets
to authenticated;
