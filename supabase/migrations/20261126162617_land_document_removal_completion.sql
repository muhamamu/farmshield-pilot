-- Keep the evidence review record while recording completion of a permitted
-- file removal. The object itself is removed through the Storage API first.
alter table public.farmshield_land_documents
  add column if not exists file_removed_at timestamptz;

create or replace function public.farmshield_complete_land_document_removal(requested_document_id uuid)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  target public.farmshield_land_documents%rowtype;
begin
  if auth.uid() is null or not exists (
    select 1 from public.farmshield_admins a where a.user_id = auth.uid()
  ) then
    raise exception 'Authorized reviewer access is required';
  end if;

  select * into target
  from public.farmshield_land_documents d
  where d.id = requested_document_id
  for update;

  if not found then return false; end if;
  if target.file_removed_at is not null then return true; end if;

  if not exists (
    select 1 from public.farmshield_land_removal_requests q
    where q.document_id = target.id
  ) and not (
    target.retention_choice = 'remove_after_review'
    and exists (
      select 1 from public.farmshield_land_document_reviews v
      where v.document_id = target.id
    )
  ) then
    raise exception 'The retention choice or a farmer request does not permit removal';
  end if;

  update public.farmshield_land_documents
  set file_removed_at = clock_timestamp()
  where id = target.id and file_removed_at is null;
  return true;
end;
$$;

revoke all on function public.farmshield_complete_land_document_removal(uuid) from public, anon;
grant execute on function public.farmshield_complete_land_document_removal(uuid) to authenticated;
