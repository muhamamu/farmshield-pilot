-- Private, owner-authorized, time-limited shares of a submitted assessment.
create table public.farmshield_certificates (
 id uuid primary key default gen_random_uuid(),
 token uuid not null unique default gen_random_uuid(),
 assessment_id uuid not null references public.farmshield_land_assessments(id),
 owner_id uuid not null default auth.uid() references auth.users(id),
 share_farm_name boolean not null default false,
 expires_at timestamptz not null,
 created_at timestamptz not null default clock_timestamp(),
 check(expires_at>created_at and expires_at<=created_at+interval '30 days')
);
create index farmshield_certificates_owner_idx on public.farmshield_certificates(owner_id,created_at desc,id);
alter table public.farmshield_certificates enable row level security;
revoke all on public.farmshield_certificates from anon,authenticated;
grant select on public.farmshield_certificates to authenticated;
grant insert(assessment_id,share_farm_name,expires_at) on public.farmshield_certificates to authenticated;
create policy farm_certificate_owner_read on public.farmshield_certificates for select to authenticated using(owner_id=(select auth.uid()));
create policy farm_certificate_owner_create on public.farmshield_certificates for insert to authenticated with check(
 owner_id=(select auth.uid()) and coalesce((select auth.jwt())->>'is_anonymous','false')='false'
 and exists(select 1 from public.farmshield_land_assessments a join public.farmshield_registrations r on r.id=a.registration_id join public.farmshield_farm_state s on s.owner_id=r.owner_id and s.local_farm_id=r.local_farm_id where a.id=assessment_id and r.owner_id=(select auth.uid()) and s.deleted_at is null and a.grade in ('A','B') and a.expires_on>=(now() at time zone 'Africa/Lagos')::date and farmshield_certificates.expires_at<=((a.expires_on+1)::timestamp at time zone 'Africa/Lagos') and not exists(select 1 from public.farmshield_registrations later where later.owner_id=r.owner_id and later.local_farm_id=r.local_farm_id and (later.created_at,later.id)>(r.created_at,r.id)) and not exists(select 1 from public.farmshield_land_assessments later where later.registration_id=a.registration_id and (later.created_at,later.id)>(a.created_at,a.id)))
);
create table public.farmshield_certificate_revocations (
 certificate_id uuid primary key references public.farmshield_certificates(id),
 revoked_at timestamptz not null default clock_timestamp()
);
alter table public.farmshield_certificate_revocations enable row level security;
revoke all on public.farmshield_certificate_revocations from anon,authenticated;
grant select on public.farmshield_certificate_revocations to authenticated;
grant insert(certificate_id) on public.farmshield_certificate_revocations to authenticated;
create policy certificate_revocation_owner_read on public.farmshield_certificate_revocations for select to authenticated using(exists(select 1 from public.farmshield_certificates c where c.id=certificate_id and c.owner_id=(select auth.uid())));
create policy certificate_revocation_owner_insert on public.farmshield_certificate_revocations for insert to authenticated with check(exists(select 1 from public.farmshield_certificates c where c.id=certificate_id and c.owner_id=(select auth.uid())));

-- A narrow, non-exposed helper checks an unguessable capability for a signed-in recipient.
-- Invalid, revoked, expired and unknown tokens all disclose nothing beyond unavailable.
create schema farmshield_certificate_private;
revoke all on schema farmshield_certificate_private from public,anon,authenticated;
grant usage on schema farmshield_certificate_private to authenticated;
create function farmshield_certificate_private.check_share(share_token uuid) returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare c public.farmshield_certificates%rowtype; a public.farmshield_land_assessments%rowtype; r public.farmshield_registrations%rowtype;
begin
 if auth.uid() is null or coalesce(auth.jwt()->>'is_anonymous','false')<>'false' then return jsonb_build_object('status','unavailable');end if;
 select * into c from public.farmshield_certificates where token=share_token;
 if not found or c.expires_at<=now() or exists(select 1 from public.farmshield_certificate_revocations q where q.certificate_id=c.id) then return jsonb_build_object('status','unavailable');end if;
 select * into a from public.farmshield_land_assessments where id=c.assessment_id;
 select * into r from public.farmshield_registrations where id=a.registration_id;
 if a.grade not in ('A','B') or a.expires_on<(now() at time zone 'Africa/Lagos')::date or not exists(select 1 from public.farmshield_farm_state s where s.owner_id=r.owner_id and s.local_farm_id=r.local_farm_id and s.deleted_at is null) or exists(select 1 from public.farmshield_registrations later where later.owner_id=r.owner_id and later.local_farm_id=r.local_farm_id and (later.created_at,later.id)>(r.created_at,r.id)) or exists(select 1 from public.farmshield_land_assessments later where later.registration_id=a.registration_id and (later.created_at,later.id)>(a.created_at,a.id)) then return jsonb_build_object('status','recheck_required');end if;
 return jsonb_build_object('status','current_record','certificate_number','FSC-'||c.id::text,'grade',a.grade,'rights_basis',a.rights_basis,'assessment_date',a.registry_checked_on,'assessment_expiry',a.expires_on,'share_expiry',c.expires_at,'issued_at',c.created_at,'farm_name',case when c.share_farm_name then r.farm_name else null end);
end $$;
revoke all on function farmshield_certificate_private.check_share(uuid) from public,anon,authenticated;
grant execute on function farmshield_certificate_private.check_share(uuid) to authenticated;
create function public.farmshield_check_certificate(share_token uuid) returns jsonb
language sql stable security invoker set search_path='' as $$ select farmshield_certificate_private.check_share(share_token) $$;
revoke all on function public.farmshield_check_certificate(uuid) from public,anon,authenticated;
grant execute on function public.farmshield_check_certificate(uuid) to authenticated;

