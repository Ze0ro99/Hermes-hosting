-- Premium-gated one-time Hermes pairing and signed liveness only.
-- No reward policy or compute settlement is enabled by this migration.
begin;

create table if not exists public.hermes_device_pairing_codes (
  code_hash text primary key check (code_hash ~ '^[0-9a-f]{64}$'),
  owner_pi_uid text not null check (length(btrim(owner_pi_uid)) between 3 and 160),
  expires_at timestamptz not null,
  consumed_at timestamptz,
  consumed_device_id uuid references public.hermes_runtime_devices(id) on delete set null,
  created_at timestamptz not null default now(),
  check (expires_at > created_at),
  check (expires_at <= created_at + interval '31 minutes')
);

create index if not exists hermes_device_pairing_codes_owner_created_idx
  on public.hermes_device_pairing_codes(owner_pi_uid, created_at desc);

alter table public.hermes_device_pairing_codes enable row level security;
revoke all on table public.hermes_device_pairing_codes from public, anon, authenticated;
grant all on table public.hermes_device_pairing_codes to service_role;
drop policy if exists "service role manages Hermes pairing codes" on public.hermes_device_pairing_codes;
create policy "service role manages Hermes pairing codes"
  on public.hermes_device_pairing_codes for all to service_role
  using (true) with check (true);

create unique index if not exists hermes_runtime_devices_active_public_key_unique
  on public.hermes_runtime_devices(public_key_spki_base64)
  where status = 'active';

