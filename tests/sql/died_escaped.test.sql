-- Died and escaped (migration 037): every line should read true / refused; none FAIL.
\set ON_ERROR_STOP 0
\set QUIET 1
reset role;
insert into auth.users (id, email) values ('00000000-0000-0000-0000-0000000000d1','d@x') on conflict do nothing;
update app_limits set value = 2 where key = 'free_animals';
set role authenticated; set request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000d1';
insert into animals (user_id, name, species, sex) values ('00000000-0000-0000-0000-0000000000d1', 'A1', 'Carpet python', 'Female'), ('00000000-0000-0000-0000-0000000000d1', 'A2', 'Carpet python', 'Female');
do $$ begin insert into animals (user_id, name, species, sex) values ('00000000-0000-0000-0000-0000000000d1', 'A3', 'Carpet python', 'Female'); raise notice 'FAIL over limit'; exception when others then raise notice 'third animal refused'; end $$;
update animals set status = 'Died', lost_on = '2026-12-01', lost_cause = 'RI' where name = 'A1';
insert into animals (user_id, name, species, sex) values ('00000000-0000-0000-0000-0000000000d1', 'A3', 'Carpet python', 'Female');
select 'a died animal frees a place: ' || (count(*) = 3) from animals;
do $$ begin update animals set status = 'Active' where name = 'A1'; raise notice 'FAIL back from died'; exception when others then raise notice 'bringing it back over the limit refused'; end $$;
update animals set status = 'Escaped' where name = 'A2';
reset role; select 'room after an escape: ' || clutchly_has_room('00000000-0000-0000-0000-0000000000d1');
select 'cause saved: ' || (lost_cause = 'RI') from animals where name = 'A1' and user_id = '00000000-0000-0000-0000-0000000000d1';
reset role; update app_limits set value = 10 where key = 'free_animals';
