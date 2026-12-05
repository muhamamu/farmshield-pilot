-- Keep integrity responses and independent-review details private to the case
-- owner and authorized FarmShield admins. Earlier policies only checked that
-- any related case existed, exposing all cases to any signed-in account.
drop policy if exists land_integrity_decision_read on public.farmshield_land_integrity_decisions;
create policy land_integrity_decision_read
on public.farmshield_land_integrity_decisions
for select to authenticated
using (exists (
  select 1 from public.farmshield_land_integrity_cases c
  where c.id = farmshield_land_integrity_decisions.case_id
    and (c.owner_id = (select auth.uid()) or exists (
      select 1 from public.farmshield_admins a where a.user_id = (select auth.uid())
    ))
));

drop policy if exists land_integrity_response_read on public.farmshield_land_integrity_responses;
create policy land_integrity_response_read
on public.farmshield_land_integrity_responses
for select to authenticated
using (exists (
  select 1 from public.farmshield_land_integrity_cases c
  where c.id = farmshield_land_integrity_responses.case_id
    and (c.owner_id = (select auth.uid()) or exists (
      select 1 from public.farmshield_admins a where a.user_id = (select auth.uid())
    ))
));

drop policy if exists land_integrity_appeal_read on public.farmshield_land_integrity_appeals;
create policy land_integrity_appeal_read
on public.farmshield_land_integrity_appeals
for select to authenticated
using (exists (
  select 1 from public.farmshield_land_integrity_cases c
  where c.id = farmshield_land_integrity_appeals.case_id
    and (c.owner_id = (select auth.uid()) or exists (
      select 1 from public.farmshield_admins a where a.user_id = (select auth.uid())
    ))
));

drop policy if exists land_integrity_appeal_review_read on public.farmshield_land_integrity_appeal_reviews;
create policy land_integrity_appeal_review_read
on public.farmshield_land_integrity_appeal_reviews
for select to authenticated
using (exists (
  select 1 from public.farmshield_land_integrity_cases c
  where c.id = farmshield_land_integrity_appeal_reviews.case_id
    and (c.owner_id = (select auth.uid()) or exists (
      select 1 from public.farmshield_admins a where a.user_id = (select auth.uid())
    ))
));
