-- Private, human-reviewed evidence integrity cases. No automatic penalties or lending decisions.
create table public.farmshield_land_integrity_cases (
 id uuid primary key default gen_random_uuid(),
 registration_id uuid not null references public.farmshield_registrations(id),
 owner_id uuid not null references auth.users(id),
 reported_by uuid not null default auth.uid() references auth.users(id),
 document_id uuid references public.farmshield_land_documents(id),
 category text not null check(category in ('document_authenticity','conflicting_claim','identity_mismatch','other')),
 description text not null check(length(trim(description)) between 1 and 2000),
 created_at timestamptz not null default clock_timestamp()
);
create index land_integrity_owner_idx on public.farmshield_land_integrity_cases(owner_id,created_at desc,id);
alter table public.farmshield_land_integrity_cases enable row level security;
revoke all on public.farmshield_land_integrity_cases from anon,authenticated;
grant select on public.farmshield_land_integrity_cases to authenticated;
grant insert(registration_id,owner_id,document_id,category,description) on public.farmshield_land_integrity_cases to authenticated;
create policy land_integrity_read on public.farmshield_land_integrity_cases for select to authenticated using(owner_id=(select auth.uid()) or exists(select 1 from public.farmshield_admins where user_id=(select auth.uid())));
create policy land_integrity_report on public.farmshield_land_integrity_cases for insert to authenticated with check(
 reported_by=(select auth.uid()) and owner_id<>(select auth.uid()) and exists(select 1 from public.farmshield_admins where user_id=(select auth.uid()))
 and exists(select 1 from public.farmshield_registrations r where r.id=farmshield_land_integrity_cases.registration_id and r.owner_id=farmshield_land_integrity_cases.owner_id)
 and (document_id is null or exists(select 1 from public.farmshield_land_documents d where d.id=document_id and d.registration_id=farmshield_land_integrity_cases.registration_id))
);

create table public.farmshield_land_integrity_responses (
 case_id uuid primary key references public.farmshield_land_integrity_cases(id),
 submitted_by uuid not null default auth.uid() references auth.users(id),
 explanation text not null check(length(trim(explanation)) between 1 and 2000),
 created_at timestamptz not null default clock_timestamp()
);
alter table public.farmshield_land_integrity_responses enable row level security;
revoke all on public.farmshield_land_integrity_responses from anon,authenticated;
grant select on public.farmshield_land_integrity_responses to authenticated;
grant insert(case_id,explanation) on public.farmshield_land_integrity_responses to authenticated;
create policy land_integrity_response_read on public.farmshield_land_integrity_responses for select to authenticated using(exists(select 1 from public.farmshield_land_integrity_cases c where c.id=case_id));
create policy land_integrity_response_owner on public.farmshield_land_integrity_responses for insert to authenticated with check(submitted_by=(select auth.uid()) and exists(select 1 from public.farmshield_land_integrity_cases c where c.id=case_id and c.owner_id=(select auth.uid())));

create table public.farmshield_land_integrity_decisions (
 case_id uuid primary key references public.farmshield_land_integrity_cases(id),
 reviewer_id uuid not null default auth.uid() references auth.users(id),
 outcome text not null check(outcome in ('confirmed_misrepresentation','not_substantiated','inconclusive')),
 evidence_reference text check(length(trim(evidence_reference)) between 1 and 160),
 notes text not null check(length(trim(notes)) between 1 and 2000),
 created_at timestamptz not null default clock_timestamp(),
 check(outcome<>'confirmed_misrepresentation' or evidence_reference is not null)
);
alter table public.farmshield_land_integrity_decisions enable row level security;
revoke all on public.farmshield_land_integrity_decisions from anon,authenticated;
grant select on public.farmshield_land_integrity_decisions to authenticated;
grant insert(case_id,outcome,evidence_reference,notes) on public.farmshield_land_integrity_decisions to authenticated;
create policy land_integrity_decision_read on public.farmshield_land_integrity_decisions for select to authenticated using(exists(select 1 from public.farmshield_land_integrity_cases c where c.id=case_id));
create policy land_integrity_decision_admin on public.farmshield_land_integrity_decisions for insert to authenticated with check(
 reviewer_id=(select auth.uid()) and exists(select 1 from public.farmshield_admins where user_id=(select auth.uid()))
 and exists(select 1 from public.farmshield_land_integrity_cases c where c.id=case_id and c.owner_id<>(select auth.uid()) and (farmshield_land_integrity_decisions.outcome<>'confirmed_misrepresentation' or (c.reported_by<>(select auth.uid()) and (c.created_at<=now()-interval '7 days' or exists(select 1 from public.farmshield_land_integrity_responses r where r.case_id=c.id)))))
);

create table public.farmshield_land_integrity_appeals (
 case_id uuid primary key references public.farmshield_land_integrity_decisions(case_id),
 appealed_by uuid not null default auth.uid() references auth.users(id),
 explanation text not null check(length(trim(explanation)) between 1 and 2000),
 created_at timestamptz not null default clock_timestamp()
);
alter table public.farmshield_land_integrity_appeals enable row level security;
revoke all on public.farmshield_land_integrity_appeals from anon,authenticated;
grant select on public.farmshield_land_integrity_appeals to authenticated;
grant insert(case_id,explanation) on public.farmshield_land_integrity_appeals to authenticated;
create policy land_integrity_appeal_read on public.farmshield_land_integrity_appeals for select to authenticated using(exists(select 1 from public.farmshield_land_integrity_cases c where c.id=case_id));
create policy land_integrity_appeal_owner on public.farmshield_land_integrity_appeals for insert to authenticated with check(
 appealed_by=(select auth.uid()) and exists(select 1 from public.farmshield_land_integrity_cases c join public.farmshield_land_integrity_decisions d on d.case_id=c.id where c.id=farmshield_land_integrity_appeals.case_id and c.owner_id=(select auth.uid()) and d.outcome='confirmed_misrepresentation')
);

create table public.farmshield_land_integrity_appeal_reviews (
 case_id uuid primary key references public.farmshield_land_integrity_appeals(case_id),
 reviewer_id uuid not null default auth.uid() references auth.users(id),
 outcome text not null check(outcome in ('upheld','overturned','inconclusive')),
 evidence_reference text not null check(length(trim(evidence_reference)) between 1 and 160),
 notes text not null check(length(trim(notes)) between 1 and 2000),
 created_at timestamptz not null default clock_timestamp()
);
alter table public.farmshield_land_integrity_appeal_reviews enable row level security;
revoke all on public.farmshield_land_integrity_appeal_reviews from anon,authenticated;
grant select on public.farmshield_land_integrity_appeal_reviews to authenticated;
grant insert(case_id,outcome,evidence_reference,notes) on public.farmshield_land_integrity_appeal_reviews to authenticated;
create policy land_integrity_appeal_review_read on public.farmshield_land_integrity_appeal_reviews for select to authenticated using(exists(select 1 from public.farmshield_land_integrity_cases c where c.id=case_id));
create policy land_integrity_appeal_review_independent on public.farmshield_land_integrity_appeal_reviews for insert to authenticated with check(
 reviewer_id=(select auth.uid()) and exists(select 1 from public.farmshield_admins where user_id=(select auth.uid()))
 and exists(select 1 from public.farmshield_land_integrity_cases c join public.farmshield_land_integrity_decisions d on d.case_id=c.id where c.id=farmshield_land_integrity_appeal_reviews.case_id and d.reviewer_id<>(select auth.uid()) and c.reported_by<>(select auth.uid()) and c.owner_id<>(select auth.uid()))
);

