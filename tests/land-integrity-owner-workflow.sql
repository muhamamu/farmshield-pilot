-- Run after 20261126174055_land_integrity_owner_reports.sql is applied.
-- Synthetic accounts and case history are removed by rollback.
begin;
do $test$
declare
 owner_test uuid:=gen_random_uuid(); other_test uuid:=gen_random_uuid(); reviewer_test uuid:=gen_random_uuid(); independent_test uuid:=gen_random_uuid();
 farm_test uuid:=gen_random_uuid(); registration_test uuid:=gen_random_uuid(); case_test uuid; seen integer;
begin
 insert into auth.users(id,aud,role,email) values
  (owner_test,'authenticated','authenticated',owner_test||'@integrity-flow-test.invalid'),
  (other_test,'authenticated','authenticated',other_test||'@integrity-flow-test.invalid'),
  (reviewer_test,'authenticated','authenticated',reviewer_test||'@integrity-flow-test.invalid'),
  (independent_test,'authenticated','authenticated',independent_test||'@integrity-flow-test.invalid');
 insert into public.farmshield_admins(user_id) values(reviewer_test),(independent_test);

 perform set_config('request.jwt.claims',json_build_object('sub',owner_test,'role','authenticated','is_anonymous',false)::text,true);
 insert into public.farmshield_farms(owner_id,local_farm_id,payload)
 values(owner_test,farm_test,jsonb_build_object('id',farm_test::text,'name','Synthetic integrity farm','crop','Maize','size',2,'location','Test location'));
 insert into public.farmshield_registrations(id,owner_id,local_farm_id,farm_name,crop,area_ha,location,latitude,longitude,boundary,farmer_name,phone)
 values(registration_test,owner_test,farm_test,'Synthetic integrity farm','Maize',2,'Test location',11,8,'[[11,8],[11.001,8],[11,8.001]]'::jsonb,'Synthetic farmer','08000000000');
 execute 'set local role authenticated';
 insert into public.farmshield_land_integrity_cases(registration_id,owner_id,category,description)
 values(registration_test,owner_test,'document_authenticity','Synthetic evidence concern') returning id into case_test;
 select count(*) into seen from public.farmshield_land_integrity_cases where id=case_test and reported_by=owner_test;
 if seen<>1 then raise exception 'Farmer cannot submit or read their own evidence concern'; end if;
 insert into public.farmshield_land_integrity_responses(case_id,explanation)
 values(case_test,'Synthetic farmer response before decision');

 perform set_config('request.jwt.claims',json_build_object('sub',reviewer_test,'role','authenticated','is_anonymous',false)::text,true);
 select count(*) into seen from public.farmshield_land_integrity_cases where id=case_test;
 if seen<>1 then raise exception 'Reviewer cannot access the submitted case'; end if;
 select count(*) into seen from public.farmshield_land_integrity_responses where case_id=case_test;
 if seen<>1 then raise exception 'Reviewer cannot access the farmer response'; end if;
 insert into public.farmshield_land_integrity_decisions(case_id,outcome,evidence_reference,notes)
 values(case_test,'confirmed_misrepresentation','SYNTHETIC-SOURCE-REF','Synthetic source-backed finding after response');

 perform set_config('request.jwt.claims',json_build_object('sub',owner_test,'role','authenticated','is_anonymous',false)::text,true);
 select count(*) into seen from public.farmshield_land_integrity_decisions where case_id=case_test and reviewer_id=reviewer_test;
 if seen<>1 then raise exception 'Farmer cannot read the source-backed decision'; end if;
 insert into public.farmshield_land_integrity_appeals(case_id,explanation)
 values(case_test,'Synthetic request for independent review');

 perform set_config('request.jwt.claims',json_build_object('sub',independent_test,'role','authenticated','is_anonymous',false)::text,true);
 insert into public.farmshield_land_integrity_appeal_reviews(case_id,outcome,evidence_reference,notes)
 values(case_test,'overturned','SYNTHETIC-APPEAL-REF','Synthetic independent review');

 perform set_config('request.jwt.claims',json_build_object('sub',other_test,'role','authenticated','is_anonymous',false)::text,true);
 select count(*) into seen from public.farmshield_land_integrity_cases where id=case_test;
 if seen<>0 then raise exception 'Unrelated farmer can read this integrity case'; end if;
 select count(*) into seen from public.farmshield_land_integrity_appeal_reviews where case_id=case_test;
 if seen<>0 then raise exception 'Unrelated farmer can read independent review details'; end if;

 perform set_config('request.jwt.claims',json_build_object('sub',owner_test,'role','authenticated','is_anonymous',false)::text,true);
 select count(*) into seen from public.farmshield_land_integrity_appeal_reviews where case_id=case_test and reviewer_id=independent_test;
 if seen<>1 then raise exception 'Farmer cannot read the independent appeal result'; end if;
 execute 'reset role';
end
$test$;
select 'PASS: farmer report and response → source-backed reviewer decision → owner appeal → independent review with outsider isolation' as result;
rollback;
