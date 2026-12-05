-- Human evidence assessments, separate from farm registration approval and lending decisions.
create table public.farmshield_land_assessments (
 id uuid primary key default gen_random_uuid(),
 registration_id uuid not null references public.farmshield_registrations(id),
 evidence_id uuid references public.farmshield_land_documents(id),
 reviewer_id uuid not null default auth.uid() references auth.users(id),
 grade text not null check(grade in ('A','B','C','D')),
 rights_basis text not null check(rights_basis in ('owner','tenant','customary','joint','other','unknown')),
 document_checked boolean not null default false,
 holder_checked boolean not null default false,
 boundary_checked boolean not null default false,
 registry_status text not null check(registry_status in ('not_checked','pending','inconclusive','confirmed','disputed')),
 authority text check(length(trim(authority)) between 1 and 160),
 authority_reference text check(length(trim(authority_reference)) between 1 and 160),
 registry_checked_on date,
 expires_on date,
 notes text not null check(length(trim(notes)) between 1 and 2000),
 created_at timestamptz not null default clock_timestamp(),
 check(grade='D' or (evidence_id is not null and document_checked)),
 check(grade not in ('A','B') or (holder_checked and boundary_checked and registry_status='confirmed' and authority is not null and authority_reference is not null and registry_checked_on is not null and expires_on is not null and expires_on>registry_checked_on)),
 check(grade<>'A' or rights_basis in ('owner','joint')),
 check(grade<>'B' or rights_basis in ('tenant','customary','other')),
 check(registry_status<>'disputed' or grade='D'),
 check(registry_status<>'confirmed' or (authority is not null and authority_reference is not null and registry_checked_on is not null)),
 check(registry_checked_on is null or registry_checked_on<= (created_at at time zone 'Africa/Lagos')::date),
 check(expires_on is null or grade in ('A','B'))
);
create index land_assessments_registration_created_idx on public.farmshield_land_assessments(registration_id,created_at desc,id);
alter table public.farmshield_land_assessments enable row level security;
revoke all on public.farmshield_land_assessments from anon,authenticated;
grant select on public.farmshield_land_assessments to authenticated;
grant insert(registration_id,evidence_id,grade,rights_basis,document_checked,holder_checked,boundary_checked,registry_status,authority,authority_reference,registry_checked_on,expires_on,notes) on public.farmshield_land_assessments to authenticated;
create policy land_assessment_read on public.farmshield_land_assessments for select to authenticated using(exists(select 1 from public.farmshield_registrations r where r.id=registration_id));
create policy land_assessment_reviewer_insert on public.farmshield_land_assessments for insert to authenticated with check(
 reviewer_id=(select auth.uid()) and exists(select 1 from public.farmshield_admins a where a.user_id=(select auth.uid()))
 and exists(select 1 from public.farmshield_registrations r join public.farmshield_farm_state s on s.owner_id=r.owner_id and s.local_farm_id=r.local_farm_id where r.id=farmshield_land_assessments.registration_id and s.deleted_at is null and (farmshield_land_assessments.grade not in ('A','B') or jsonb_array_length(r.boundary)>=3))
 and (evidence_id is null or exists(select 1 from public.farmshield_land_documents d join public.farmshield_land_document_reviews v on v.document_id=d.id where d.id=farmshield_land_assessments.evidence_id and d.registration_id=farmshield_land_assessments.registration_id and v.decision='reviewed' and d.rights_basis=farmshield_land_assessments.rights_basis))
);

