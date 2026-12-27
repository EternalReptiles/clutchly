-- Expenses (Account > Sales and purchases > Expenses): what you spend, so the yearly totals show profit. Safe to run again.
create table if not exists expenses (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  spent_on date not null,
  amount numeric(12, 2) not null check (amount >= 0),
  category text not null default 'Other' check (length(category) between 1 and 40),
  note text check (note is null or length(note) <= 300),
  created_at timestamptz not null default now()
);
create index if not exists expenses_user on expenses (user_id, spent_on desc);
alter table expenses enable row level security;
drop policy if exists own on expenses;
create policy own on expenses for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
grant select, insert, update, delete on expenses to authenticated;
