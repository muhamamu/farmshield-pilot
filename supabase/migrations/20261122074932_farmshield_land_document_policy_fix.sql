-- Avoid the metadata/storage policy cycle while checking an uploaded object exists.
-- This helper only answers whether the signed-in owner has an object at their own path.
create function farmshield_private.land_object_exists_for_owner(object_name text) returns boolean
language sql stable security definer set search_path='' as $$
 select auth.uid() is not null and split_part(object_name,'/',1)=auth.uid()::text
 and exists(select 1 from storage.objects o where o.bucket_id='farmshield-land-documents' and o.name=object_name)
$$;
revoke all on function farmshield_private.land_object_exists_for_owner(text) from public,anon,authenticated;
grant execute on function farmshield_private.land_object_exists_for_owner(text) to authenticated;
alter policy land_document_metadata_submit on public.farmshield_land_documents with check(
 owner_id=(select auth.uid()) and coalesce((select auth.jwt())->>'is_anonymous','false')='false'
 and exists(select 1 from public.farmshield_registrations r join public.farmshield_farm_state s on s.owner_id=r.owner_id and s.local_farm_id=r.local_farm_id where r.id=registration_id and r.owner_id=(select auth.uid()) and s.deleted_at is null)
 and farmshield_private.land_object_exists_for_owner(object_path)
);

