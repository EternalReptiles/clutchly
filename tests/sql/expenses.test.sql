-- Expenses (migration 036): every line should read true / refused; none FAIL.
\set ON_ERROR_STOP 0
\set QUIET 1
reset role;
insert into auth.users (id, email) values ('00000000-0000-0000-0000-0000000000e1','a@x'),('00000000-0000-0000-0000-0000000000e2','b@x') on conflict do nothing;
set role authenticated; set request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000e1';
insert into expenses (spent_on, amount, category, note) values ('2026-12-01', 45.50, 'Food', 'rats');
select 'owner sees 1: ' || (count(*) = 1) from expenses;
do $$ begin insert into expenses (spent_on, amount) values ('2026-12-01', -1); raise notice 'FAIL negative'; exception when others then raise notice 'negative refused'; end $$;
do $$ begin insert into expenses (user_id, spent_on, amount) values ('00000000-0000-0000-0000-0000000000e2', '2026-12-01', 1); raise notice 'FAIL other user row'; exception when others then raise notice 'other user row refused'; end $$;
set request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000e2';
select 'other user sees none: ' || (count(*) = 0) from expenses;
set role anon; set request.jwt.claim.sub = '';
do $$ begin perform count(*) from expenses; raise notice 'FAIL anon read'; exception when others then raise notice 'anon read refused'; end $$;
