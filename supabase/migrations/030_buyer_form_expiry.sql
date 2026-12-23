-- Buyer details forms: the licence expiry date is required (with name, licence number and address). Safe to run again.
create or replace function submit_buyer_form(p_code text, p_full_name text, p_licence_no text, p_address text,
  p_region text default null, p_licence_class text default null, p_expires date default null, p_phone text default null,
  p_email text default null) returns boolean language plpgsql security definer set search_path = public as $$
declare f buyer_forms;
begin
  select * into f from buyer_forms where code = clutchly_clean_code(p_code) and expires_at > now() for update;
  if not found then raise exception 'form_not_found'; end if;
  if f.submitted_at is not null then raise exception 'form_submitted'; end if;
  if coalesce(trim(p_full_name), '') = '' or coalesce(trim(p_licence_no), '') = '' or coalesce(trim(p_address), '') = ''
    or p_expires is null then raise exception 'form_incomplete'; end if;
  update buyer_forms set submitted_at = now(),
    full_name = left(trim(p_full_name), 120), licence_no = left(trim(p_licence_no), 60), address = left(trim(p_address), 300),
    region = nullif(left(trim(coalesce(p_region, '')), 20), ''), licence_class = nullif(left(trim(coalesce(p_licence_class, '')), 60), ''),
    expires = p_expires, phone = nullif(left(trim(coalesce(p_phone, '')), 40), ''), email = nullif(left(trim(coalesce(p_email, '')), 200), '')
  where code = f.code;
  return true;
end $$;
