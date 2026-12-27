-- Waitlist (migration 033): every line should read true / refused; none FAIL.
\set ON_ERROR_STOP 0
\set QUIET 1
reset role;
insert into auth.users (id, email) values ('00000000-0000-0000-0000-0000000000b1','a@x'),('00000000-0000-0000-0000-0000000000b2','b@x') on conflict do nothing;
set role authenticated; set request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000b1';
insert into waitlist (name, species, sex, wants) values ('Jo', 'Carpet python', 'Female', 'jaguar');
select 'owner sees 1: ' || (count(*) = 1) from waitlist;
do $$ begin insert into waitlist (name, sex) values ('X', 'Unknown'); raise notice 'FAIL bad sex'; exception when others then raise notice 'bad sex refused'; end $$;
do $$ begin insert into waitlist (name) values ('  '); raise notice 'FAIL blank name'; exception when others then raise notice 'blank name refused'; end $$;
set request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000b2';
select 'other user sees none: ' || (count(*) = 0) from waitlist;
set role anon; set request.jwt.claim.sub = '';
do $$ begin perform count(*) from waitlist; raise notice 'FAIL anon read'; exception when others then raise notice 'anon read refused'; end $$;
