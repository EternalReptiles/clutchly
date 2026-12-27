-- Emails the seller when a buyer acts: fills in a buyer details form (029), or asks for animals on a handover link
-- (single or bulk). Triggers call the seller-notify Edge Function through pg_net with the cron secret (see 004);
-- the function looks things up with the service role and sends through Resend. Safe to run again.

-- On/off (Account > Notifications). Default on.
alter table notification_settings add column if not exists email_buyers boolean not null default true;

-- One email per event, even when a bulk request updates several rows at once (the function records each one here).
create table if not exists seller_notices (key text primary key, created_at timestamptz not null default now());
alter table seller_notices enable row level security;   -- no policies: only the service role uses it
grant select, insert, delete on seller_notices to service_role;
grant select on buyer_forms, transfers, notification_settings to service_role;

create or replace function clutchly_notify_seller(p jsonb) returns void language plpgsql security definer set search_path = public as $$
begin
  perform net.http_post(
    url := 'https://oybgqvhuromskcwcjyft.supabase.co/functions/v1/seller-notify',
    headers := jsonb_build_object('Content-Type', 'application/json',
      'x-cron-secret', (select decrypted_secret from vault.decrypted_secrets where name = 'clutchly_cron_secret')),
    body := p, timeout_milliseconds := 10000);
exception when others then null;   -- an email must never stop the buyer's form or request going through
end $$;
revoke execute on function clutchly_notify_seller(jsonb) from public, anon, authenticated;

create or replace function clutchly_form_submitted() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if old.submitted_at is null and new.submitted_at is not null then
    perform clutchly_notify_seller(jsonb_build_object('kind', 'form', 'code', new.code));
  end if;
  return new;
end $$;
drop trigger if exists buyer_form_submitted on buyer_forms;
create trigger buyer_form_submitted after update of submitted_at on buyer_forms for each row execute function clutchly_form_submitted();

create or replace function clutchly_transfer_requested() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if old.requested_by is null and new.requested_by is not null and new.accepted_at is null then
    perform clutchly_notify_seller(jsonb_build_object('kind', 'request', 'code', new.code));
  end if;
  return new;
end $$;
drop trigger if exists transfer_requested on transfers;
create trigger transfer_requested after update of requested_by on transfers for each row execute function clutchly_transfer_requested();
revoke execute on function clutchly_form_submitted(), clutchly_transfer_requested() from public, anon, authenticated;
