-- Run after 20261126162617_land_document_removal_completion.sql is applied.
-- All fixtures are synthetic and the transaction is rolled back at the end.
begin;
do $test$
declare
 owner_id_test uuid:=gen_random_uuid(); reviewer_id_test uuid:=gen_random_uuid(); other_id uuid:=gen_random_uuid();
 farm_id uuid:=gen_random_uuid(); registration_id_test uuid:=gen_random_uuid();
 request_document_id uuid:=gen_random_uuid(); retention_document_id uuid:=gen_random_uuid(); protected_document_id uuid:=gen_random_uuid();
 seen integer; denied boolean:=false;
begin
 insert into auth.users(id,aud,role,email) values
  (owner_id_test,'authenticated','authenticated',owner_id_test||'@removal-test.invalid'),
  (reviewer_id_test,'authenticated','authenticated',reviewer_id_test||'@removal-test.invalid'),
  (other_id,'authenticated','authenticated',other_id||'@removal-test.invalid');
 insert into public.farmshield_admins(user_id) values(reviewer_id_test);
 perform set_config('request.jwt.claims',json_build_object('sub',owner_id_test,'role','authenticated')::text,true);
 insert into public.farmshield_farms(owner_id,local_farm_id,payload) values(owner_id_test,farm_id,jsonb_build_object('id',farm_id::text,'name','Synthetic farm','crop','Maize','size',2,'location','Test location'));
 insert into public.farmshield_registrations(id,owner_id,local_farm_id,farm_name,crop,area_ha,location,latitude,longitude,boundary,farmer_name,phone)
 values(registration_id_test,owner_id_test,farm_id,'Synthetic farm','Maize',2,'Test location',11,8,'[[11,8],[11.001,8],[11,8.001]]'::jsonb,'Synthetic farmer','08000000000');
 insert into public.farmshield_land_documents(id,registration_id,owner_id,object_path,document_type,rights_basis,retention_choice,scan_status)
 values(request_document_id,registration_id_test,owner_id_test,owner_id_test||'/'||registration_id_test||'/lease-'||request_document_id||'.pdf','lease','tenant','retain_for_future','clean'),
       (retention_document_id,registration_id_test,owner_id_test,owner_id_test||'/'||registration_id_test||'/lease-'||retention_document_id||'.pdf','lease','tenant','remove_after_review','clean'),
       (protected_document_id,registration_id_test,owner_id_test,owner_id_test||'/'||registration_id_test||'/lease-'||protected_document_id||'.pdf','lease','tenant','retain_for_future','clean');
 insert into public.farmshield_land_removal_requests(document_id) values(request_document_id);
 insert into public.farmshield_land_document_reviews(document_id,reviewer_id,decision,notes)
 values(retention_document_id,reviewer_id_test,'reviewed','Synthetic review'),(protected_document_id,reviewer_id_test,'reviewed','Synthetic review');

 perform set_config('request.jwt.claims',json_build_object('sub',reviewer_id_test,'role','authenticated')::text,true);
 execute 'set local role authenticated';
 if public.farmshield_complete_land_document_removal(request_document_id) is not true then raise exception 'Removal request was not completed'; end if;
 if public.farmshield_complete_land_document_removal(retention_document_id) is not true then raise exception 'Remove-after-review choice was not honored'; end if;
 select count(*) into seen from public.farmshield_land_documents where id in (request_document_id,retention_document_id) and file_removed_at is not null;
 if seen<>2 then raise exception 'Completion did not preserve and mark document history'; end if;
 select count(*) into seen from public.farmshield_land_documents where id=protected_document_id and file_removed_at is null;
 if seen<>1 then raise exception 'A protected document was marked removed'; end if;
 begin perform public.farmshield_complete_land_document_removal(protected_document_id); exception when raise_exception then denied:=true; end;
 if not denied then raise exception 'Retain-for-future document was removed without a farmer request'; end if;
 perform set_config('request.jwt.claims',json_build_object('sub',other_id,'role','authenticated')::text,true);
 denied:=false;begin perform public.farmshield_complete_land_document_removal(request_document_id); exception when raise_exception then denied:=true; end;
 if not denied then raise exception 'Non-reviewer completed a removal'; end if;
 execute 'reset role';
end
$test$;
select 'PASS: removal eligibility, preserved review metadata, retention refusal and reviewer-only access' as result;
rollback;
