-- Full rollback-only database workflow for Phase 2.
-- A synthetic scan receipt stands in for the separately tested malware service.
begin;
do $test$
declare
 owner_test uuid:=gen_random_uuid(); other_test uuid:=gen_random_uuid(); reviewer_test uuid:=gen_random_uuid();
 farm_test uuid:=gen_random_uuid(); draft_test uuid:=gen_random_uuid(); registration_test uuid;
 assessment_test uuid:=gen_random_uuid(); certificate_test uuid; token_test uuid; object_path_test text; issue_test uuid;
 farm_data jsonb; seen integer; denied boolean:=false; status_result jsonb;
begin
 insert into auth.users(id,aud,role,email) values
  (owner_test,'authenticated','authenticated',owner_test||'@phase2-test.invalid'),
  (other_test,'authenticated','authenticated',other_test||'@phase2-test.invalid'),
  (reviewer_test,'authenticated','authenticated',reviewer_test||'@phase2-test.invalid');
 insert into public.farmshield_admins(user_id) values(reviewer_test);
 perform set_config('request.jwt.claims',json_build_object('sub',owner_test,'role','authenticated','is_anonymous',false)::text,true);
 execute 'set local role authenticated';

 insert into public.farmshield_farms(owner_id,local_farm_id,payload)
 values(owner_test,farm_test,jsonb_build_object('id',farm_test::text,'name','Synthetic phase 2 farm','crop','Maize','size',2,'location','Test location'));
 object_path_test:=owner_test||'/drafts/'||farm_test||'/lease-'||draft_test||'.pdf';
 execute 'reset role';
 insert into farmshield_private.land_document_scan_receipts(object_path,owner_id,sha256,verdict,engine_version,scanned_at,receipt_signature)
 values(object_path_test,owner_test,repeat('c',64),'clean','rollback-integration-test',clock_timestamp(),repeat('d',64));
 insert into storage.objects(bucket_id,name) values('farmshield-land-documents',object_path_test);
 insert into public.farmshield_land_document_drafts(id,owner_id,local_farm_id,object_path,document_type,rights_basis,retention_choice,scan_status)
 values(draft_test,owner_test,farm_test,object_path_test,'lease','tenant','retain_for_future','clean');
 perform set_config('request.jwt.claims',json_build_object('sub',owner_test,'role','authenticated','is_anonymous',false)::text,true);
 execute 'set local role authenticated';
 select count(*) into seen from public.farmshield_land_document_drafts where id=draft_test;
 if seen<>1 then raise exception 'Owner cannot see private draft'; end if;

 perform set_config('request.jwt.claims',json_build_object('sub',reviewer_test,'role','authenticated','is_anonymous',false)::text,true);
 select count(*) into seen from public.farmshield_land_document_drafts where id=draft_test;
 if seen<>0 then raise exception 'Reviewer can see evidence before farmer submission'; end if;

 perform set_config('request.jwt.claims',json_build_object('sub',owner_test,'role','authenticated','is_anonymous',false)::text,true);
 farm_data:=jsonb_build_object(
  'local_farm_id',farm_test::text,'farm_name','Synthetic phase 2 farm','crop','Maize','area_ha',2,'location','Test location',
  'latitude',11,'longitude',8,'boundary',jsonb_build_array(jsonb_build_array(11,8),jsonb_build_array(11.001,8),jsonb_build_array(11,8.001)),
  'farmer_name','Synthetic farmer','phone','08000000000'
 );
 registration_test:=public.farmshield_submit_with_documents(farm_data,array[draft_test]);
 select count(*) into seen from public.farmshield_land_documents where id=draft_test and registration_id=registration_test;
 if seen<>1 then raise exception 'Submission did not attach the selected evidence'; end if;
 select count(*) into seen from public.farmshield_land_document_drafts where id=draft_test;
 if seen<>0 then raise exception 'Submitted draft was not cleared'; end if;

 perform set_config('request.jwt.claims',json_build_object('sub',reviewer_test,'role','authenticated','is_anonymous',false)::text,true);
 insert into public.farmshield_reviews(registration_id,reviewer_id,status,notes,location_checked,details_checked,contact_checked)
 values(registration_test,reviewer_test,'changes_requested','Synthetic follow-up request',false,true,true);
 insert into public.farmshield_land_site_checks(registration_id,kind,observed_on,source_reference,boundary,outcome,notes)
 values(registration_test,'inspection',current_date,'SYNTHETIC-VISIT','[]'::jsonb,'needs_followup','Synthetic site inspection integration fixture');

 perform set_config('request.jwt.claims',json_build_object('sub',other_test,'role','authenticated','is_anonymous',false)::text,true);
 select count(*) into seen from public.farmshield_land_documents where id=draft_test;
 if seen<>0 then raise exception 'Unrelated farmer can see submitted evidence'; end if;

 perform set_config('request.jwt.claims',json_build_object('sub',reviewer_test,'role','authenticated','is_anonymous',false)::text,true);
 select count(*) into seen from public.farmshield_land_documents where id=draft_test and scan_status='clean';
 if seen<>1 then raise exception 'Reviewer cannot access submitted clean evidence'; end if;
 insert into public.farmshield_land_document_reviews(document_id,decision,notes)
 values(draft_test,'reviewed','Synthetic evidence checklist passed');
 select count(*) into seen from public.farmshield_land_site_checks where registration_id=registration_test and kind='inspection';
 if seen<>1 then raise exception 'Reviewer site report was not saved'; end if;
 insert into public.farmshield_land_assessments(registration_id,evidence_id,grade,rights_basis,document_checked,holder_checked,boundary_checked,registry_status,authority,authority_reference,registry_checked_on,expires_on,notes)
 values(registration_test,draft_test,'B','tenant',true,true,true,'confirmed','Synthetic registry','TEST-REF',current_date,current_date+30,'Synthetic, rollback-only review') returning id into assessment_test;

 perform set_config('request.jwt.claims',json_build_object('sub',owner_test,'role','authenticated','is_anonymous',false)::text,true);
 select count(*) into seen from public.farmshield_land_assessments where id=assessment_test and grade='B';
 if seen<>1 then raise exception 'Farmer cannot see the recorded assessment'; end if;
 insert into public.farmshield_land_issues(registration_id,category,description,reported_on)
 values(registration_test,'encumbrance','Synthetic issue report',current_date) returning id into issue_test;
 select count(*) into seen from public.farmshield_land_issues where id=issue_test and reported_by=owner_test;
 if seen<>1 then raise exception 'Farmer issue report did not receive the signed-in reporter identity'; end if;
 perform set_config('request.jwt.claims',json_build_object('sub',reviewer_test,'role','authenticated','is_anonymous',false)::text,true);
 insert into public.farmshield_land_issue_findings(issue_id,outcome,source_reference,checked_on,notes)
 values(issue_test,'confirmed','SYNTHETIC-REGISTER-REF',current_date,'Synthetic source-backed issue finding');
 select count(*) into seen from public.farmshield_land_issue_findings where issue_id=issue_test and reviewer_id=reviewer_test;
 if seen<>1 then raise exception 'Reviewer issue finding did not receive the signed-in reviewer identity'; end if;
 perform set_config('request.jwt.claims',json_build_object('sub',owner_test,'role','authenticated','is_anonymous',false)::text,true);
 insert into public.farmshield_land_renewal_requests(assessment_id,reason)
 values(assessment_test,'Synthetic renewal request');
 select count(*) into seen from public.farmshield_land_renewal_requests where assessment_id=assessment_test and requested_by=owner_test;
 if seen<>1 then raise exception 'Renewal request did not receive the signed-in farmer identity'; end if;
 denied:=false;
 begin
  insert into public.farmshield_certificates(assessment_id,share_farm_name,expires_at)
  values(assessment_test,false,clock_timestamp()+interval '7 days') returning id,token into certificate_test,token_test;
 exception when insufficient_privilege then denied:=true;
 end;
 if denied or certificate_test is null or token_test is null then raise exception 'Farmer could not create a consent-limited verification link'; end if;
 select count(*) into seen from public.farmshield_certificates where id=certificate_test and owner_id=owner_test;
 if seen<>1 then raise exception 'Farmer cannot manage their verification link'; end if;
 status_result:=public.farmshield_check_certificate(token_test);
 if status_result->>'status'<>'current_record' then raise exception 'Signed-in farmer cannot open the share-status route: %',status_result; end if;
 if status_result->>'farm_name' is not null then raise exception 'Signed-in route shared the farm name without consent: %',status_result; end if;
 if (status_result - array['status','certificate_number','grade','rights_basis','assessment_date','assessment_expiry','share_expiry','issued_at','farm_name'])<>'{}'::jsonb then raise exception 'Signed-in route returned fields outside the approved status summary: %',status_result; end if;

 perform set_config('request.jwt.claims',json_build_object('sub',other_test,'role','authenticated','is_anonymous',false)::text,true);
 select count(*) into seen from public.farmshield_certificates where id=certificate_test;
 if seen<>0 then raise exception 'Unrelated farmer can see a private certificate record'; end if;

 perform set_config('request.jwt.claims',json_build_object('role','anon')::text,true);
 execute 'set local role anon';
 status_result:=public.farmshield_check_certificate(token_test);
 if status_result->>'status'<>'current_record' then raise exception 'Share link did not show current assessment status: %',status_result; end if;
 if status_result->>'farm_name' is not null then raise exception 'Farm name was shared without consent: %',status_result; end if;
 if (status_result - array['status','certificate_number','grade','rights_basis','assessment_date','assessment_expiry','share_expiry','issued_at','farm_name'])<>'{}'::jsonb then raise exception 'Share link returned fields outside the approved status summary: %',status_result; end if;

 perform set_config('request.jwt.claims',json_build_object('sub',owner_test,'role','authenticated','is_anonymous',false)::text,true);
 execute 'set local role authenticated';
 insert into public.farmshield_certificate_revocations(certificate_id) values(certificate_test);
 perform set_config('request.jwt.claims',json_build_object('role','anon')::text,true);
 execute 'set local role anon';
 status_result:=public.farmshield_check_certificate(token_test);
 if status_result->>'status'<>'unavailable' then raise exception 'Revoked share link remained available: %',status_result; end if;
 execute 'reset role';
end
$test$;
select 'PASS: private draft → farmer submission → reviewer assessment, site and issue reports → consent-limited certificate → revocation' as result;
rollback;
