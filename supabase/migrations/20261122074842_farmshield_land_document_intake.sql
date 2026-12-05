-- Phase 2: private evidence intake. No title certification or automated fraud decision.
create table public.farmshield_land_documents (
 id uuid primary key,
 registration_id uuid not null references public.farmshield_registrations(id),
 owner_id uuid not null references auth.users(id),
 object_path text not null unique,
 document_type text not null check(document_type in ('occupancy','assignment','lease','survey','other')),
 rights_basis text not null check(rights_basis in ('owner','tenant','customary','joint','other')),
 retention_choice text not null check(retention_choice in ('remove_after_review','retain_for_future')),
 submitted_at timestamptz not null default clock_timestamp(),
 check(object_path ~ ('^'||owner_id::text||'/'||registration_id::text||'/'||document_type||'-'||id::text||'\.(pdf|jpg|png)$'))
);
create index land_documents_registration_idx on public.farmshield_land_documents(registration_id);
alter table public.farmshield_land_documents enable row level security;
revoke all on public.farmshield_land_documents from anon,authenticated;
grant select on public.farmshield_land_documents to authenticated;
grant insert(id,registration_id,owner_id,object_path,document_type,rights_basis,retention_choice) on public.farmshield_land_documents to authenticated;
create policy land_document_metadata_read on public.farmshield_land_documents for select to authenticated using(owner_id=(select auth.uid()) or exists(select 1 from public.farmshield_admins where user_id=(select auth.uid())));
create policy land_document_metadata_submit on public.farmshield_land_documents for insert to authenticated with check(
 owner_id=(select auth.uid()) and coalesce((select auth.jwt())->>'is_anonymous','false')='false'
 and exists(select 1 from public.farmshield_registrations r join public.farmshield_farm_state s on s.owner_id=r.owner_id and s.local_farm_id=r.local_farm_id where r.id=registration_id and r.owner_id=(select auth.uid()) and s.deleted_at is null)
 and exists(select 1 from storage.objects o where o.bucket_id='farmshield-land-documents' and o.name=object_path)
);

create table public.farmshield_land_document_reviews (
 document_id uuid primary key references public.farmshield_land_documents(id),
 reviewer_id uuid not null default auth.uid() references auth.users(id),
 decision text not null check(decision in ('reviewed','more_evidence','not_accepted')),
 notes text not null check(length(trim(notes)) between 1 and 2000),
 reviewed_at timestamptz not null default clock_timestamp()
);
alter table public.farmshield_land_document_reviews enable row level security;
revoke all on public.farmshield_land_document_reviews from anon,authenticated;
grant select on public.farmshield_land_document_reviews to authenticated;
grant insert(document_id,decision,notes) on public.farmshield_land_document_reviews to authenticated;
create policy land_document_review_read on public.farmshield_land_document_reviews for select to authenticated using(exists(select 1 from public.farmshield_land_documents d where d.id=document_id));
create policy land_document_review_admin on public.farmshield_land_document_reviews for insert to authenticated with check(reviewer_id=(select auth.uid()) and exists(select 1 from public.farmshield_admins where user_id=(select auth.uid())));

create table public.farmshield_land_removal_requests (
 document_id uuid primary key references public.farmshield_land_documents(id),
 requested_at timestamptz not null default clock_timestamp()
);
alter table public.farmshield_land_removal_requests enable row level security;
revoke all on public.farmshield_land_removal_requests from anon,authenticated;
grant select on public.farmshield_land_removal_requests to authenticated;
grant insert(document_id) on public.farmshield_land_removal_requests to authenticated;
create policy land_removal_read on public.farmshield_land_removal_requests for select to authenticated using(exists(select 1 from public.farmshield_land_documents d where d.id=document_id));
create policy land_removal_owner_request on public.farmshield_land_removal_requests for insert to authenticated with check(exists(select 1 from public.farmshield_land_documents d where d.id=document_id and d.owner_id=(select auth.uid())));

insert into storage.buckets (id,name,public,file_size_limit,allowed_mime_types)
values ('farmshield-land-documents','farmshield-land-documents',false,10485760,array['application/pdf','image/jpeg','image/png']);

create policy land_documents_owner_upload on storage.objects for insert to authenticated with check (
 bucket_id='farmshield-land-documents'
 and coalesce((select auth.jwt())->>'is_anonymous','false')='false'
 and name ~ '^[0-9a-f-]{36}/[0-9a-f-]{36}/(occupancy|assignment|lease|survey|other)-[0-9a-f-]{36}\.(pdf|jpg|png)$'
 and exists (select 1 from public.farmshield_registrations r join public.farmshield_farm_state s on s.owner_id=r.owner_id and s.local_farm_id=r.local_farm_id where r.owner_id=(select auth.uid()) and r.owner_id::text=(storage.foldername(name))[1] and r.id::text=(storage.foldername(name))[2] and s.deleted_at is null)
);
create policy land_documents_owner_or_admin_read on storage.objects for select to authenticated using (
 bucket_id='farmshield-land-documents' and exists (
 select 1 from public.farmshield_registrations r where r.owner_id::text=(storage.foldername(name))[1] and r.id::text=(storage.foldername(name))[2]
 and (r.owner_id=(select auth.uid()) or (exists(select 1 from public.farmshield_admins a where a.user_id=(select auth.uid())) and exists(select 1 from public.farmshield_land_documents d where d.object_path=storage.objects.name)))
 )
);
-- Only unregistered orphan uploads may be cleaned up by their uploader. Reviewers may
-- remove submitted files via Storage API when a removal request or completed review permits it.
create policy land_documents_remove_allowed on storage.objects for delete to authenticated using(
 bucket_id='farmshield-land-documents' and (
 ((storage.foldername(name))[1]=(select auth.uid())::text and not exists(select 1 from public.farmshield_land_documents d where d.object_path=storage.objects.name))
 or (exists(select 1 from public.farmshield_admins a where a.user_id=(select auth.uid())) and exists(select 1 from public.farmshield_land_documents d where d.object_path=storage.objects.name and (exists(select 1 from public.farmshield_land_removal_requests q where q.document_id=d.id) or (d.retention_choice='remove_after_review' and exists(select 1 from public.farmshield_land_document_reviews v where v.document_id=d.id)))))
 )
);
-- Prevent recreating a removed document with the original immutable evidence identifier.
create policy land_documents_no_replacement on storage.objects as restrictive for insert to authenticated with check(bucket_id<>'farmshield-land-documents' or not exists(select 1 from public.farmshield_land_documents d where d.object_path=storage.objects.name));

