-- Health log, food stock and cleaning reminders. Safe to run again.

-- Health records: vet visits, medications and treatments on an animal. A course (every N days, doses left) has a
-- due date for the next dose, shown on Overview until it's given.
create table if not exists health_records (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  animal_id uuid not null references animals on delete cascade,
  on_date date not null,
  kind text not null default 'Treatment' check (kind in ('Vet visit', 'Medication', 'Treatment', 'Other')),
  title text not null check (length(trim(title)) between 1 and 120),
  note text check (note is null or length(note) <= 1000),
  every_days int check (every_days is null or every_days between 1 and 365),
  doses_left int check (doses_left is null or doses_left between 0 and 100),
  due_on date,
  created_at timestamptz not null default now()
);
create index if not exists health_records_user on health_records (user_id, animal_id, on_date desc);
alter table health_records enable row level security;
drop policy if exists own on health_records;
create policy own on health_records for all to authenticated using (user_id = auth.uid())
  with check (user_id = auth.uid() and exists (select 1 from animals a where a.id = animal_id and a.user_id = auth.uid()));
grant select, insert, update, delete on health_records to authenticated;

-- Food stock: how many of each food you have. A feed logged as Fed with a food whose name matches an item takes one
-- off (and deleting that feed puts it back), so it stays right however the feed was logged, offline included.
create table if not exists food_stock (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  item text not null check (length(trim(item)) between 1 and 60),
  count int not null default 0 check (count >= 0),
  low_at int not null default 0 check (low_at >= 0),
  updated_at timestamptz not null default now()
);
create unique index if not exists food_stock_item on food_stock (user_id, lower(btrim(item)));
alter table food_stock enable row level security;
drop policy if exists own on food_stock;
create policy own on food_stock for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
grant select, insert, update, delete on food_stock to authenticated;

create or replace function clutchly_food_used() returns trigger language plpgsql security definer set search_path = public as $$
begin
  -- Recent feeds only: history copied in a handover or imported from a spreadsheet doesn't use up today's stock.
  if tg_op = 'INSERT' and new.kind = 'feed' and new.ok is true and nullif(btrim(coalesce(new.food, '')), '') is not null
     and new.on_date >= current_date - 30 and new.created_at > now() - interval '30 days' then
    update food_stock set count = greatest(count - 1, 0), updated_at = now()
     where user_id = new.user_id and lower(btrim(item)) = lower(btrim(new.food));
  elsif tg_op = 'DELETE' and old.kind = 'feed' and old.ok is true and nullif(btrim(coalesce(old.food, '')), '') is not null
     and old.on_date >= current_date - 30 and old.created_at > now() - interval '30 days' then
    update food_stock set count = count + 1, updated_at = now()
     where user_id = old.user_id and lower(btrim(item)) = lower(btrim(old.food));
  end if;
  return null;
end $$;
revoke execute on function clutchly_food_used() from public, anon, authenticated;
drop trigger if exists food_used on events;
create trigger food_used after insert or delete on events for each row execute function clutchly_food_used();

-- Cleaning: a "clean" entry in an animal's history, and how often (per species routine, or the animal's own).
alter table events drop constraint if exists events_kind_check;
alter table events add constraint events_kind_check check (kind in ('feed', 'shed', 'weight', 'in_shed', 'clean'));
alter table animals add column if not exists clean_every int check (clean_every is null or clean_every between 1 and 365);
alter table season_settings add column if not exists clean_every int check (clean_every is null or clean_every between 1 and 365);
