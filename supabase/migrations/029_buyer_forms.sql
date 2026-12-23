-- Buyer details forms: a seller sends a buyer who doesn't use Clutchly a link to a form for their wildlife licence
-- details. The buyer fills it in without an account; only the seller can read the answers, to put on a buyer PDF.
-- Safe to run again.
create table if not exists buyer_forms (
  code text primary key,                                   -- random, in the link (same style as handover codes)
  seller_id uuid not null references auth.users on delete cascade,
  from_name text,                                          -- shown to the buyer: who's asking
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default now() + interval '30 days',
  submitted_at timestamptz,
  full_name text, licence_no text, region text, licence_class text, expires date, address text, phone text, email text
);
create index if not exists buyer_forms_seller on buyer_forms (seller_id, created_at desc);
alter table buyer_forms enable row level security;
-- The seller sees and deletes their own forms. Making and filling in go through the functions below.
drop policy if exists buyer_forms_read on buyer_forms;
create policy buyer_forms_read on buyer_forms for select to authenticated using (seller_id = auth.uid());
drop policy if exists buyer_forms_delete on buyer_forms;
create policy buyer_forms_delete on buyer_forms for delete to authenticated using (seller_id = auth.uid());
grant select, delete on buyer_forms to authenticated;

create or replace function create_buyer_form(p_from_name text) returns text language plpgsql security definer set search_path = public as $$
declare c text;
begin
  if auth.uid() is null then raise exception 'not_signed_in'; end if;
  if (select count(*) from buyer_forms where seller_id = auth.uid() and created_at > now() - interval '1 day') >= 50 then
    raise exception 'too_many_forms'; end if;
  loop
    c := clutchly_transfer_code();
    begin
      insert into buyer_forms (code, seller_id, from_name) values (c, auth.uid(), nullif(left(trim(coalesce(p_from_name, '')), 80), ''));
      return c;
    exception when unique_violation then null; end;
  end loop;
end $$;

-- What the form page shows: who's asking, and whether it's already filled in. Null if no such form, or expired.
create or replace function buyer_form_info(p_code text) returns jsonb language sql stable security definer set search_path = public as $$
  select jsonb_build_object('from_name', coalesce(f.from_name, l.full_name), 'submitted', f.submitted_at is not null,
    'expires_at', f.expires_at, 'mine', f.seller_id = auth.uid())
  from buyer_forms f left join licences l on l.user_id = f.seller_id
  where f.code = clutchly_clean_code(p_code) and f.expires_at > now()
$$;

-- The buyer sends their details. Once only: to change them, the seller sends a new form.
create or replace function submit_buyer_form(p_code text, p_full_name text, p_licence_no text, p_address text,
  p_region text default null, p_licence_class text default null, p_expires date default null, p_phone text default null,
  p_email text default null) returns boolean language plpgsql security definer set search_path = public as $$
declare f buyer_forms;
begin
  select * into f from buyer_forms where code = clutchly_clean_code(p_code) and expires_at > now() for update;
  if not found then raise exception 'form_not_found'; end if;
  if f.submitted_at is not null then raise exception 'form_submitted'; end if;
  if coalesce(trim(p_full_name), '') = '' or coalesce(trim(p_licence_no), '') = '' or coalesce(trim(p_address), '') = '' then
    raise exception 'form_incomplete'; end if;
  update buyer_forms set submitted_at = now(),
    full_name = left(trim(p_full_name), 120), licence_no = left(trim(p_licence_no), 60), address = left(trim(p_address), 300),
    region = nullif(left(trim(coalesce(p_region, '')), 20), ''), licence_class = nullif(left(trim(coalesce(p_licence_class, '')), 60), ''),
    expires = p_expires, phone = nullif(left(trim(coalesce(p_phone, '')), 40), ''), email = nullif(left(trim(coalesce(p_email, '')), 200), '')
  where code = f.code;
  return true;
end $$;

revoke execute on function create_buyer_form(text) from public, anon;
grant execute on function create_buyer_form(text) to authenticated;
grant execute on function buyer_form_info(text), submit_buyer_form(text, text, text, text, text, text, date, text, text) to anon, authenticated;
