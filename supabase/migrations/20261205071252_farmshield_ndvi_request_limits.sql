create table public.farmshield_ndvi_request_limits (
  user_id uuid primary key references auth.users(id) on delete cascade,
  last_request_at timestamptz not null
);
alter table public.farmshield_ndvi_request_limits enable row level security;
revoke all on table public.farmshield_ndvi_request_limits from public, anon, authenticated;
grant select, insert, update on table public.farmshield_ndvi_request_limits to service_role;

create function public.farmshield_reserve_ndvi_request(p_user_id uuid)
returns boolean
language sql
security invoker
set search_path = ''
as $$
  with reservation as (
    insert into public.farmshield_ndvi_request_limits as limits (user_id, last_request_at)
    values (p_user_id, statement_timestamp())
    on conflict (user_id) do update
      set last_request_at = excluded.last_request_at
      where limits.last_request_at <= excluded.last_request_at - interval '1 minute'
    returning 1
  )
  select exists (select 1 from reservation);
$$;
revoke all on function public.farmshield_reserve_ndvi_request(uuid) from public, anon, authenticated;
grant execute on function public.farmshield_reserve_ndvi_request(uuid) to service_role;
