-- Cover the consumed_device_id foreign key for efficient parent-row checks.
-- This index does not change row access or RLS policy behavior.
begin;

create index if not exists hermes_device_pairing_codes_consumed_device_id_idx
  on public.hermes_device_pairing_codes (consumed_device_id);

commit;
