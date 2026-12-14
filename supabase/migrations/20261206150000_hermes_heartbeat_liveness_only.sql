-- Hermes 24/7 heartbeat path: liveness receipts must not consume work quotas or create reward-ledger rows.
-- Keep task receipt/unit quotas as anti-abuse limits; heartbeat only refreshes last_seen_at and stores a zero-unit non-reward receipt.
-- Rewards remain fail-closed until an external trusted attestor is integrated and owner approval is recorded.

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

  select * into v_existing from public.hermes_runtime_receipts where id = p_receipt_id;
  if found then
    if v_existing.device_id <> p_device_id or v_existing.owner_pi_uid <> p_owner_pi_uid
       or v_existing.event_type <> p_event_type or v_existing.compute_units <> p_compute_units
       or v_existing.evidence_digest <> p_evidence_digest then
      raise exception 'HERMES_RECEIPT_ID_REUSED';
    end if;
    return jsonb_build_object('ok', true, 'idempotent', true, 'receipt_id', p_receipt_id,
      'reward_state', v_existing.reward_state, 'heartbeat', p_event_type = 'heartbeat');
  end if;

  select * into v_policy from public.hermes_reward_policy where id = true;
  if not found then raise exception 'HERMES_REWARD_POLICY_UNAVAILABLE'; end if;

  -- Heartbeats are service liveness signals, not billable compute.
  if p_event_type = 'heartbeat' then
    update public.hermes_runtime_devices
    set last_seen_at = now(), updated_at = now()
    where id = p_device_id;

    insert into public.hermes_runtime_receipts(
      id,device_id,owner_pi_uid,event_type,compute_units,evidence_digest,
      occurred_at,signature_base64,verification_level,reward_state
    ) values (
      p_receipt_id,p_device_id,p_owner_pi_uid,'heartbeat',0,p_evidence_digest,
      p_occurred_at,p_signature_base64,'device_signature_only','not_rewardable'
    );

    return jsonb_build_object('ok', true, 'idempotent', false, 'receipt_id', p_receipt_id,
      'heartbeat', true, 'rewardable', false, 'pfo_awarded', 0,
      'last_seen_at', now());
  end if;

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
    'ok', true, 'idempotent', false, 'receipt_id', p_receipt_id,
    'verification_level', 'device_signature_only', 'reward_state', 'pending_policy',
    'program_enabled', v_policy.program_enabled, 'pfo_awarded', 0,
    'subscription_months', 3, 'heartbeat', false
  );
end
$function$;
