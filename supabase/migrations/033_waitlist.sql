-- Buyer waitlist: who wants what (species, sex, genes), so a matching animal can be offered to them. Safe to run again.
create table if not exists waitlist (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  name text not null check (length(trim(name)) between 1 and 120),
  contact text,                 -- phone, email or social handle
  species text,                 -- null: any species
  sex text not null default 'Any' check (sex in ('Any', 'Female', 'Male')),
  wants text,                   -- genes or words to match, e.g. "jaguar het albino"
  notes text,
  created_at timestamptz not null default now(),
  done_at timestamptz           -- sorted out (sold them one, or they're no longer after one)
);
create index if not exists waitlist_user on waitlist (user_id, created_at);
alter table waitlist enable row level security;
drop policy if exists own on waitlist;
create policy own on waitlist for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
grant select, insert, update, delete on waitlist to authenticated;
