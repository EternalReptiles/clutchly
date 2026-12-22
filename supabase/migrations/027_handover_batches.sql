-- Bulk handover: one link for several animals going to the same buyer.
-- A batch is a group of ordinary handovers (one per animal, as from create_transfer) sharing a batch code, which
-- is the code in the link. The buyer asks for them all at once; the seller approves them (the app approves each
-- one through the handover-approve Edge Function, so photos are copied as usual) or declines them. Each animal's
-- own handover still works on its own (its page shows it like any other). Safe to run again.

alter table transfers add column if not exists batch text;
create index if not exists transfers_batch on transfers (batch);

-- Seller: make one link for several of their animals. Reuses an animal's open link if it has one (moving it into
-- this batch) unless someone has already asked for it. Returns the batch code.
create or replace function create_transfer_batch(p_animals uuid[], p_from_name text default null, p_include_notes boolean default false)
returns text language plpgsql security definer set search_path = public as $$
declare b text; aid uuid; c text;
begin
  if auth.uid() is null then raise exception 'not_signed_in' using errcode = 'P0001'; end if;
  if coalesce(array_length(p_animals, 1), 0) < 1 then raise exception 'transfer_not_found' using errcode = 'P0001'; end if;
  if array_length(p_animals, 1) > 100 then raise exception 'batch_too_big' using errcode = 'P0001'; end if;
  if not clutchly_licence_complete(auth.uid()) then raise exception 'licence_required' using errcode = 'P0001'; end if;
  if exists (select 1 from unnest(p_animals) x where not exists (select 1 from animals where animals.id = x and user_id = auth.uid())) then
    raise exception 'transfer_not_found' using errcode = 'P0001'; end if;
  if exists (select 1 from transfers where animal_id = any(p_animals) and seller_id = auth.uid() and accepted_at is null
             and expires_at > now() and requested_by is not null) then
    raise exception 'batch_has_request' using errcode = 'P0001'; end if;
  -- A code no single handover or batch uses.
  loop
    b := clutchly_transfer_code();
    exit when not exists (select 1 from transfers where code = b or batch = b);
  end loop;
  foreach aid in array (select array_agg(distinct x) from unnest(p_animals) x) loop
    c := create_transfer(aid, p_from_name, p_include_notes);
    update transfers set batch = b, expires_at = now() + interval '30 days' where code = c;
  end loop;
  return b;
end $$;

-- Anyone with the batch code (signed in or not): who it's from and each animal's preview (as transfer_preview).
-- Null if the code isn't a batch, or every handover in it has expired or been cancelled.
create or replace function batch_preview(p_code text) returns jsonb language sql stable security definer set search_path = public as $$
  select case when count(*) = 0 then null else jsonb_build_object(
    'code', clutchly_clean_code(p_code), 'from_name', min(t.from_name), 'expires_at', max(t.expires_at),
    'mine', bool_or(t.seller_id = auth.uid()),
    'items', jsonb_agg(transfer_preview(t.code) || jsonb_build_object('code', t.code) order by t.animal_name)) end
  from transfers t
  where t.batch = clutchly_clean_code(p_code) and t.expires_at > now() and t.animal_id is not null
$$;

-- Buyer: ask for every animal in the batch still waiting (the seller then approves). Returns how many were asked for.
-- Needs room on the buyer's plan for all of them at once.
create or replace function request_batch(p_code text) returns int language plpgsql security definer set search_path = public as $$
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
    if lim is not null and (select count(*) from animals where user_id = uid and status <> 'Sold') + n > lim then
      raise exception 'free_limit_reached: free accounts can have up to % animals (animals marked Sold do not count)', lim using errcode = 'P0001'; end if;
  end if;
  update transfers t set requested_by = uid, requested_at = now(), buyer_licence = clutchly_licence_of(uid)
   where t.batch = b and t.accepted_at is null and t.expires_at > now() and t.requested_by is null
     and exists (select 1 from animals where id = t.animal_id and user_id = t.seller_id);
  return n;
end $$;

-- Buyer: take back the request for the whole batch.
create or replace function withdraw_batch(p_code text) returns void language sql security definer set search_path = public as $$
  update transfers set requested_by = null, requested_at = null, buyer_licence = null
   where batch = clutchly_clean_code(p_code) and requested_by = auth.uid() and accepted_at is null
$$;
-- Seller: decline the whole batch's request (the link works again), or cancel the whole link.
create or replace function decline_batch(p_code text) returns void language sql security definer set search_path = public as $$
  update transfers set requested_by = null, requested_at = null, buyer_licence = null
   where batch = clutchly_clean_code(p_code) and seller_id = auth.uid() and accepted_at is null
$$;
create or replace function cancel_batch(p_code text) returns void language sql security definer set search_path = public as $$
  delete from transfers where batch = clutchly_clean_code(p_code) and seller_id = auth.uid() and accepted_at is null
$$;

revoke all on function create_transfer_batch(uuid[], text, boolean), batch_preview(text), request_batch(text), withdraw_batch(text),
  decline_batch(text), cancel_batch(text) from public, anon, authenticated;
grant execute on function batch_preview(text) to anon, authenticated;
grant execute on function create_transfer_batch(uuid[], text, boolean), request_batch(text), withdraw_batch(text), decline_batch(text),
  cancel_batch(text) to authenticated;
