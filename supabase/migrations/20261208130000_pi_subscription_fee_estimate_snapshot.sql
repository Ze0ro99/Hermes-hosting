-- Store the server-observed Pi Mainnet Horizon fee quote beside an approved
-- subscription payment intent. This is an audit estimate only: it does not
-- change the Pi.createPayment amount, debit a fee, or settle a transaction.

alter table public.pi_subscription_payment_intents
  add column if not exists network_fee_base_stroops bigint,
  add column if not exists network_fee_p50_stroops bigint,
  add column if not exists network_fee_p95_stroops bigint,
  add column if not exists network_fee_estimated_stroops bigint,
  add column if not exists network_fee_estimate_basis text,
  add column if not exists network_fee_last_ledger text,
  add column if not exists network_fee_quoted_at timestamptz;

do $fee_constraints$
begin
  if not exists (
    select 1 from pg_catalog.pg_constraint
     where conname = 'pi_subscription_fee_base_nonnegative'
       and conrelid = 'public.pi_subscription_payment_intents'::regclass
  ) then
    alter table public.pi_subscription_payment_intents
      add constraint pi_subscription_fee_base_nonnegative
      check (network_fee_base_stroops is null or network_fee_base_stroops >= 0);
  end if;

  if not exists (
    select 1 from pg_catalog.pg_constraint
     where conname = 'pi_subscription_fee_p50_nonnegative'
       and conrelid = 'public.pi_subscription_payment_intents'::regclass
  ) then
    alter table public.pi_subscription_payment_intents
      add constraint pi_subscription_fee_p50_nonnegative
      check (network_fee_p50_stroops is null or network_fee_p50_stroops >= 0);
  end if;

  if not exists (
    select 1 from pg_catalog.pg_constraint
     where conname = 'pi_subscription_fee_p95_nonnegative'
       and conrelid = 'public.pi_subscription_payment_intents'::regclass
  ) then
    alter table public.pi_subscription_payment_intents
      add constraint pi_subscription_fee_p95_nonnegative
      check (network_fee_p95_stroops is null or network_fee_p95_stroops >= 0);
  end if;

  if not exists (
    select 1 from pg_catalog.pg_constraint
     where conname = 'pi_subscription_fee_estimate_nonnegative'
       and conrelid = 'public.pi_subscription_payment_intents'::regclass
  ) then
    alter table public.pi_subscription_payment_intents
      add constraint pi_subscription_fee_estimate_nonnegative
      check (network_fee_estimated_stroops is null or network_fee_estimated_stroops >= 0);
  end if;

  if not exists (
    select 1 from pg_catalog.pg_constraint
     where conname = 'pi_subscription_fee_estimate_basis_check'
       and conrelid = 'public.pi_subscription_payment_intents'::regclass
  ) then
    alter table public.pi_subscription_payment_intents
      add constraint pi_subscription_fee_estimate_basis_check
      check (
        network_fee_estimate_basis is null
        or network_fee_estimate_basis in ('p95', 'p50', 'base_fee')
      );
  end if;

  if not exists (
    select 1 from pg_catalog.pg_constraint
     where conname = 'pi_subscription_fee_estimate_snapshot_complete'
       and conrelid = 'public.pi_subscription_payment_intents'::regclass
  ) then
    alter table public.pi_subscription_payment_intents
      add constraint pi_subscription_fee_estimate_snapshot_complete
      check (
        (
          network_fee_quoted_at is null
          and network_fee_base_stroops is null
          and network_fee_estimated_stroops is null
          and network_fee_estimate_basis is null
        )
        or
        (
          network_fee_quoted_at is not null
          and network_fee_base_stroops is not null
          and network_fee_estimated_stroops is not null
          and network_fee_estimate_basis is not null
          and (
            network_fee_last_ledger is null
            or length(network_fee_last_ledger) between 1 and 40
          )
        )
      );
  end if;
end
$fee_constraints$;

create or replace function public.record_pi_subscription_network_fee_estimate(
  p_pi_uid text,
  p_payment_id text,
  p_base_fee_stroops bigint,
  p_p50_fee_stroops bigint,
  p_p95_fee_stroops bigint,
  p_estimated_fee_stroops bigint,
  p_estimate_basis text,
  p_last_ledger text
) returns jsonb
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_status text;
  v_quoted_at timestamptz;
  v_base bigint;
  v_p50 bigint;
  v_p95 bigint;
  v_estimated bigint;
  v_basis text;
  v_last_ledger text;
  v_expected_basis text;
  v_expected_estimate bigint;
