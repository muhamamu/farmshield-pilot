-- Evaluate stable auth helpers once per statement instead of once per row.
-- This keeps the owner, farm, scan, and document-binding checks unchanged.
alter policy land_drafts_read_own on public.farmshield_land_document_drafts
  using (owner_id = (select auth.uid()));

alter policy land_drafts_delete_own on public.farmshield_land_document_drafts
  using (owner_id = (select auth.uid()));

alter policy land_drafts_insert_own on public.farmshield_land_document_drafts
  with check (
    owner_id = (select auth.uid())
    and coalesce((select auth.jwt())->>'is_anonymous', 'false') = 'false'
    and exists (
      select 1
      from public.farmshield_farms f
      join public.farmshield_farm_state s using (owner_id, local_farm_id)
      where f.owner_id = (select auth.uid())
        and f.local_farm_id = farmshield_land_document_drafts.local_farm_id
        and s.deleted_at is null
    )
    and farmshield_private.land_object_exists_for_owner(object_path)
  );

alter policy land_document_metadata_submit on public.farmshield_land_documents
  with check (
    owner_id = (select auth.uid())
    and coalesce((select auth.jwt())->>'is_anonymous', 'false') = 'false'
    and scan_status = 'clean'
    and farmshield_private.land_object_is_clean(owner_id, object_path)
    and farmshield_private.land_object_exists_for_owner(object_path)
    and exists (
      select 1
      from public.farmshield_registrations r
      join public.farmshield_farm_state s using (owner_id, local_farm_id)
      where r.id = farmshield_land_documents.registration_id
        and r.owner_id = (select auth.uid())
        and s.deleted_at is null
        and (
          split_part(farmshield_land_documents.object_path, '/', 2) = r.id::text
          or exists (
            select 1
            from public.farmshield_land_document_drafts d
            where d.owner_id = r.owner_id
              and d.local_farm_id = r.local_farm_id
              and d.id = farmshield_land_documents.id
              and d.object_path = farmshield_land_documents.object_path
              and d.document_type = farmshield_land_documents.document_type
              and d.rights_basis = farmshield_land_documents.rights_basis
              and d.retention_choice = farmshield_land_documents.retention_choice
              and d.scan_status = 'clean'
          )
        )
    )
  );
