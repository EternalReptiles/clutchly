-- Deaths and escapes: an animal can be marked Died or Escaped (with the date and an optional cause). Like Sold, they're
-- no longer owned: they don't count towards the free limit, feeds, or the waitlist. Safe to run again.
alter table animals add column if not exists lost_on date;
alter table animals add column if not exists lost_cause text check (lost_cause is null or length(lost_cause) <= 300);

create or replace function clutchly_gone(p_status text) returns boolean language sql immutable as $$
  select p_status in ('Sold', 'Died', 'Escaped')
$$;

create or replace function enforce_free_animal_limit() returns trigger language plpgsql security definer set search_path = public as $$
declare lim int; n int;
begin
  -- Only adding an owned animal, or turning a Sold, Died or Escaped animal back into an owned one, uses up a place.
  if clutchly_gone(new.status) then return new; end if;
  if tg_op = 'UPDATE' and not clutchly_gone(old.status) then return new; end if;
  if clutchly_pro(new.user_id) then return new; end if;
  perform pg_advisory_xact_lock(hashtext('animal-limit:' || new.user_id::text));
  select value into lim from app_limits where key = 'free_animals';
  select count(*) into n from animals where user_id = new.user_id and not clutchly_gone(status) and id <> new.id;
  if lim is not null and n >= lim then
    raise exception 'free_limit_reached: free accounts can have up to % animals (animals marked Sold do not count)', lim using errcode = 'P0001';
  end if;
  return new;
end $$;
revoke execute on function enforce_free_animal_limit() from public, anon, authenticated;

create or replace function clutchly_has_room(uid uuid) returns boolean language sql stable security definer set search_path = public as $$
  select clutchly_pro(uid) or (select count(*) from animals where user_id = uid and not clutchly_gone(status))
    < coalesce((select value from app_limits where key = 'free_animals'), 2147483647)
$$;

create or replace function waitlist_link_info(p_code text) returns jsonb language sql stable security definer set search_path = public as $$
  select jsonb_build_object('from_name', coalesce(w.from_name, l.full_name), 'mine', w.seller_id = auth.uid(),
    'species', coalesce((select jsonb_agg(distinct a.species order by a.species) from animals a where a.user_id = w.seller_id and not clutchly_gone(a.status)), '[]'))
  from waitlist_links w left join licences l on l.user_id = w.seller_id
  where w.code = clutchly_clean_code(p_code)
$$;

create or replace function request_batch(p_code text) returns integer language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid(); b text := clutchly_clean_code(p_code); n int; lim int;
begin
  if uid is null then raise exception 'not_signed_in' using errcode = 'P0001'; end if;
  perform 1 from transfers where batch = b for update;
  if not exists (select 1 from transfers t where t.batch = b and t.expires_at > now()
                 and exists (select 1 from animals where id = t.animal_id and user_id = t.seller_id)) then
    raise exception 'transfer_not_found' using errcode = 'P0001'; end if;
  if exists (select 1 from transfers where batch = b and seller_id = uid) then raise exception 'transfer_own_animal' using errcode = 'P0001'; end if;
  if not clutchly_licence_complete(uid) then raise exception 'licence_required' using errcode = 'P0001'; end if;
  if exists (select 1 from transfers where batch = b and accepted_at is null and expires_at > now() and requested_by is not null and requested_by <> uid) then
    raise exception 'transfer_requested' using errcode = 'P0001'; end if;
  select count(*) into n from transfers t where t.batch = b and t.accepted_at is null and t.expires_at > now() and t.requested_by is null
    and exists (select 1 from animals where id = t.animal_id and user_id = t.seller_id);
  if n = 0 then return 0; end if;
  if not clutchly_pro(uid) then
    select value into lim from app_limits where key = 'free_animals';
    if lim is not null and (select count(*) from animals where user_id = uid and not clutchly_gone(status)) + n > lim then
      raise exception 'free_limit_reached: free accounts can have up to % animals (animals marked Sold do not count)', lim using errcode = 'P0001'; end if;
  end if;
  update transfers t set requested_by = uid, requested_at = now(), buyer_licence = clutchly_licence_of(uid)
   where t.batch = b and t.accepted_at is null and t.expires_at > now() and t.requested_by is null
     and exists (select 1 from animals where id = t.animal_id and user_id = t.seller_id);
  return n;
end $$;
