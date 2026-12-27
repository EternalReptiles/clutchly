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

-- Waitlist link (migration 035)
reset role;
set role authenticated; set request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000b1';
select set_config('t.code', waitlist_link('Eternal Reptiles'), false) is not null;
select 'same code again: ' || (waitlist_link('x') = current_setting('t.code'));
set role anon; set request.jwt.claim.sub = '';
select 'info for anon: ' || ((waitlist_link_info(current_setting('t.code')) ->> 'from_name') = 'Eternal Reptiles');
select 'join: ' || join_waitlist(current_setting('t.code'), 'Kim', '0400 111 222', 'Carpet python', 'Female', 'jaguar');
do $$ begin perform join_waitlist(current_setting('t.code'), 'Kim', ''); raise notice 'FAIL no contact'; exception when others then raise notice 'no contact refused'; end $$;
do $$ begin perform join_waitlist('NOPE000000', 'Kim', 'x'); raise notice 'FAIL bad code'; exception when others then raise notice 'bad code refused'; end $$;
do $$ begin perform waitlist_link('x'); raise notice 'FAIL anon make link'; exception when others then raise notice 'anon make link refused'; end $$;
set role authenticated; set request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000b1';
select 'seller sees joined entry: ' || (count(*) = 1) from waitlist where from_link and name = 'Kim' and contact = '0400 111 222';
select 'new link replaces old: ' || (waitlist_link('x', true) <> current_setting('t.code'));
select 'old link off: ' || (waitlist_link_info(current_setting('t.code')) is null);
set request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000b2';
select 'other user sees no link rows: ' || (count(*) = 0) from waitlist_links;
