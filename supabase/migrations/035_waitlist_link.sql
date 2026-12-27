-- A public waitlist link: people add themselves to a seller's waitlist without an account (Animals > Waitlist >
-- Your waitlist link). One link per seller; making a new one turns the old one off. The seller gets an email (seller-notify).
-- Safe to run again.
create table if not exists waitlist_links (
  code text primary key,
  seller_id uuid not null unique references auth.users on delete cascade,
  from_name text,
  created_at timestamptz not null default now()
);
alter table waitlist_links enable row level security;
drop policy if exists waitlist_links_own on waitlist_links;
create policy waitlist_links_own on waitlist_links for select to authenticated using (seller_id = auth.uid());
drop policy if exists waitlist_links_delete on waitlist_links;
create policy waitlist_links_delete on waitlist_links for delete to authenticated using (seller_id = auth.uid());
grant select, delete on waitlist_links to authenticated;
alter table waitlist add column if not exists from_link boolean not null default false;

-- The seller's link code: the current one, or a new one (p_new: replace it, turning the old link off).
create or replace function waitlist_link(p_from_name text default null, p_new boolean default false) returns text
language plpgsql security definer set search_path = public as $$
declare c text;
begin
  if auth.uid() is null then raise exception 'not_signed_in'; end if;
  if not p_new then
    select code into c from waitlist_links where seller_id = auth.uid();
    if found then return c; end if;
  end if;
  delete from waitlist_links where seller_id = auth.uid();
  loop
    c := clutchly_transfer_code();
    begin
      insert into waitlist_links (code, seller_id, from_name) values (c, auth.uid(), nullif(left(trim(coalesce(p_from_name, '')), 80), ''));
      return c;
    exception when unique_violation then null; end;
  end loop;
end $$;

-- What the join page shows: who it's for, and the species they keep (to pick from). Null if no such link.
create or replace function waitlist_link_info(p_code text) returns jsonb language sql stable security definer set search_path = public as $$
  select jsonb_build_object('from_name', coalesce(w.from_name, l.full_name), 'mine', w.seller_id = auth.uid(),
    'species', coalesce((select jsonb_agg(distinct a.species order by a.species) from animals a where a.user_id = w.seller_id and a.status <> 'Sold'), '[]'))
  from waitlist_links w left join licences l on l.user_id = w.seller_id
  where w.code = clutchly_clean_code(p_code)
$$;

create or replace function join_waitlist(p_code text, p_name text, p_contact text, p_species text default null,
  p_sex text default 'Any', p_wants text default null, p_notes text default null) returns boolean
language plpgsql security definer set search_path = public as $$
declare w waitlist_links;
begin
  select * into w from waitlist_links where code = clutchly_clean_code(p_code);
  if not found then raise exception 'link_not_found'; end if;
  if coalesce(trim(p_name), '') = '' or coalesce(trim(p_contact), '') = '' then raise exception 'join_incomplete'; end if;
  if (select count(*) from waitlist where user_id = w.seller_id and from_link and created_at > now() - interval '1 day') >= 30 then
    raise exception 'too_many_joins'; end if;
  insert into waitlist (user_id, name, contact, species, sex, wants, notes, from_link) values (w.seller_id,
    left(trim(p_name), 120), left(trim(p_contact), 200), nullif(left(trim(coalesce(p_species, '')), 80), ''),
    case when p_sex in ('Female', 'Male') then p_sex else 'Any' end,
    nullif(left(trim(coalesce(p_wants, '')), 200), ''), nullif(left(trim(coalesce(p_notes, '')), 500), ''), true);
  return true;
end $$;
revoke execute on function waitlist_link(text, boolean) from public, anon;
grant execute on function waitlist_link(text, boolean) to authenticated;
grant execute on function waitlist_link_info(text), join_waitlist(text, text, text, text, text, text, text) to anon, authenticated;

-- Email the seller (seller-notify, as in migration 031).
create or replace function clutchly_waitlist_joined() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.from_link then perform clutchly_notify_seller(jsonb_build_object('kind', 'waitlist', 'code', new.id::text)); end if;
  return new;
end $$;
drop trigger if exists waitlist_joined on waitlist;
create trigger waitlist_joined after insert on waitlist for each row execute function clutchly_waitlist_joined();
revoke execute on function clutchly_waitlist_joined() from public, anon, authenticated;
grant select on waitlist to service_role;
