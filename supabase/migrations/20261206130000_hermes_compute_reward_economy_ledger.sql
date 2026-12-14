-- This migration does not enable Hermes or alter its approved reward policy.
-- The program remains disabled until an external attestor and owner approval exist.

-- Permit bounded partial-work receipts. Heartbeats remain zero-unit.
alter table public.hermes_runtime_receipts
  drop constraint if exists hermes_runtime_receipts_event_type_check,
  drop constraint if exists hermes_runtime_receipts_check;

alter table public.hermes_runtime_receipts
  add constraint hermes_runtime_receipts_event_type_check
    check (event_type in ('heartbeat','task_progress','task_completed')),
  add constraint hermes_runtime_receipts_check
    check (
      (event_type = 'heartbeat' and compute_units = 0)
      or (event_type in ('task_progress','task_completed') and compute_units between 1 and 100)
    );

alter table public.hermes_runtime_attestations
  add column if not exists task_reference text,
  add column if not exists work_segment_reference text;

do $constraints$
begin
  if not exists (select 1 from pg_constraint where conname = 'hermes_task_reference_format') then
    alter table public.hermes_runtime_attestations
      add constraint hermes_task_reference_format
      check (task_reference is null or task_reference ~ '^[A-Za-z0-9._:-]{8,240}$');
  end if;
  if not exists (select 1 from pg_constraint where conname = 'hermes_work_segment_reference_format') then
    alter table public.hermes_runtime_attestations
      add constraint hermes_work_segment_reference_format
      check (work_segment_reference is null or work_segment_reference ~ '^[A-Za-z0-9._:-]{8,240}$');
  end if;
end
$constraints$;

create unique index if not exists hermes_work_segment_reference_unique
  on public.hermes_runtime_attestations(provider_id, work_segment_reference)
  where work_segment_reference is not null;
create unique index if not exists hermes_completed_task_reference_unique
  on public.hermes_runtime_attestations(provider_id, task_reference)
  where task_verified = true and verification_status = 'verified' and task_reference is not null;

create or replace function public.record_hermes_runtime_receipt(
  p_owner_pi_uid text,
  p_device_id uuid,
  p_receipt_id uuid,
  p_event_type text,
  p_compute_units integer,
  p_evidence_digest text,
  p_occurred_at timestamptz,
  p_signature_base64 text
) returns jsonb
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_device public.hermes_runtime_devices%rowtype;
  v_existing public.hermes_runtime_receipts%rowtype;
  v_policy public.hermes_reward_policy%rowtype;
  v_count integer;
  v_units integer;
