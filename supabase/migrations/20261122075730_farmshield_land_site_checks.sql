create table public.farmshield_land_site_checks (
 id uuid primary key default gen_random_uuid(),
 registration_id uuid not null references public.farmshield_registrations(id),
 reviewer_id uuid not null default auth.uid() references auth.users(id),
 kind text not null check(kind in ('survey','inspection')),
 observed_on date not null,
 source_reference text not null check(length(trim(source_reference)) between 1 and 160),
 boundary jsonb not null default '[]'::jsonb check(jsonb_typeof(boundary)='array' and jsonb_array_length(boundary)<=1000),
 outcome text not null check(outcome in ('consistent','needs_followup','not_confirmed')),
 notes text not null check(length(trim(notes)) between 1 and 2000),
 created_at timestamptz not null default clock_timestamp(),
 check(observed_on<=(created_at at time zone 'Africa/Lagos')::date),
 check((kind='survey' and jsonb_array_length(boundary)>=3) or (kind='inspection' and jsonb_array_length(boundary)=0))
);
create index land_site_checks_registration_idx on public.farmshield_land_site_checks(registration_id,created_at desc,id);
alter table public.farmshield_land_site_checks enable row level security;
revoke all on public.farmshield_land_site_checks from anon,authenticated;
grant select on public.farmshield_land_site_checks to authenticated;
grant insert(registration_id,kind,observed_on,source_reference,boundary,outcome,notes) on public.farmshield_land_site_checks to authenticated;
create policy land_site_check_read on public.farmshield_land_site_checks for select to authenticated using(exists(select 1 from public.farmshield_registrations r where r.id=registration_id));
create policy land_site_check_admin_insert on public.farmshield_land_site_checks for insert to authenticated with check(
 reviewer_id=(select auth.uid()) and exists(select 1 from public.farmshield_admins where user_id=(select auth.uid()))
 and exists(select 1 from public.farmshield_registrations r join public.farmshield_farm_state s on s.owner_id=r.owner_id and s.local_farm_id=r.local_farm_id where r.id=registration_id and s.deleted_at is null)
);
create trigger validate_land_site_boundary before insert on public.farmshield_land_site_checks for each row execute function farmshield_private.validate_registration_boundary();

