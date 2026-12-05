create function farmshield_certificate_private.prevent_duplicate_active_certificate() returns trigger
language plpgsql volatile security invoker set search_path='' as $$
begin
  -- All inserts for the current assessment serialize before checking active links.
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(new.assessment_id::text, 0));
  if exists (
    select 1 from public.farmshield_certificates c
    where c.assessment_id=new.assessment_id and c.owner_id=new.owner_id
      and c.expires_at>pg_catalog.clock_timestamp()
      and not exists(select 1 from public.farmshield_certificate_revocations v where v.certificate_id=c.id)
  ) then
    raise exception 'An active verification link already exists' using errcode='23505';
  end if;
  return new;
end;
$$;
revoke all on function farmshield_certificate_private.prevent_duplicate_active_certificate() from public,anon,authenticated;
create trigger farmshield_one_active_certificate
before insert on public.farmshield_certificates
for each row execute function farmshield_certificate_private.prevent_duplicate_active_certificate();