begin
  if p_owner_pi_uid is null or length(btrim(p_owner_pi_uid)) not between 3 and 160
     or p_device_id is null or p_receipt_id is null
     or p_event_type not in ('heartbeat','task_progress','task_completed')
     or p_compute_units is null or p_compute_units not between 0 and 100
     or p_evidence_digest !~ '^[0-9a-f]{64}$'
     or p_occurred_at is null or abs(extract(epoch from (now() - p_occurred_at))) > 300
     or p_signature_base64 is null or length(p_signature_base64) not between 40 and 256 then
    raise exception 'INVALID_HERMES_RECEIPT';
  end if;

  if (p_event_type = 'heartbeat' and p_compute_units <> 0)
     or (p_event_type in ('task_progress','task_completed') and p_compute_units = 0) then
    raise exception 'INVALID_HERMES_COMPUTE_UNITS';
  end if;

  select * into v_device
  from public.hermes_runtime_devices
  where id = p_device_id and owner_pi_uid = p_owner_pi_uid and status = 'active'
  for update;
  if not found then raise exception 'HERMES_DEVICE_NOT_REGISTERED'; end if;

  select * into v_existing
  from public.hermes_runtime_receipts
  where id = p_receipt_id;
  if found then
    if v_existing.device_id <> p_device_id or v_existing.owner_pi_uid <> p_owner_pi_uid
       or v_existing.event_type <> p_event_type or v_existing.compute_units <> p_compute_units
       or v_existing.evidence_digest <> p_evidence_digest then
      raise exception 'HERMES_RECEIPT_ID_REUSED';
    end if;
    return jsonb_build_object('ok', true, 'idempotent', true, 'receipt_id', p_receipt_id, 'reward_state', v_existing.reward_state);
  end if;

  select * into v_policy from public.hermes_reward_policy where id = true;
  if not found then raise exception 'HERMES_REWARD_POLICY_UNAVAILABLE'; end if;

  if v_device.daily_window <> current_date then
    v_count := 0;
    v_units := 0;
  else
    v_count := v_device.daily_receipts_count;
    v_units := v_device.daily_compute_units;
  end if;

  if v_count >= v_policy.max_receipts_per_device_daily
     or v_units + p_compute_units > v_policy.max_compute_units_per_device_daily then
    raise exception 'HERMES_DAILY_QUOTA_EXCEEDED';
  end if;

  update public.hermes_runtime_devices
  set daily_window = current_date,
      daily_receipts_count = v_count + 1,
      daily_compute_units = v_units + p_compute_units,
      last_seen_at = now(),
      updated_at = now()
  where id = p_device_id;

  insert into public.hermes_runtime_receipts(
    id,device_id,owner_pi_uid,event_type,compute_units,evidence_digest,
    occurred_at,signature_base64,verification_level,reward_state
  ) values (
    p_receipt_id,p_device_id,p_owner_pi_uid,p_event_type,p_compute_units,p_evidence_digest,
    p_occurred_at,p_signature_base64,'device_signature_only','pending_policy'
  );

  insert into public.hermes_reward_ledger(receipt_id,owner_pi_uid,pfo_awarded,award_state,policy_version)
  values (p_receipt_id,p_owner_pi_uid,0,'pending_policy','unapproved');

  return jsonb_build_object(
    'ok', true,
    'idempotent', false,
    'receipt_id', p_receipt_id,
    'verification_level', 'device_signature_only',
    'reward_state', 'pending_policy',
    'program_enabled', v_policy.program_enabled,
    'pfo_awarded', 0,
    'subscription_months', 3
  );
end
$function$;

