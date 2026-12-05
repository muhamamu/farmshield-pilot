-- A certificate URL is an explicit bearer link. The public routine returns
-- only certificate status and the fields the farmer chose to share.
create or replace function farmshield_certificate_private.check_share(share_token uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  c public.farmshield_certificates%rowtype;
  a public.farmshield_land_assessments%rowtype;
  r public.farmshield_registrations%rowtype;
begin
  if coalesce(auth.jwt()->>'is_anonymous','false') <> 'false' then
    return jsonb_build_object('status','unavailable');
  end if;
  select * into c from public.farmshield_certificates where token=share_token;
  if not found or c.expires_at<=now() or exists(
    select 1 from public.farmshield_certificate_revocations q where q.certificate_id=c.id
  ) then
    return jsonb_build_object('status','unavailable');
  end if;
  select * into a from public.farmshield_land_assessments where id=c.assessment_id;
  select * into r from public.farmshield_registrations where id=a.registration_id;
  if a.grade not in ('A','B')
    or a.expires_on < (now() at time zone 'Africa/Lagos')::date
    or not exists(select 1 from public.farmshield_farm_state s
      where s.owner_id=r.owner_id and s.local_farm_id=r.local_farm_id and s.deleted_at is null)
    or exists(select 1 from public.farmshield_registrations later
      where later.owner_id=r.owner_id and later.local_farm_id=r.local_farm_id
        and (later.created_at,later.id)>(r.created_at,r.id))
    or exists(select 1 from public.farmshield_land_assessments later
      where later.registration_id=a.registration_id and (later.created_at,later.id)>(a.created_at,a.id)) then
    return jsonb_build_object('status','recheck_required');
  end if;
  return jsonb_build_object(
    'status','current_record',
    'certificate_number','FSC-'||c.id::text,
    'grade',a.grade,
    'rights_basis',a.rights_basis,
    'assessment_date',a.registry_checked_on,
    'assessment_expiry',a.expires_on,
    'share_expiry',c.expires_at,
    'issued_at',c.created_at,
    'farm_name',case when c.share_farm_name then r.farm_name else null end
  );
end;
$$;

create or replace function public.farmshield_check_certificate(share_token uuid)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select farmshield_certificate_private.check_share(share_token)
$$;
revoke all on function public.farmshield_check_certificate(uuid) from public;
grant execute on function public.farmshield_check_certificate(uuid) to anon, authenticated;
