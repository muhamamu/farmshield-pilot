-- A stable private passport identifier for a farm, independent of its submission versions.
alter table public.farmshield_farm_state add column passport_id uuid not null default gen_random_uuid();
alter table public.farmshield_farm_state add constraint farmshield_passport_id_unique unique(passport_id);
-- Existing owner/admin row policies and column-specific update grants remain unchanged.
-- No public lookup or external sharing is enabled by this migration.

