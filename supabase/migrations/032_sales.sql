-- Sales and purchases: prices, and sales made with a buyer PDF (buyers who don't use the app). Handovers stay in
-- transfers; a handover's price is a row here with ref = its transfer code. Safe to run again.
create table if not exists sales (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  kind text not null check (kind in ('pdf', 'handover')),
  ref text,                                   -- handover: the transfer code
  sold_on date not null,
  animals jsonb not null default '[]',        -- [{ id, name, species }] at the time of sale
  buyer jsonb,                                -- { name, licence, expires, address } as typed or from a form
  price numeric(12, 2) check (price is null or price >= 0),   -- total for the sale, in dollars
  price_text text,                            -- as typed on the PDF, e.g. "$900 for all 3"
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, ref)
);
create index if not exists sales_user on sales (user_id, sold_on desc);
alter table sales enable row level security;
drop policy if exists own on sales;
create policy own on sales for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
grant select, insert, update, delete on sales to authenticated;
