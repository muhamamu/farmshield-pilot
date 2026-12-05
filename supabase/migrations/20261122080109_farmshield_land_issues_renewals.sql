-- Private reports and human findings; no automatic title or lending decision.
create table public.farmshield_land_issues (
 id uuid primary key default gen_random_uuid(),
 registration_id uuid not null references public.farmshield_registrations(id),
 reported_by uuid not null default auth.uid() references auth.users(id),
 category text not null check(category in ('dispute','mortgage','encumbrance','other')),
 description text not null check(length(trim(description)) between 1 and 2000),
 reported_on date not null,
 created_at timestamptz not null default clock_timestamp(),
 check(reported_on<=(created_at at time zone 'Africa/Lagos')::date)
);
create index land_issues_registration_idx on public.farmshield_land_issues(registration_id,created_at desc,id);
alter table public.farmshield_land_issues enable row level security;
revoke all on public.farmshield_land_issues from anon,authenticated;
grant select on public.farmshield_land_issues to authenticated;
grant insert(registration_id,category,description,reported_on) on public.farmshield_land_issues to authenticated;
create policy land_issue_read on public.farmshield_land_issues for select to authenticated using(exists(select 1 from public.farmshield_registrations r where r.id=registration_id));
create policy land_issue_report on public.farmshield_land_issues for insert to authenticated with check(
 reported_by=(select auth.uid()) and coalesce((select auth.jwt())->>'is_anonymous','false')='false'
 and exists(select 1 from public.farmshield_registrations r join public.farmshield_farm_state s on s.owner_id=r.owner_id and s.local_farm_id=r.local_farm_id where r.id=registration_id and s.deleted_at is null)
);

create table public.farmshield_land_issue_findings (
 id uuid primary key default gen_random_uuid(),
 issue_id uuid not null references public.farmshield_land_issues(id),
 reviewer_id uuid not null default auth.uid() references auth.users(id),
 outcome text not null check(outcome in ('investigating','inconclusive','confirmed','resolved','not_substantiated')),
 source_reference text check(length(trim(source_reference)) between 1 and 160),
 checked_on date not null,
 notes text not null check(length(trim(notes)) between 1 and 2000),
 created_at timestamptz not null default clock_timestamp(),
 check(checked_on<=(created_at at time zone 'Africa/Lagos')::date),
 check(outcome not in ('confirmed','resolved','not_substantiated') or source_reference is not null)
);
create index land_issue_findings_issue_idx on public.farmshield_land_issue_findings(issue_id,created_at desc,id);
alter table public.farmshield_land_issue_findings enable row level security;
revoke all on public.farmshield_land_issue_findings from anon,authenticated;
grant select on public.farmshield_land_issue_findings to authenticated;
grant insert(issue_id,outcome,source_reference,checked_on,notes) on public.farmshield_land_issue_findings to authenticated;
create policy land_issue_finding_read on public.farmshield_land_issue_findings for select to authenticated using(exists(select 1 from public.farmshield_land_issues i where i.id=issue_id));
create policy land_issue_finding_admin on public.farmshield_land_issue_findings for insert to authenticated with check(
 reviewer_id=(select auth.uid()) and exists(select 1 from public.farmshield_admins where user_id=(select auth.uid()))
);

create table public.farmshield_land_renewal_requests (
 assessment_id uuid primary key references public.farmshield_land_assessments(id),
 requested_by uuid not null default auth.uid() references auth.users(id),
 reason text not null check(length(trim(reason)) between 1 and 1000),
 requested_at timestamptz not null default clock_timestamp()
);
alter table public.farmshield_land_renewal_requests enable row level security;
revoke all on public.farmshield_land_renewal_requests from anon,authenticated;
grant select on public.farmshield_land_renewal_requests to authenticated;
grant insert(assessment_id,reason) on public.farmshield_land_renewal_requests to authenticated;
create policy land_renewal_read on public.farmshield_land_renewal_requests for select to authenticated using(exists(select 1 from public.farmshield_land_assessments a where a.id=assessment_id));
create policy land_renewal_owner_request on public.farmshield_land_renewal_requests for insert to authenticated with check(
 requested_by=(select auth.uid()) and coalesce((select auth.jwt())->>'is_anonymous','false')='false'
 and exists(select 1 from public.farmshield_land_assessments a join public.farmshield_registrations r on r.id=a.registration_id join public.farmshield_farm_state s on s.owner_id=r.owner_id and s.local_farm_id=r.local_farm_id where a.id=farmshield_land_renewal_requests.assessment_id and r.owner_id=(select auth.uid()) and s.deleted_at is null and a.grade in ('A','B') and a.expires_on is not null and not exists(select 1 from public.farmshield_land_assessments later where later.registration_id=a.registration_id and (later.created_at,later.id)>(a.created_at,a.id)))
);

