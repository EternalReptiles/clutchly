-- Health, food stock and cleaning (migration 038): every line should read true / refused; none FAIL.
\set ON_ERROR_STOP 0
\set QUIET 1
reset role;
insert into auth.users (id, email) values ('00000000-0000-0000-0000-0000000000a7','a@x'),('00000000-0000-0000-0000-0000000000b7','b@x') on conflict do nothing;
insert into animals (id, user_id, name, species, sex) values ('00000000-0000-0000-0000-00000000aa01', '00000000-0000-0000-0000-0000000000a7', 'H1', 'Carpet python', 'Female'),
  ('00000000-0000-0000-0000-00000000bb01', '00000000-0000-0000-0000-0000000000b7', 'O1', 'Carpet python', 'Female');
set role authenticated; set request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000a7';
insert into health_records (animal_id, on_date, title, every_days, doses_left, due_on) values ('00000000-0000-0000-0000-00000000aa01', current_date, 'Mite spray', 7, 2, current_date + 7);
select 'owner sees health: ' || (count(*) = 1) from health_records;
do $$ begin insert into health_records (animal_id, on_date, title) values ('00000000-0000-0000-0000-00000000bb01', current_date, 'x'); raise notice 'FAIL other animal'; exception when others then raise notice 'record on someone else''s animal refused'; end $$;
insert into food_stock (item, count, low_at) values ('Medium rat', 10, 3);
do $$ begin insert into food_stock (item, count) values (' medium RAT ', 1); raise notice 'FAIL duplicate'; exception when others then raise notice 'duplicate food refused'; end $$;
insert into events (user_id, animal_id, kind, on_date, ok, food) values ('00000000-0000-0000-0000-0000000000a7', '00000000-0000-0000-0000-00000000aa01', 'feed', current_date, true, 'medium rat');
select 'fed takes one off: ' || (count = 9) from food_stock;
insert into events (user_id, animal_id, kind, on_date, ok, food) values ('00000000-0000-0000-0000-0000000000a7', '00000000-0000-0000-0000-00000000aa01', 'feed', current_date, false, 'Medium rat');
select 'refused does not: ' || (count = 9) from food_stock;
insert into events (user_id, animal_id, kind, on_date, ok, food) values ('00000000-0000-0000-0000-0000000000a7', '00000000-0000-0000-0000-00000000aa01', 'feed', current_date - 400, true, 'Medium rat');
select 'old feed does not: ' || (count = 9) from food_stock;
delete from events where kind = 'feed' and ok and on_date = current_date;
select 'deleting the feed puts it back: ' || (count = 10) from food_stock;
insert into events (user_id, animal_id, kind, on_date) values ('00000000-0000-0000-0000-0000000000a7', '00000000-0000-0000-0000-00000000aa01', 'clean', current_date);
select 'clean entry saved: ' || (count(*) = 1) from events where kind = 'clean';
update animals set clean_every = 30 where name = 'H1';
select 'animal clean interval: ' || (clean_every = 30) from animals where name = 'H1';
do $$ begin update animals set clean_every = 0 where name = 'H1'; raise notice 'FAIL zero'; exception when others then raise notice 'zero interval refused'; end $$;
set request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000b7';
select 'other user sees no health or food: ' || ((select count(*) from health_records) = 0 and (select count(*) from food_stock) = 0);