begin
  if p_pi_uid is null or length(btrim(p_pi_uid)) not between 3 and 160
     or p_payment_id is null or length(btrim(p_payment_id)) not between 8 and 160
     or p_base_fee_stroops is null or p_base_fee_stroops < 0
     or p_p50_fee_stroops < 0
     or p_p95_fee_stroops < 0
     or p_estimated_fee_stroops is null or p_estimated_fee_stroops < 0
     or p_estimate_basis is null
     or p_estimate_basis not in ('p95', 'p50', 'base_fee')
     or (p_last_ledger is not null and length(btrim(p_last_ledger)) not between 1 and 40) then
    raise exception 'INVALID_PI_NETWORK_FEE_ESTIMATE';
  end if;

  v_expected_basis := case
    when p_p95_fee_stroops is not null then 'p95'
    when p_p50_fee_stroops is not null then 'p50'
    else 'base_fee'
  end;
  v_expected_estimate := GREATEST(
    p_base_fee_stroops,
    COALESCE(p_p95_fee_stroops, p_p50_fee_stroops, p_base_fee_stroops)
  );

  if p_estimate_basis is distinct from v_expected_basis
     or p_estimated_fee_stroops is distinct from v_expected_estimate then
    raise exception 'PI_NETWORK_FEE_ESTIMATE_MISMATCH';
  end if;

  select
    i.status,
    i.network_fee_quoted_at,
    i.network_fee_base_stroops,
    i.network_fee_p50_stroops,
    i.network_fee_p95_stroops,
    i.network_fee_estimated_stroops,
    i.network_fee_estimate_basis,
    i.network_fee_last_ledger
  into
    v_status,
    v_quoted_at,
    v_base,
    v_p50,
    v_p95,
    v_estimated,
    v_basis,
    v_last_ledger
  from public.pi_subscription_payment_intents as i
  where i.payment_id = p_payment_id
    and i.owner_pi_uid = p_pi_uid
  for update;

  if not found then
    raise exception 'PI_SUBSCRIPTION_PAYMENT_INTENT_NOT_FOUND';
  end if;
  if v_status <> 'approved' then
    raise exception 'PI_SUBSCRIPTION_PAYMENT_INTENT_NOT_APPROVED';
  end if;

  -- The first quote is immutable for auditability; retries are idempotent.
  if v_quoted_at is not null then
    return pg_catalog.jsonb_build_object(
      'ok', true,
      'status', 'already_recorded',
      'idempotent', true,
      'payment_id', p_payment_id,
      'base_fee_stroops', v_base::text,
      'p50_fee_stroops', v_p50::text,
      'p95_fee_stroops', v_p95::text,
      'estimated_fee_stroops', v_estimated::text,
      'estimate_basis', v_basis,
      'last_ledger', v_last_ledger,
      'quoted_at', v_quoted_at
    );
  end if;

  update public.pi_subscription_payment_intents
  set
    network_fee_base_stroops = p_base_fee_stroops,
    network_fee_p50_stroops = p_p50_fee_stroops,
    network_fee_p95_stroops = p_p95_fee_stroops,
    network_fee_estimated_stroops = p_estimated_fee_stroops,
    network_fee_estimate_basis = p_estimate_basis,
    network_fee_last_ledger = nullif(btrim(coalesce(p_last_ledger, '')), ''),
    network_fee_quoted_at = pg_catalog.now(),
    updated_at = pg_catalog.now()
  where payment_id = p_payment_id
    and owner_pi_uid = p_pi_uid
    and status = 'approved'
    and network_fee_quoted_at is null
  returning network_fee_quoted_at into v_quoted_at;

  if v_quoted_at is null then
    raise exception 'PI_NETWORK_FEE_ESTIMATE_NOT_RECORDED';
  end if;

  return pg_catalog.jsonb_build_object(
    'ok', true,
    'status', 'recorded',
    'idempotent', false,
    'payment_id', p_payment_id,
    'base_fee_stroops', p_base_fee_stroops::text,
    'p50_fee_stroops', p_p50_fee_stroops::text,
    'p95_fee_stroops', p_p95_fee_stroops::text,
    'estimated_fee_stroops', p_estimated_fee_stroops::text,
    'estimate_basis', p_estimate_basis,
    'last_ledger', p_last_ledger,
    'quoted_at', v_quoted_at
  );
end
$function$;

revoke all on function public.record_pi_subscription_network_fee_estimate(text, text, bigint, bigint, bigint, bigint, text, text)
  from public, anon, authenticated;
grant execute on function public.record_pi_subscription_network_fee_estimate(text, text, bigint, bigint, bigint, bigint, text, text)
  to service_role;

comment on function public.record_pi_subscription_network_fee_estimate(text, text, bigint, bigint, bigint, bigint, text, text) is
  'Records the first read-only Pi Mainnet Horizon fee estimate for an already-approved U2A subscription intent. It never debits a fee or changes Pi payment amount.';
