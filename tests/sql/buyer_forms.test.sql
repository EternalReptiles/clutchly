-- Buyer details forms (migration 029), like handover_batches.test.sql: every line should read true / refused; none FAIL.
\set ON_ERROR_STOP 0
\set QUIET 1
reset role;
insert into auth.users (id, email) values ('00000000-0000-0000-0000-0000000000f1','s@x'),('00000000-0000-0000-0000-0000000000f2','o@x') on conflict do nothing;
insert into licences (user_id, full_name, licence_no, address) values ('00000000-0000-0000-0000-0000000000f1','Sam Seller','WL1','1 St') on conflict do nothing;
create temp table r (k text, v text); grant all on r to authenticated, anon;
set role anon; set request.jwt.claim.sub = '';
do $$ begin perform create_buyer_form('x'); raise notice 'FAIL anon made a form'; exception when others then raise notice 'anon create refused'; end $$;
set role authenticated; set request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000f1';
insert into r select 'f', create_buyer_form('');
insert into r select 'g', create_buyer_form('Eternal Reptiles');
select 'from_name falls back to licence name: ' || (buyer_form_info((select v from r where k='f'))->>'from_name' = 'Sam Seller');
select 'from_name given: ' || (buyer_form_info((select v from r where k='g'))->>'from_name' = 'Eternal Reptiles');
select 'seller sees own forms = 2: ' || (count(*) = 2) from buyer_forms;
set role anon; set request.jwt.claim.sub = '';
do $$ begin perform count(*) from buyer_forms; raise notice 'FAIL anon can read the table'; exception when others then raise notice 'anon table read refused'; end $$;
select 'anon info (lowercase, dashed): ' || (buyer_form_info(lower(substr((select v from r where k='f'),1,5) || '-' || substr((select v from r where k='f'),6)))->>'submitted' = 'false');
do $$ begin perform submit_buyer_form((select v from r where k='f'), 'Jo', '', '2 St'); raise notice 'FAIL incomplete accepted'; exception when others then raise notice 'incomplete refused: %', sqlerrm; end $$;
do $$ begin perform submit_buyer_form((select v from r where k='f'), 'Jo', 'WL2', '2 St'); raise notice 'FAIL no expiry accepted'; exception when others then raise notice 'no expiry refused: %', sqlerrm; end $$;
select 'submit: ' || submit_buyer_form((select v from r where k='f'), ' Jo Buyer ', 'WL2', '2 St, Town', 'QLD', 'Advanced', '2027-06-30', '0400 000 000', 'jo@x');
do $$ begin perform submit_buyer_form((select v from r where k='f'), 'Evil', 'X', 'Y'); raise notice 'FAIL resubmit accepted'; exception when others then raise notice 'resubmit refused: %', sqlerrm; end $$;
select 'info submitted: ' || (buyer_form_info((select v from r where k='f'))->>'submitted' = 'true');
select 'unknown code null: ' || (buyer_form_info('ZZZZZZZZZZ') is null);
set role authenticated; set request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000f2';
select 'other user sees none: ' || (count(*) = 0) from buyer_forms;
with d as (delete from buyer_forms returning 1) select 'other user delete does nothing: ' || (count(*) = 0) from d;
set role authenticated; set request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000f1';
select 'seller reads answers: ' || (full_name = 'Jo Buyer' and licence_no = 'WL2' and region = 'QLD' and expires = '2027-06-30' and email = 'jo@x') from buyer_forms where code = (select v from r where k='f');
with d as (delete from buyer_forms where code = (select v from r where k='g') returning 1) select 'seller deletes: ' || (count(*) = 1) from d;
reset role;
update buyer_forms set expires_at = now() - interval '1 minute' where code = (select v from r where k='f');
select 'expired: info null: ' || (buyer_form_info((select v from r where k='f')) is null);
