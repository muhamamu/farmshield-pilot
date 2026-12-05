create function farmshield_private.preserve_submitted_farm() returns trigger
language plpgsql security invoker set search_path='' as $$
begin
 insert into public.farmshield_farms(owner_id,local_farm_id,payload)
 values(new.owner_id,new.local_farm_id,jsonb_build_object('id',new.local_farm_id::text,'name',new.farm_name,'crop',new.crop,'size',new.area_ha,'location',new.location,
 'point',jsonb_build_object('lat',new.latitude,'lon',new.longitude),'boundary',new.boundary,'_migrationSource','registration')) on conflict do nothing;
 return new;
end $$;
revoke all on function farmshield_private.preserve_submitted_farm() from public,anon,authenticated;
create trigger preserve_submitted_farm after insert on public.farmshield_registrations for each row execute function farmshield_private.preserve_submitted_farm();

