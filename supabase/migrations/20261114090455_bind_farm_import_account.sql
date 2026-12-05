create or replace function public.farmshield_import_farm(farm_data jsonb,was_deleted boolean default false) returns boolean
language plpgsql security invoker set search_path='' as $$
declare farm_id uuid:=(farm_data->>'id')::uuid;saved public.farmshield_farms%rowtype;deleted timestamptz;
begin
 if auth.uid() is null then raise exception 'Sign in to import farms' using errcode='42501';end if;
 if farm_data->>'_importOwner' is distinct from auth.uid()::text then raise exception 'The account changed. Restart this import.' using errcode='42501';end if;
 farm_data:=farm_data-'_importOwner';
 select * into saved from public.farmshield_farms where owner_id=auth.uid() and local_farm_id=farm_id for update;
 if found then
  select deleted_at into deleted from public.farmshield_farm_state where owner_id=auth.uid() and local_farm_id=farm_id;
  if saved.revision<>1 or saved.payload->>'_migrationSource' is distinct from 'registration' or deleted is not null then return false;end if;
  update public.farmshield_farms set payload=farm_data where owner_id=auth.uid() and local_farm_id=farm_id;
 else
  insert into public.farmshield_farms(owner_id,local_farm_id,payload) values(auth.uid(),farm_id,farm_data);
 end if;
 if was_deleted then update public.farmshield_farm_state set deleted_at=clock_timestamp() where owner_id=auth.uid() and local_farm_id=farm_id;end if;
 return true;
end $$;
revoke all on function public.farmshield_import_farm(jsonb,boolean) from public,anon;
grant execute on function public.farmshield_import_farm(jsonb,boolean) to authenticated;