create or replace function public.create_hermes_device_pairing_code(
  p_owner_pi_uid text,
  p_code_hash text,
  p_expires_at timestamptz
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_active_count integer;
begin
  if p_owner_pi_uid is null
     or length(btrim(p_owner_pi_uid)) not between 3 and 160
     or p_code_hash is null
     or p_code_hash !~ '^[0-9a-f]{64}$'
     or p_expires_at is null
     or p_expires_at <= now()
     or p_expires_at > now() + interval '31 minutes' then
    raise exception 'INVALID_HERMES_PAIRING_CODE';
  end if;

  perform pg_catalog.pg_advisory_xact_lock(
    pg_catalog.hashtextextended(p_owner_pi_uid, 0)
  );

  select count(*) into v_active_count
  from public.hermes_runtime_devices
  where owner_pi_uid = p_owner_pi_uid and status = 'active';

  if v_active_count >= 3 then
    raise exception 'HERMES_DEVICE_LIMIT_REACHED';
  end if;

  delete from public.hermes_device_pairing_codes
  where owner_pi_uid = p_owner_pi_uid and consumed_at is null;

  insert into public.hermes_device_pairing_codes(code_hash, owner_pi_uid, expires_at)
  values (p_code_hash, p_owner_pi_uid, p_expires_at);

  return jsonb_build_object('ok', true, 'expires_at', p_expires_at);
end;
$function$;

create or replace function public.consume_hermes_device_pairing_code(
  p_code_hash text,
  p_device_label text,
  p_public_key_spki_base64 text
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_code public.hermes_device_pairing_codes%rowtype;
  v_device public.hermes_runtime_devices%rowtype;
  v_owner_pi_uid text;
  v_active_count integer;
begin
  if p_code_hash is null
     or p_code_hash !~ '^[0-9a-f]{64}$'
     or p_device_label is null
     or length(btrim(p_device_label)) not between 2 and 80
     or p_public_key_spki_base64 is null
     or length(p_public_key_spki_base64) <> 60
     or p_public_key_spki_base64 !~ '^[A-Za-z0-9+/]{59}=$' then
    raise exception 'INVALID_HERMES_PAIRING_REQUEST';
  end if;

  select owner_pi_uid into v_owner_pi_uid
  from public.hermes_device_pairing_codes
  where code_hash = p_code_hash;

  if not found then
    raise exception 'HERMES_PAIRING_CODE_INVALID';
  end if;

  perform pg_catalog.pg_advisory_xact_lock(
    pg_catalog.hashtextextended(v_owner_pi_uid, 0)
  );

  select * into v_code
  from public.hermes_device_pairing_codes
  where code_hash = p_code_hash
  for update;

  if not found then
    raise exception 'HERMES_PAIRING_CODE_INVALID';
  end if;

  if v_code.consumed_at is not null then
    if v_code.consumed_device_id is not null then
      select * into v_device
      from public.hermes_runtime_devices
      where id = v_code.consumed_device_id
        and owner_pi_uid = v_code.owner_pi_uid
        and public_key_spki_base64 = p_public_key_spki_base64
        and status = 'active';

      if found then
        return jsonb_build_object(
          'ok', true, 'device_id', v_device.id,
          'created_at', v_device.created_at, 'idempotent', true
        );
      end if;
    end if;

    raise exception 'HERMES_PAIRING_CODE_ALREADY_CONSUMED';
  end if;

  if v_code.expires_at <= now() then
    raise exception 'HERMES_PAIRING_CODE_EXPIRED';
  end if;

  select count(*) into v_active_count
  from public.hermes_runtime_devices
  where owner_pi_uid = v_code.owner_pi_uid and status = 'active';

  if v_active_count >= 3 then
    raise exception 'HERMES_DEVICE_LIMIT_REACHED';
  end if;

  if exists (
    select 1 from public.hermes_runtime_devices
    where public_key_spki_base64 = p_public_key_spki_base64
      and status = 'active'
  ) then
    raise exception 'HERMES_PUBLIC_KEY_ALREADY_REGISTERED';
  end if;

  insert into public.hermes_runtime_devices(
    owner_pi_uid, device_label, public_key_spki_base64, status
  )
  values (
    v_code.owner_pi_uid, btrim(p_device_label), p_public_key_spki_base64, 'active'
  )
  returning * into v_device;

  update public.hermes_device_pairing_codes
  set consumed_at = now(), consumed_device_id = v_device.id
  where code_hash = p_code_hash;

  return jsonb_build_object(
    'ok', true, 'device_id', v_device.id,
    'created_at', v_device.created_at, 'idempotent', false
  );
end;
$function$;

create or replace function public.revoke_hermes_runtime_device(
  p_owner_pi_uid text,
  p_device_id uuid
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_rows integer;
begin
  if p_owner_pi_uid is null
     or length(btrim(p_owner_pi_uid)) not between 3 and 160
     or p_device_id is null then
    raise exception 'INVALID_HERMES_DEVICE_REVOCATION';
  end if;

  update public.hermes_runtime_devices
  set status = 'revoked', updated_at = now()
  where id = p_device_id
    and owner_pi_uid = p_owner_pi_uid
    and status = 'active';

  get diagnostics v_rows = row_count;
  return jsonb_build_object('ok', v_rows = 1, 'revoked', v_rows = 1);
end;
$function$;

create or replace function public.record_hermes_runtime_heartbeat(
  p_owner_pi_uid text,
  p_device_id uuid,
  p_receipt_id uuid,
  p_evidence_digest text,
  p_occurred_at timestamptz,
  p_signature_base64 text
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_device public.hermes_runtime_devices%rowtype;
  v_existing public.hermes_runtime_receipts%rowtype;
begin
  if p_owner_pi_uid is null
     or length(btrim(p_owner_pi_uid)) not between 3 and 160
     or p_device_id is null
     or p_receipt_id is null
     or p_evidence_digest is null
     or p_evidence_digest !~ '^[0-9a-f]{64}$'
     or p_occurred_at is null
     or abs(extract(epoch from (now() - p_occurred_at))) > 300
     or p_signature_base64 is null
     or length(p_signature_base64) <> 88
     or p_signature_base64 !~ '^[A-Za-z0-9+/]{86}==$' then
    raise exception 'INVALID_HERMES_HEARTBEAT';
  end if;

  select * into v_device
  from public.hermes_runtime_devices
  where id = p_device_id
    and owner_pi_uid = p_owner_pi_uid
    and status = 'active'
  for update;

  if not found then
    raise exception 'HERMES_DEVICE_NOT_REGISTERED';
  end if;

  select * into v_existing
  from public.hermes_runtime_receipts
  where id = p_receipt_id;

  if found then
    if v_existing.device_id <> p_device_id
       or v_existing.owner_pi_uid <> p_owner_pi_uid
       or v_existing.event_type <> 'heartbeat'
       or v_existing.compute_units <> 0
       or v_existing.evidence_digest <> p_evidence_digest
       or v_existing.signature_base64 <> p_signature_base64 then
      raise exception 'HERMES_RECEIPT_ID_REUSED';
    end if;

    return jsonb_build_object(
      'ok', true, 'idempotent', true, 'receipt_id', p_receipt_id,
      'heartbeat', true, 'rewardable', false, 'pfo_awarded', 0,
      'last_seen_at', v_device.last_seen_at
    );
  end if;

  if v_device.last_seen_at is not null
     and v_device.last_seen_at > now() - interval '1 minute' then
    return jsonb_build_object(
      'ok', true, 'rate_limited', true,
      'last_seen_at', v_device.last_seen_at
    );
  end if;

  insert into public.hermes_runtime_receipts(
    id, device_id, owner_pi_uid, event_type, compute_units,
    evidence_digest, occurred_at, signature_base64,
    verification_level, reward_state
  )
  values (
    p_receipt_id, p_device_id, p_owner_pi_uid, 'heartbeat', 0,
    p_evidence_digest, p_occurred_at, p_signature_base64,
    'device_signature_only', 'not_rewardable'
  );

  update public.hermes_runtime_devices
  set last_seen_at = now(), updated_at = now()
  where id = p_device_id;

  return jsonb_build_object(
    'ok', true, 'idempotent', false, 'receipt_id', p_receipt_id,
    'heartbeat', true, 'rewardable', false, 'pfo_awarded', 0,
    'last_seen_at', now()
  );
end;
$function$;

revoke all on function public.create_hermes_device_pairing_code(text, text, timestamptz)
  from public, anon, authenticated;
revoke all on function public.consume_hermes_device_pairing_code(text, text, text)
  from public, anon, authenticated;
revoke all on function public.revoke_hermes_runtime_device(text, uuid)
  from public, anon, authenticated;
revoke all on function public.record_hermes_runtime_heartbeat(text, uuid, uuid, text, timestamptz, text)
  from public, anon, authenticated;

grant execute on function public.create_hermes_device_pairing_code(text, text, timestamptz)
  to service_role;
grant execute on function public.consume_hermes_device_pairing_code(text, text, text)
  to service_role;
grant execute on function public.revoke_hermes_runtime_device(text, uuid)
  to service_role;
grant execute on function public.record_hermes_runtime_heartbeat(text, uuid, uuid, text, timestamptz, text)
  to service_role;

commit;
