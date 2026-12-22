-- Bulk handover (migration 027) against a scratch local Postgres, no Supabase needed:
--   createdb t && psql -d t -f tests/sql/supabase_stub.sql && psql -d t -f supabase/schema.sql
--   for f in supabase/migrations/*.sql; do psql -d t -f $f; done      (004's pg_cron and 014's gene_merge errors are expected)
--   psql -d t -tA -f tests/sql/handover_batches.test.sql            (every line should read true / refused; none FAIL)
\set ON_ERROR_STOP 0
\set QUIET 1
reset role;
insert into auth.users (id, email) values ('00000000-0000-0000-0000-00000000000a','s@x'),('00000000-0000-0000-0000-00000000000b','b@x'),('00000000-0000-0000-0000-00000000000c','c@x'),('00000000-0000-0000-0000-00000000000d','d@x');
insert into licences (user_id, full_name, licence_no, address) values ('00000000-0000-0000-0000-00000000000a','Sam Seller','WL1','1 St'),('00000000-0000-0000-0000-00000000000b','Bo Buyer','WL2','2 St'),('00000000-0000-0000-0000-00000000000c','Cy Other','WL3','3 St'),('00000000-0000-0000-0000-00000000000d','Di Full','WL4','4 St');
create temp table ids as select * from (values ('A1'),('A2'),('A3'),('A4')) v(n);
insert into animals (user_id, name, species, sex, status) select '00000000-0000-0000-0000-00000000000a', n, 'Carpet python', 'Female', 'Active' from ids;
insert into animals (user_id, name, species, sex, status) select '00000000-0000-0000-0000-00000000000d', 'D'||g, 'Carpet python', 'Male', 'Active' from generate_series(1,9) g;
insert into events (user_id, animal_id, kind, on_date, ok) select user_id, id, 'feed', '2026-12-01', true from animals where name in ('A1','A2');
grant select on ids to authenticated, anon;
create temp table r (k text, v text); grant all on r to authenticated, anon;
-- seller makes a batch of A1..A3
set role authenticated; set request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000a';
insert into r select 'batch', create_transfer_batch((select array_agg(id) from animals where name in ('A1','A2','A3','A1')), 'ER', false);
select 'count rows in batch = 3: ' || (count(*) = 3) from transfers where batch = (select v from r where k='batch');
select 'single preview null for batch code: ' || (transfer_preview((select v from r where k='batch')) is null);
select 'seller preview mine: ' || (batch_preview((select v from r where k='batch'))->>'mine');
-- anon preview
set role anon; set request.jwt.claim.sub = '';
select 'anon preview items = 3: ' || (jsonb_array_length(batch_preview(lower((select v from r where k='batch')))->'items') = 3);
select 'anon preview A1 feeds=1: ' || ((batch_preview((select v from r where k='batch'))->'items'->0->>'feeds') = '1') || ' from=' || (batch_preview((select v from r where k='batch'))->>'from_name');
select 'anon cannot request: ' || coalesce((select 'ok' from (select request_batch('x')) z), 'n/a');
-- seller can't request own
set role authenticated; set request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000a';
do $$ begin perform request_batch((select v from r where k='batch')); raise notice 'FAIL own request allowed'; exception when others then raise notice 'own request refused: %', sqlerrm; end $$;
-- buyer D has 9 animals: 9+3 > 10
set request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000d';
do $$ begin perform request_batch((select v from r where k='batch')); raise notice 'FAIL limit not checked'; exception when others then raise notice 'full buyer refused: %', left(sqlerrm, 40); end $$;
-- buyer B requests
set request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000b';
select 'buyer requested n=3: ' || (request_batch((select v from r where k='batch')) = 3);
select 'buyer sees requested_by_me: ' || bool_and((i->>'requested_by_me')::boolean) from jsonb_array_elements(batch_preview((select v from r where k='batch'))->'items') i;
select 'buyer can read rows: ' || count(*) from transfers where batch = (select v from r where k='batch');
-- other C refused
set request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000c';
do $$ begin perform request_batch((select v from r where k='batch')); raise notice 'FAIL other allowed'; exception when others then raise notice 'other refused: %', sqlerrm; end $$;
-- withdraw and request again
set request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000b';
select withdraw_batch((select v from r where k='batch'));
select 'withdrawn: ' || (count(*) = 0) from transfers where batch = (select v from r where k='batch') and requested_by is not null;
set request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000c';
select 'C requests after withdraw n=3: ' || (request_batch((select v from r where k='batch')) = 3);
set request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000a';
select decline_batch((select v from r where k='batch'));
select 'declined: ' || (count(*) = 0) from transfers where batch = (select v from r where k='batch') and requested_by is not null;
set request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000b';
select 'B requests again n=3: ' || (request_batch((select v from r where k='batch')) = 3);
-- seller approves each
set request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000a';
select 'approve ' || t.animal_name || ': ' || (approve_transfer(t.code)->>'new_animal_id' is not null) from transfers t where batch = (select v from r where k='batch') order by animal_name;
select 'seller animals sold: ' || string_agg(name || '=' || status, ',' order by name) from animals where user_id = '00000000-0000-0000-0000-00000000000a';
set request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000b';
select 'buyer has: ' || string_agg(name, ',' order by name) || ' feeds=' || (select count(*) from events where user_id = auth.uid()) from animals where user_id = auth.uid();
select 'buyer preview has new ids: ' || bool_and(i->>'new_animal_id' is not null) from jsonb_array_elements(batch_preview((select v from r where k='batch'))->'items') i;
select 'request again returns 0: ' || request_batch((select v from r where k='batch'));
-- individual request blocks a new batch; cancel works
set request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000a';
insert into r select 'single', create_transfer((select id from animals where name='A4' and user_id = auth.uid()), 'ER', false);
set request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000c';
select accept_transfer((select v from r where k='single'));
set request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000a';
do $$ begin perform create_transfer_batch((select array_agg(id) from animals where name='A4' and user_id = auth.uid()), null, false); raise notice 'FAIL'; exception when others then raise notice 'batch with requested animal refused: %', sqlerrm; end $$;
select decline_transfer((select v from r where k='single'));
insert into r select 'b2', create_transfer_batch((select array_agg(id) from animals where name='A4' and user_id = auth.uid()), null, false);
select 'single link reused into batch: ' || ((select batch from transfers where code = (select v from r where k='single')) = (select v from r where k='b2'));
select cancel_batch((select v from r where k='b2'));
select 'cancelled: ' || (batch_preview((select v from r where k='b2')) is null) || ' rows=' || (select count(*) from transfers where batch = (select v from r where k='b2'));
-- someone else's animal can't go in a batch
set request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000c';
do $$ begin perform create_transfer_batch((select array_agg(id) from animals where name='D1'), null, false); raise notice 'FAIL'; exception when others then raise notice 'other user animal refused: %', sqlerrm; end $$;
-- C (no access) can't read seller's batch rows directly
select 'C reads seller rows: ' || count(*) from transfers where seller_id = '00000000-0000-0000-0000-00000000000a';
