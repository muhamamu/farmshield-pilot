-- Allow farmers to report concerns about their own submitted land records.
-- Keep the existing reviewer policy for staff reports about other accounts.
create policy land_integrity_owner_report
on public.farmshield_land_integrity_cases
for insert to authenticated
with check (
  owner_id = (select auth.uid())
  and reported_by = (select auth.uid())
  and exists (
    select 1 from public.farmshield_registrations r
    where r.id = farmshield_land_integrity_cases.registration_id
      and r.owner_id = farmshield_land_integrity_cases.owner_id
  )
  and (
    document_id is null
    or exists (
      select 1 from public.farmshield_land_documents d
      where d.id = farmshield_land_integrity_cases.document_id
        and d.registration_id = farmshield_land_integrity_cases.registration_id
        and d.owner_id = (select auth.uid())
    )
  )
);
