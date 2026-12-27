-- Sales (migration 032): every line should read true / refused; none FAIL.
\set ON_ERROR_STOP 0
\set QUIET 1
reset role;
insert into auth.users (id, email) values ('00000000-0000-0000-0000-0000000000a1','a@x'),('00000000-0000-0000-0000-0000000000a2','b@x') on conflict do nothing;
set role authenticated; set request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000a1';
insert into sales (kind, sold_on, animals, price, price_text) values ('pdf', '2026-12-27', '[{"id":"x","name":"ER1","species":"Carpet python"}]', 900, '$900 for all 3');
insert into sales (kind, ref, sold_on, price) values ('handover', 'ABCDE23456', '2026-12-20', 450);
with x as (insert into sales (kind, ref, sold_on, price) values ('handover', 'ABCDE23456', '2026-12-20', 500) on conflict (user_id, ref) do update set price = excluded.price returning 1) select 'upsert handover price: ' || (count(*) = 1) from x;
select 'owner sees 2, price updated: ' || (count(*) = 2 and sum(price) = 1400) from sales;
do $$ begin insert into sales (kind, sold_on, price) values ('pdf', '2026-12-27', -5); raise notice 'FAIL negative price'; exception when others then raise notice 'negative price refused'; end $$;
do $$ begin insert into sales (user_id, kind, sold_on) values ('00000000-0000-0000-0000-0000000000a2', 'pdf', '2026-12-27'); raise notice 'FAIL wrote as someone else'; exception when others then raise notice 'other user_id refused'; end $$;
set request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000a2';
select 'other user sees none: ' || (count(*) = 0) from sales;
with u as (update sales set price = 1 returning 1) select 'other user update nothing: ' || (count(*) = 0) from u;
set role anon; set request.jwt.claim.sub = '';
do $$ begin perform count(*) from sales; raise notice 'FAIL anon read'; exception when others then raise notice 'anon read refused'; end $$;