create or replace function public.settle_hermes_attested_receipt(p_receipt_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_receipt public.hermes_runtime_receipts%rowtype;
  v_attestation public.hermes_runtime_attestations%rowtype;
  v_policy public.hermes_reward_policy%rowtype;
  v_ledger public.hermes_reward_ledger%rowtype;
  v_award bigint;
  v_economy_ledger_id bigint;
  v_verified_tasks integer;
  v_entitlement_id uuid;
  v_expires_at timestamptz;
begin
  if p_receipt_id is null then raise exception 'INVALID_HERMES_RECEIPT_ID'; end if;
  select * into v_receipt from public.hermes_runtime_receipts where id = p_receipt_id for update;
  if not found then raise exception 'HERMES_RECEIPT_NOT_FOUND'; end if;

  select * into v_ledger from public.hermes_reward_ledger where receipt_id = p_receipt_id for update;
  if not found then raise exception 'HERMES_REWARD_LEDGER_NOT_FOUND'; end if;
  if v_ledger.award_state = 'awarded' then
    return jsonb_build_object('ok', true, 'idempotent', true, 'pfo_awarded', v_ledger.pfo_awarded::text);
  end if;

  select * into v_policy from public.hermes_reward_policy where id = true;
  if not found or not v_policy.program_enabled then
    return jsonb_build_object('ok', false, 'blocked', 'PROGRAM_DISABLED', 'pfo_awarded', '0');
  end if;
  if v_policy.pfo_per_compute_unit is null or v_policy.minimum_tasks_for_three_months is null then
    raise exception 'HERMES_REWARD_POLICY_INCOMPLETE';
  end if;

  select * into v_attestation from public.hermes_runtime_attestations
  where receipt_id = p_receipt_id and verification_status = 'verified' for update;
  if not found then
    update public.hermes_runtime_receipts set reward_state = 'pending_external_attestation' where id = p_receipt_id;
    update public.hermes_reward_ledger set award_state = 'pending_external_attestation' where receipt_id = p_receipt_id;
    return jsonb_build_object('ok', false, 'blocked', 'EXTERNAL_ATTESTATION_REQUIRED', 'pfo_awarded', '0');
  end if;

  if v_attestation.verified_compute_units > v_receipt.compute_units then
    raise exception 'ATTESTED_UNITS_EXCEED_DECLARED_UNITS';
  end if;
  if v_receipt.event_type in ('task_progress','task_completed')
     and (v_attestation.task_reference is null or v_attestation.work_segment_reference is null) then
    raise exception 'HERMES_WORK_SEGMENT_REFERENCE_REQUIRED';
  end if;
  if v_receipt.event_type = 'task_progress' and v_attestation.task_verified then
    raise exception 'PARTIAL_TASK_CANNOT_COUNT_AS_COMPLETED';
  end if;
  if v_receipt.event_type = 'heartbeat' or v_attestation.verified_compute_units < 1 then
    raise exception 'NO_REWARDABLE_COMPUTE';
  end if;

  v_award := v_attestation.verified_compute_units::bigint * v_policy.pfo_per_compute_unit;
  if v_award > 9007199254740991 then raise exception 'HERMES_REWARD_OVERFLOW'; end if;

  -- Persist the auditable economy movement before crediting the wallet.
  -- A conflict means this receipt UUID has already been used by another action.
  insert into public.pi_economy_ledger(
    pi_uid, action_type, idempotency_key, pfos_delta, metadata
  ) values (
    v_receipt.owner_pi_uid,
    'hermes_compute_reward',
    p_receipt_id,
    v_award,
    jsonb_build_object(
      'receipt_id', p_receipt_id,
      'device_id', v_receipt.device_id,
      'attestation_provider', v_attestation.provider_id,
      'attestation_reference', v_attestation.attestation_reference,
      'attestation_digest', v_attestation.attestation_digest,
      'verified_compute_units', v_attestation.verified_compute_units,
      'pfo_per_compute_unit', v_policy.pfo_per_compute_unit,
      'pfo_awarded', v_award,
      'policy_version', 'pfo-per-compute-unit-v1'
    )
  )
  on conflict (pi_uid, idempotency_key) do nothing
  returning id into v_economy_ledger_id;

  if v_economy_ledger_id is null then
    raise exception 'HERMES_ECONOMY_LEDGER_KEY_CONFLICT';
  end if;

  insert into public.user_wallets(pi_uid) values (v_receipt.owner_pi_uid)
  on conflict (pi_uid) do nothing;
  update public.user_wallets
  set pfos_balance = pfos_balance + v_award, updated_at = now()
  where pi_uid = v_receipt.owner_pi_uid;

  update public.hermes_reward_ledger
  set pfo_awarded = v_award, award_state = 'awarded',
      policy_version = 'pfo-per-compute-unit-v1', awarded_at = now()
  where receipt_id = p_receipt_id;
  update public.hermes_runtime_receipts set reward_state = 'approved' where id = p_receipt_id;

  if v_receipt.event_type = 'task_completed' and v_attestation.task_verified then
    select count(distinct a.task_reference)::integer into v_verified_tasks
    from public.hermes_reward_ledger l
    join public.hermes_runtime_receipts r on r.id = l.receipt_id
    join public.hermes_runtime_attestations a on a.receipt_id = r.id
    where l.owner_pi_uid = v_receipt.owner_pi_uid
      and l.award_state = 'awarded'
      and r.event_type = 'task_completed'
      and a.verification_status = 'verified'
      and a.task_verified = true
      and a.task_reference is not null;

    update public.hermes_subscription_entitlements
    set status = 'expired'
    where owner_pi_uid = v_receipt.owner_pi_uid and status = 'active' and expires_at <= now();

    if v_verified_tasks >= v_policy.minimum_tasks_for_three_months
       and not exists (
         select 1 from public.hermes_subscription_entitlements e
         where e.owner_pi_uid = v_receipt.owner_pi_uid and e.status = 'active' and e.expires_at > now()
       ) then
      v_entitlement_id := gen_random_uuid();
      v_expires_at := now() + make_interval(months => v_policy.subscription_months);
      insert into public.hermes_subscription_entitlements(
        id, owner_pi_uid, source, starts_at, expires_at, status
      ) values (
        v_entitlement_id, v_receipt.owner_pi_uid, 'hermes_verified_runtime', now(), v_expires_at, 'active'
      );
    end if;
  end if;

  return jsonb_build_object(
    'ok', true, 'idempotent', false, 'pfo_awarded', v_award::text,
    'verified_compute_units', v_attestation.verified_compute_units,
    'task_verified', v_attestation.task_verified,
    'subscription_entitlement_id', v_entitlement_id,
    'subscription_expires_at', v_expires_at
  );
end
$function$;
