-- Morning notification for care: treatments due, enclosures due a clean, and food running low (one message).
-- A switch for it on the Account screen, and what the daily-digest function needs to work it out. Safe to run again.
alter table notification_settings add column if not exists care_due boolean not null default true;

-- animal_status gains the cleaning interval and the last clean (added at the end, so the view can be replaced).
create or replace view animal_status with (security_invoker = true) as
select a.id, a.user_id, a.name, a.species, a.sex, a.status, a.dob, a.feed_every, a.notes, a.created_at,
  (select max(e.on_date) from events e where e.animal_id = a.id and e.kind = 'feed') as last_feed,
  (select max(e.on_date) from events e where e.animal_id = a.id and e.kind = 'shed') as last_shed,
  (select e.grams from events e where e.animal_id = a.id and e.kind = 'weight' order by e.on_date desc limit 1) as last_weight,
  -- The latest In shed with no shed logged after it (same day: whichever was entered later).
  (select b.on_date from events b where b.animal_id = a.id and b.kind = 'in_shed'
     and not exists (select 1 from events s where s.animal_id = a.id and s.kind = 'shed' and (s.on_date, s.created_at) > (b.on_date, b.created_at))
   order by b.on_date desc, b.created_at desc limit 1) as in_shed,
  a.clean_every,
  (select max(e.on_date) from events e where e.animal_id = a.id and e.kind = 'clean') as last_clean
from animals a;

grant select on health_records, food_stock to service_role;
