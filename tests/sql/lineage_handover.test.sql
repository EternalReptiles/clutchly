-- Handover notes carry grandparents (migration 040). Every line should read true; none FAIL.
\set ON_ERROR_STOP 0
\set QUIET 1
reset role;
insert into auth.users (id, email) values ('00000000-0000-0000-0000-0000000000e1','s@x'),('00000000-0000-0000-0000-0000000000e2','b@x') on conflict do nothing;
insert into licences (user_id, full_name, licence_no, address) values ('00000000-0000-0000-0000-0000000000e1','Sam Seller','WL1','1 St'),('00000000-0000-0000-0000-0000000000e2','Bo Buyer','WL2','2 St') on conflict do nothing;
insert into subscriptions (user_id, entitlement, active) values ('00000000-0000-0000-0000-0000000000e1','pro',true),('00000000-0000-0000-0000-0000000000e2','pro',true) on conflict do nothing;
insert into animals (id, user_id, name, species, sex) values
  ('00000000-0000-0000-0000-00000000e0a1','00000000-0000-0000-0000-0000000000e1','GM1','Carpet','Female'),
  ('00000000-0000-0000-0000-00000000e0a2','00000000-0000-0000-0000-0000000000e1','GF1','Carpet','Male'),
  ('00000000-0000-0000-0000-00000000e0a4','00000000-0000-0000-0000-0000000000e1','DAD','Carpet','Male');
insert into animals (id, user_id, name, species, sex, mother_id, father_id) values
  ('00000000-0000-0000-0000-00000000e0a3','00000000-0000-0000-0000-0000000000e1','MUM','Carpet','Female','00000000-0000-0000-0000-00000000e0a1','00000000-0000-0000-0000-00000000e0a2');
insert into animals (id, user_id, name, species, sex, mother_id, father_id) values
  ('00000000-0000-0000-0000-00000000e0a5','00000000-0000-0000-0000-0000000000e1','KID','Carpet','Female','00000000-0000-0000-0000-00000000e0a3','00000000-0000-0000-0000-00000000e0a4'),
  ('00000000-0000-0000-0000-00000000e0a6','00000000-0000-0000-0000-0000000000e1','NOGRAN','Carpet','Female','00000000-0000-0000-0000-00000000e0a4',null);
insert into transfers (code, seller_id, animal_id, requested_by) values
  ('LINEAGE001','00000000-0000-0000-0000-0000000000e1','00000000-0000-0000-0000-00000000e0a5','00000000-0000-0000-0000-0000000000e2'),
  ('LINEAGE002','00000000-0000-0000-0000-0000000000e1','00000000-0000-0000-0000-00000000e0a6','00000000-0000-0000-0000-0000000000e2');
set role authenticated; set request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000e1';
create temp table got as select approve_transfer('LINEAGE001')->>'new_animal_id' as kid, approve_transfer('LINEAGE002')->>'new_animal_id' as nogran;
reset role;
select 'parents line: ' || (notes like '%Parents: MUM × DAD%') from animals where id = (select kid::uuid from got);
select 'grandparents line: ' || (notes like E'%Grandparents: Mother''s side: GM1 × GF1%' and notes not like '%Father''s side%') from animals where id = (select kid::uuid from got);
select 'no grandparents line when none known: ' || (notes like '%Parents: DAD × ?%' and notes not like '%Grandparents%') from animals where id = (select nogran::uuid from got);
