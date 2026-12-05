-- Run after 20261126162542_land_integrity_owner_read_policies.sql is applied.
-- Synthetic rows and auth users are removed by transaction rollback.
begin;
do $test$
declare
 owner_a uuid:=gen_random_uuid(); owner_b uuid:=gen_random_uuid(); admin_id uuid:=gen_random_uuid();
 farm_a uuid:=gen_random_uuid(); farm_b uuid:=gen_random_uuid(); reg_a uuid:=gen_random_uuid(); reg_b uuid:=gen_random_uuid();
 case_a uuid:=gen_random_uuid(); case_b uuid:=gen_random_uuid(); seen integer;
begin
 insert into auth.users(id,aud,role,email) values
  (owner_a,'authenticated','authenticated',owner_a||'@integrity-test.invalid'),
  (owner_b,'authenticated','authenticated',owner_b||'@integrity-test.invalid'),
  (admin_id,'authenticated','authenticated',admin_id||'@integrity-test.invalid');
 insert into public.farmshield_admins(user_id) values(admin_id);

 perform set_config('request.jwt.claims',json_build_object('sub',owner_a,'role','authenticated')::text,true);
 insert into public.farmshield_farms(owner_id,local_farm_id,payload) values
  (owner_a,farm_a,jsonb_build_object('id',farm_a::text,'name','Synthetic A','crop','Maize','size',2,'location','Test location'));
 perform set_config('request.jwt.claims',json_build_object('sub',owner_b,'role','authenticated')::text,true);
 insert into public.farmshield_farms(owner_id,local_farm_id,payload) values
  (owner_b,farm_b,jsonb_build_object('id',farm_b::text,'name','Synthetic B','crop','Maize','size',2,'location','Test location'));
 perform set_config('request.jwt.claims',json_build_object('sub',owner_a,'role','authenticated')::text,true);
 insert into public.farmshield_registrations(id,owner_id,local_farm_id,farm_name,crop,area_ha,location,latitude,longitude,boundary,farmer_name,phone)
 values(reg_a,owner_a,farm_a,'Synthetic A','Maize',2,'Test location',11,8,'[[11,8],[11.001,8],[11,8.001]]'::jsonb,'Synthetic A','08000000000');
 perform set_config('request.jwt.claims',json_build_object('sub',owner_b,'role','authenticated')::text,true);
 insert into public.farmshield_registrations(id,owner_id,local_farm_id,farm_name,crop,area_ha,location,latitude,longitude,boundary,farmer_name,phone)
 values(reg_b,owner_b,farm_b,'Synthetic B','Maize',2,'Test location',11,8,'[[11,8],[11.001,8],[11,8.001]]'::jsonb,'Synthetic B','08000000000');
 insert into public.farmshield_land_integrity_cases(id,registration_id,owner_id,category,description) values
  (case_a,reg_a,owner_a,'conflicting_claim','Synthetic case A'),(case_b,reg_b,owner_b,'conflicting_claim','Synthetic case B');
 insert into public.farmshield_land_integrity_decisions(case_id,reviewer_id,outcome,notes) values
  (case_a,admin_id,'inconclusive','Synthetic'),(case_b,admin_id,'inconclusive','Synthetic');
 insert into public.farmshield_land_integrity_responses(case_id,submitted_by,explanation) values
  (case_a,owner_a,'Synthetic response'),(case_b,owner_b,'Synthetic response');
 insert into public.farmshield_land_integrity_appeals(case_id,appealed_by,explanation) values
  (case_a,owner_a,'Synthetic appeal'),(case_b,owner_b,'Synthetic appeal');
 insert into public.farmshield_land_integrity_appeal_reviews(case_id,reviewer_id,outcome,evidence_reference,notes) values
  (case_a,admin_id,'upheld','test://synthetic-a','Synthetic review'),(case_b,admin_id,'upheld','test://synthetic-b','Synthetic review');

 execute 'set local role authenticated';
 perform set_config('request.jwt.claims',json_build_object('sub',owner_a,'role','authenticated')::text,true);
 select count(*) into seen from public.farmshield_land_integrity_decisions where case_id in (case_a,case_b); if seen<>1 then raise exception 'Owner A decision isolation failed: %',seen; end if;
 select count(*) into seen from public.farmshield_land_integrity_responses where case_id in (case_a,case_b); if seen<>1 then raise exception 'Owner A response isolation failed: %',seen; end if;
 select count(*) into seen from public.farmshield_land_integrity_appeals where case_id in (case_a,case_b); if seen<>1 then raise exception 'Owner A appeal isolation failed: %',seen; end if;
 select count(*) into seen from public.farmshield_land_integrity_appeal_reviews where case_id in (case_a,case_b); if seen<>1 then raise exception 'Owner A appeal-review isolation failed: %',seen; end if;

 perform set_config('request.jwt.claims',json_build_object('sub',owner_b,'role','authenticated')::text,true);
 select count(*) into seen from public.farmshield_land_integrity_decisions where case_id in (case_a,case_b); if seen<>1 then raise exception 'Owner B decision isolation failed: %',seen; end if;
 select count(*) into seen from public.farmshield_land_integrity_responses where case_id in (case_a,case_b); if seen<>1 then raise exception 'Owner B response isolation failed: %',seen; end if;
 select count(*) into seen from public.farmshield_land_integrity_appeals where case_id in (case_a,case_b); if seen<>1 then raise exception 'Owner B appeal isolation failed: %',seen; end if;
 select count(*) into seen from public.farmshield_land_integrity_appeal_reviews where case_id in (case_a,case_b); if seen<>1 then raise exception 'Owner B appeal-review isolation failed: %',seen; end if;

 perform set_config('request.jwt.claims',json_build_object('sub',admin_id,'role','authenticated')::text,true);
 select count(*) into seen from public.farmshield_land_integrity_decisions where case_id in (case_a,case_b); if seen<>2 then raise exception 'Admin decision access failed: %',seen; end if;
 select count(*) into seen from public.farmshield_land_integrity_responses where case_id in (case_a,case_b); if seen<>2 then raise exception 'Admin response access failed: %',seen; end if;
 select count(*) into seen from public.farmshield_land_integrity_appeals where case_id in (case_a,case_b); if seen<>2 then raise exception 'Admin appeal access failed: %',seen; end if;
 select count(*) into seen from public.farmshield_land_integrity_appeal_reviews where case_id in (case_a,case_b); if seen<>2 then raise exception 'Admin appeal-review access failed: %',seen; end if;
 execute 'reset role';
end
$test$;
select 'PASS: integrity child rows are scoped to each owner and available to admins' as result;
rollback;
