-- Pi UID-native micro-economy ledger.
-- PFO is internal utility credit; creator earnings/rewards are FPO-denominated claims.
-- No Pi payments, FPO minting, withdrawals, transfers, or wallet signing are enabled.
-- Monetary units:
--   1 Pi = 10,000,000 Stroops
--   1 Pi = 10,000 FPO
--   1 FPO = 10,000 PFO
--   1 Pi = 100,000,000 PFO
--   FPO_BURN_BPS = 0

create table if not exists public.user_wallets (
  pi_uid text primary key check (length(btrim(pi_uid)) between 3 and 160),
  pfos_balance bigint not null default 0 check (pfos_balance >= 0),
  fpo_redeemable_earnings numeric(30,8) not null default 0 check (fpo_redeemable_earnings >= 0),
  approved_prizes_rewards numeric(30,8) not null default 0 check (approved_prizes_rewards >= 0),
  fpo_locked numeric(30,8) not null default 0 check (fpo_locked >= 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.treasury_buckets (
  id boolean primary key default true check (id),
  operations_compute_gas_fpo numeric(38,10) not null default 0 check (operations_compute_gas_fpo >= 0),
  permanently_locked_liquidity_fpo numeric(38,10) not null default 0 check (permanently_locked_liquidity_fpo >= 0),
  community_rewards_fpo numeric(38,10) not null default 0 check (community_rewards_fpo >= 0),
  research_development_fpo numeric(38,10) not null default 0 check (research_development_fpo >= 0),
  total_pfos_burned bigint not null default 0 check (total_pfos_burned >= 0),
  total_fpo_burned numeric(30,8) not null default 0 check (total_fpo_burned = 0),
  fpo_burn_bps integer not null default 0 check (fpo_burn_bps = 0),
  updated_at timestamptz not null default now()
);
insert into public.treasury_buckets(id) values (true) on conflict (id) do nothing;

create table if not exists public.pi_economy_ledger (
  id bigint generated always as identity primary key,
  pi_uid text not null references public.user_wallets(pi_uid),
  counterparty_pi_uid text references public.user_wallets(pi_uid),
  action_type text not null check (length(action_type) between 1 and 80),
  listing_id uuid,
  idempotency_key uuid not null,
  pfos_delta bigint not null default 0,
  fpo_redeemable_delta numeric(30,8) not null default 0,
  approved_rewards_delta numeric(30,8) not null default 0,
  treasury_delta jsonb not null default '{}'::jsonb,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  constraint pi_economy_ledger_pi_uid_idempotency_unique unique (pi_uid, idempotency_key)
);

create index if not exists pi_economy_ledger_pi_uid_created_idx
  on public.pi_economy_ledger(pi_uid, created_at desc);
create index if not exists pi_economy_ledger_counterparty_created_idx
  on public.pi_economy_ledger(counterparty_pi_uid, created_at desc)
  where counterparty_pi_uid is not null;
create index if not exists pi_economy_ledger_listing_created_idx
  on public.pi_economy_ledger(listing_id, created_at desc)
  where listing_id is not null;

create table if not exists public.agent_marketplace_pfo_pricing (
  listing_id uuid primary key references public.agent_marketplace_listings(id) on delete cascade,
  price_pfos bigint not null check (price_pfos > 0 and price_pfos <= 9007199254740991),
  creator_share_bps integer not null default 7000 check (creator_share_bps between 0 and 10000),
  enabled boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create table if not exists public.agent_marketplace_pfo_pricing_history (
  listing_id uuid not null references public.agent_marketplace_listings(id) on delete cascade,
  listing_version integer not null check (listing_version >= 1),
  price_pfos bigint not null check (price_pfos > 0 and price_pfos <= 9007199254740991),
  creator_share_bps integer not null check (creator_share_bps between 0 and 10000),
  recorded_at timestamptz not null default now(),
  primary key (listing_id, listing_version)
);
create index if not exists agent_marketplace_pfo_price_history_recorded_idx
  on public.agent_marketplace_pfo_pricing_history(recorded_at desc);


create table if not exists public.agent_marketplace_rental_entitlements (
  id uuid primary key default gen_random_uuid(),
  listing_id uuid not null references public.agent_marketplace_listings(id) on delete restrict,
  agent_id uuid not null references public.user_agents(id) on delete restrict,
  creator_pi_uid text not null references public.user_wallets(pi_uid),
  renter_pi_uid text not null references public.user_wallets(pi_uid),
  listing_version integer not null check (listing_version >= 1),
  billing_period text not null check (billing_period in ('per_run','weekly','monthly')),
  license_code text not null check (license_code in ('rental_access_only','personal_use_rental','commercial_use_rental')),
  status text not null default 'active' check (status in ('active','consumed','revoked','expired')),
  runs_remaining integer,
  price_pfos bigint not null check (price_pfos > 0 and price_pfos <= 9007199254740991),
  idempotency_key uuid not null,
  starts_at timestamptz not null default now(),
  expires_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (renter_pi_uid, idempotency_key),
  check (
    (billing_period = 'per_run' and runs_remaining between 0 and 1 and expires_at is null)
    or (billing_period in ('weekly','monthly') and runs_remaining is null and expires_at is not null)
  )
);
create index if not exists agent_marketplace_rental_entitlements_renter_active_idx
  on public.agent_marketplace_rental_entitlements(renter_pi_uid, status, expires_at);
create index if not exists agent_marketplace_rental_entitlements_listing_idx
  on public.agent_marketplace_rental_entitlements(listing_id, created_at desc);

create table if not exists public.pi_economy_reward_approvals (
  approval_reference text primary key check (length(btrim(approval_reference)) between 8 and 160),
  pi_uid text not null references public.user_wallets(pi_uid),
  amount_fpo numeric(30,8) not null check (amount_fpo > 0),
  reward_kind text not null check (reward_kind in ('contest_prize','community_reward','approved_bounty','manual_correction')),
  approved_by text not null check (length(btrim(approved_by)) between 3 and 160),
  idempotency_key uuid not null,
  created_at timestamptz not null default now(),
  unique (pi_uid, idempotency_key)
);


create table if not exists public.pi_economy_pfo_grants (
  award_reference text primary key check (length(btrim(award_reference)) between 8 and 160),
  pi_uid text not null references public.user_wallets(pi_uid),
  amount_pfos bigint not null check (amount_pfos > 0 and amount_pfos <= 9007199254740991),
  reward_kind text not null check (reward_kind in ('contest_prize','community_reward','approved_bounty','onboarding','completed_task','manual_correction')),
  approved_by text not null check (length(btrim(approved_by)) between 3 and 160),
  idempotency_key uuid not null,
  created_at timestamptz not null default now(),
  unique (pi_uid, idempotency_key)
);

alter table public.user_wallets enable row level security;
alter table public.treasury_buckets enable row level security;
alter table public.pi_economy_ledger enable row level security;
alter table public.agent_marketplace_pfo_pricing enable row level security;
alter table public.agent_marketplace_pfo_pricing_history enable row level security;
alter table public.agent_marketplace_rental_entitlements enable row level security;
alter table public.pi_economy_reward_approvals enable row level security;
alter table public.pi_economy_pfo_grants enable row level security;

-- The app authenticates with the Pi Platform API and uses Pi UID, not Supabase auth.uid().
-- No client-side wallet/treasury/ledger reads or writes: the Edge Function verifies Pi
-- identity first, then reads only the matching Pi UID using its server-only service role.
revoke all on public.user_wallets from public, anon, authenticated;
revoke all on public.treasury_buckets from public, anon, authenticated;
revoke all on public.pi_economy_ledger from public, anon, authenticated;
revoke all on public.agent_marketplace_pfo_pricing from public, anon, authenticated;
revoke all on public.agent_marketplace_pfo_pricing_history from public, anon, authenticated;
revoke all on public.agent_marketplace_rental_entitlements from public, anon, authenticated;
revoke all on public.pi_economy_reward_approvals from public, anon, authenticated;
revoke all on public.pi_economy_pfo_grants from public, anon, authenticated;

create or replace function public.set_agent_marketplace_pfo_price(
  p_owner_pi_uid text,
  p_listing_id uuid,
  p_price_pfos bigint,
  p_creator_share_bps integer default 7000
) returns jsonb
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_owner text;
begin
  if p_owner_pi_uid is null or length(btrim(p_owner_pi_uid)) not between 3 and 160
     or p_listing_id is null or p_price_pfos is null or p_price_pfos <= 0 or p_price_pfos > 9007199254740991
     or p_creator_share_bps is null or p_creator_share_bps not between 0 and 10000 then
    raise exception 'INVALID_PFO_PRICING';
  end if;

  select l.owner_pi_uid into v_owner
  from public.agent_marketplace_listings as l
  where l.id = p_listing_id and l.listing_status = 'published'
  for update;

  if v_owner is null or v_owner is distinct from p_owner_pi_uid then
    raise exception 'LISTING_NOT_OWNED_OR_NOT_PUBLISHED';
  end if;

  insert into public.agent_marketplace_pfo_pricing(listing_id, price_pfos, creator_share_bps, enabled)
  values (p_listing_id, p_price_pfos, p_creator_share_bps, true)
  on conflict (listing_id) do update set
    price_pfos = excluded.price_pfos,
    creator_share_bps = excluded.creator_share_bps,
    enabled = true,
    updated_at = now();

  insert into public.agent_marketplace_pfo_pricing_history(
    listing_id, listing_version, price_pfos, creator_share_bps
  )
  select l.id, l.current_version, p_price_pfos, p_creator_share_bps
  from public.agent_marketplace_listings as l
  where l.id = p_listing_id
  on conflict (listing_id, listing_version) do update set
    price_pfos = excluded.price_pfos,
    creator_share_bps = excluded.creator_share_bps,
    recorded_at = now();

  return jsonb_build_object(
    'ok', true,
    'listing_id', p_listing_id,
    'price_pfos', p_price_pfos,
    'creator_share_bps', p_creator_share_bps,
    'fpo_burn_bps', 0
  );
end
$function$;

create or replace function public.process_utility_action(
  p_pi_uid text,
  p_action_type text,
  p_cost_pfos bigint,
  p_idempotency_key uuid
) returns jsonb
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_ledger_id bigint;
  v_existing public.pi_economy_ledger%rowtype;
  v_bucket numeric(38,10);
begin
  if p_pi_uid is null or length(btrim(p_pi_uid)) not between 3 and 160
     or p_idempotency_key is null or p_cost_pfos is null or p_cost_pfos <= 0 or p_cost_pfos > 9007199254740991
     or p_action_type not in ('agent_create','contract_draft','analysis_run','subscription_preview','agent_compute','storage_compute') then
    raise exception 'INVALID_UTILITY_ACTION';
  end if;

  insert into public.user_wallets(pi_uid) values (p_pi_uid)
  on conflict (pi_uid) do nothing;

  insert into public.pi_economy_ledger(pi_uid, action_type, idempotency_key, metadata)
  values (p_pi_uid, p_action_type, p_idempotency_key, jsonb_build_object('cost_pfos', p_cost_pfos::text))
  on conflict (pi_uid, idempotency_key) do nothing
  returning id into v_ledger_id;

  if v_ledger_id is null then
    select * into v_existing
    from public.pi_economy_ledger
    where pi_uid = p_pi_uid and idempotency_key = p_idempotency_key;
    if not found or v_existing.action_type is distinct from p_action_type
       or v_existing.metadata ->> 'cost_pfos' is distinct from p_cost_pfos::text then
      raise exception 'IDEMPOTENCY_KEY_REUSED';
    end if;
    return jsonb_build_object(
      'ok', true, 'idempotent', true,
      'charged_pfos', (-v_existing.pfos_delta)::text,
      'pfos_balance_delta', v_existing.pfos_delta::text,
      'fpo_burned', 0,
      'treasury', v_existing.treasury_delta
    );
  end if;

  update public.user_wallets
  set pfos_balance = pfos_balance - p_cost_pfos,
      updated_at = now()
  where pi_uid = p_pi_uid and pfos_balance >= p_cost_pfos;
  if not found then raise exception 'INSUFFICIENT_PFOS'; end if;

  -- PFOs are internal integer credits. Convert their value to FPO-equivalent
  -- at 10,000 PFO per FPO; divide every utility fee into exact 25% buckets.
  v_bucket := p_cost_pfos::numeric * 250000;
  update public.treasury_buckets
  set operations_compute_gas_fpo = operations_compute_gas_fpo + v_bucket,
      permanently_locked_liquidity_fpo = permanently_locked_liquidity_fpo + v_bucket,
      community_rewards_fpo = community_rewards_fpo + v_bucket,
      research_development_fpo = research_development_fpo + v_bucket,
      total_pfos_burned = total_pfos_burned + p_cost_pfos,
      updated_at = now()
  where id = true;

  update public.pi_economy_ledger
  set pfos_delta = -p_cost_pfos,
      treasury_delta = jsonb_build_object(
        'operations_compute_gas_fpo', v_bucket::text,
        'permanently_locked_liquidity_fpo', v_bucket::text,
        'community_rewards_fpo', v_bucket::text,
        'research_development_fpo', v_bucket::text
      )
  where id = v_ledger_id;

  return jsonb_build_object(
    'ok', true, 'idempotent', false,
    'charged_pfos', p_cost_pfos::text,
    'pfos_balance_delta', (-p_cost_pfos)::text,
    'fpo_burned', 0,
    'treasury_bucket_each_fpo', v_bucket::text
  );
end
$function$;

create or replace function public.process_marketplace_rental(
  p_renter_pi_uid text,
  p_listing_id uuid,
  p_idempotency_key uuid
) returns jsonb
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_ledger_id bigint;
  v_existing public.pi_economy_ledger%rowtype;
  v_creator_pi_uid text;
  v_price_pfos bigint;
  v_creator_share_bps integer;
  v_creator_earnings_fpo numeric(30,8);
  v_platform_fee_fpo numeric(30,8);
  v_bucket_each_fpo numeric(38,10);
  v_current_balance bigint;
  v_agent_id uuid;
  v_listing_version integer;
  v_billing_period text;
  v_license_code text;
  v_entitlement_id uuid;
  v_expires_at timestamptz;
  v_runs_remaining integer;
begin
  if p_renter_pi_uid is null or length(btrim(p_renter_pi_uid)) not between 3 and 160
     or p_listing_id is null or p_idempotency_key is null then
    raise exception 'INVALID_RENTAL_INPUT';
  end if;

  insert into public.user_wallets(pi_uid) values (p_renter_pi_uid)
  on conflict (pi_uid) do nothing;

  -- Reserve a unique request key first. Any later failure rolls this row back
  -- with the transaction, so retries cannot charge twice.
  insert into public.pi_economy_ledger(pi_uid, action_type, listing_id, idempotency_key, metadata)
  values (p_renter_pi_uid, 'marketplace_rental', p_listing_id, p_idempotency_key, '{}'::jsonb)
  on conflict (pi_uid, idempotency_key) do nothing
  returning id into v_ledger_id;

  if v_ledger_id is null then
    select * into v_existing
    from public.pi_economy_ledger
    where pi_uid = p_renter_pi_uid and idempotency_key = p_idempotency_key;
    if not found or v_existing.action_type is distinct from 'marketplace_rental'
       or v_existing.listing_id is distinct from p_listing_id then
      raise exception 'IDEMPOTENCY_KEY_REUSED';
    end if;
    return jsonb_build_object(
      'ok', true, 'idempotent', true,
      'listing_id', p_listing_id,
      'charged_pfos', (-v_existing.pfos_delta)::text,
      'creator_fpo_earnings', v_existing.fpo_redeemable_delta::text,
      'platform_fee_fpo', v_existing.metadata ->> 'platform_fee_fpo',
      'entitlement_id', v_existing.metadata ->> 'entitlement_id',
      'billing_period', v_existing.metadata ->> 'billing_period',
      'expires_at', v_existing.metadata ->> 'expires_at',
      'fpo_burned', '0',
      'treasury', v_existing.treasury_delta
    );
  end if;

  select l.owner_pi_uid, p.price_pfos, p.creator_share_bps, l.agent_id,
         l.current_version, l.billing_period, l.license_code
  into v_creator_pi_uid, v_price_pfos, v_creator_share_bps, v_agent_id,
       v_listing_version, v_billing_period, v_license_code
  from public.agent_marketplace_listings as l
  join public.agent_marketplace_pfo_pricing as p on p.listing_id = l.id
  where l.id = p_listing_id
    and l.listing_status = 'published'
    and p.enabled = true
  for update of l, p;

  if v_creator_pi_uid is null or v_price_pfos is null then
    raise exception 'LISTING_NOT_AVAILABLE_FOR_PFO_RENTAL';
  end if;
  if v_creator_pi_uid = p_renter_pi_uid then raise exception 'CREATOR_CANNOT_RENT_OWN_LISTING'; end if;

  if not exists (
    select 1
    from public.creator_asset_ownership as own
    join public.creator_asset_permissions as permission
      on permission.asset_id = own.id
     and permission.owner_pi_uid = own.owner_pi_uid
    where own.agent_id = v_agent_id
      and own.owner_pi_uid = v_creator_pi_uid
      and own.status = 'declared'
      and permission.scope = 'third_party_rental'
      and permission.status = 'granted'
  ) then
    raise exception 'CREATOR_HAS_NOT_ENABLED_THIRD_PARTY_RENTAL';
  end if;

  v_creator_earnings_fpo := round(v_price_pfos::numeric * v_creator_share_bps / 100000000, 8);
  v_platform_fee_fpo := round(v_price_pfos::numeric * (10000 - v_creator_share_bps) / 100000000, 8);
  v_bucket_each_fpo := round(v_platform_fee_fpo / 4, 10);

  if v_billing_period = 'per_run' then
    v_runs_remaining := 1;
    v_expires_at := null;
  elsif v_billing_period = 'weekly' then
    v_runs_remaining := null;
    v_expires_at := now() + interval '7 days';
  else
    v_runs_remaining := null;
    v_expires_at := now() + interval '30 days';
  end if;

  update public.user_wallets
  set pfos_balance = pfos_balance - v_price_pfos,
      updated_at = now()
  where pi_uid = p_renter_pi_uid and pfos_balance >= v_price_pfos
  returning pfos_balance into v_current_balance;
  if not found then raise exception 'INSUFFICIENT_PFOS'; end if;

  v_entitlement_id := gen_random_uuid();
  insert into public.agent_marketplace_rental_entitlements(
    id, listing_id, agent_id, creator_pi_uid, renter_pi_uid, listing_version,
    billing_period, license_code, status, runs_remaining, price_pfos,
    idempotency_key, starts_at, expires_at
  ) values (
    v_entitlement_id, p_listing_id, v_agent_id, v_creator_pi_uid, p_renter_pi_uid,
    v_listing_version, v_billing_period, v_license_code, 'active',
    v_runs_remaining, v_price_pfos, p_idempotency_key, now(), v_expires_at
  );

  insert into public.user_wallets(pi_uid, fpo_redeemable_earnings)
  values (v_creator_pi_uid, v_creator_earnings_fpo)
  on conflict (pi_uid) do update set
    fpo_redeemable_earnings = public.user_wallets.fpo_redeemable_earnings + excluded.fpo_redeemable_earnings,
    updated_at = now();

  -- Keep a creator-side ledger row as well as the renter debit receipt.
  insert into public.pi_economy_ledger(
    pi_uid, counterparty_pi_uid, action_type, listing_id, idempotency_key,
    fpo_redeemable_delta, metadata
  ) values (
    v_creator_pi_uid, p_renter_pi_uid, 'marketplace_rental_earning',
    p_listing_id, gen_random_uuid(), v_creator_earnings_fpo,
    jsonb_build_object('renter_idempotency_key', p_idempotency_key, 'price_pfos', v_price_pfos)
  );

  update public.treasury_buckets
  set operations_compute_gas_fpo = operations_compute_gas_fpo + v_bucket_each_fpo,
      permanently_locked_liquidity_fpo = permanently_locked_liquidity_fpo + v_bucket_each_fpo,
      community_rewards_fpo = community_rewards_fpo + v_bucket_each_fpo,
      research_development_fpo = research_development_fpo + v_bucket_each_fpo,
      total_pfos_burned = total_pfos_burned + v_price_pfos,
      updated_at = now()
  where id = true;

  update public.pi_economy_ledger
  set counterparty_pi_uid = v_creator_pi_uid,
      pfos_delta = -v_price_pfos,
      fpo_redeemable_delta = v_creator_earnings_fpo,
      treasury_delta = jsonb_build_object(
        'operations_compute_gas_fpo', v_bucket_each_fpo::text,
        'permanently_locked_liquidity_fpo', v_bucket_each_fpo::text,
        'community_rewards_fpo', v_bucket_each_fpo::text,
        'research_development_fpo', v_bucket_each_fpo::text
      ),
      metadata = jsonb_build_object(
        'price_pfos', v_price_pfos::text,
        'creator_share_bps', v_creator_share_bps,
        'creator_fpo_earnings', v_creator_earnings_fpo::text,
        'platform_fee_fpo', v_platform_fee_fpo::text,
        'fpo_burn_bps', 0,
        'entitlement_id', v_entitlement_id,
        'billing_period', v_billing_period,
        'expires_at', v_expires_at
      )
  where id = v_ledger_id;

  return jsonb_build_object(
    'ok', true, 'idempotent', false,
    'listing_id', p_listing_id,
    'charged_pfos', v_price_pfos::text,
    'creator_fpo_earnings', v_creator_earnings_fpo::text,
    'platform_fee_fpo', v_platform_fee_fpo::text,
    'entitlement_id', v_entitlement_id,
    'billing_period', v_billing_period,
    'expires_at', v_expires_at,
    'runs_remaining', v_runs_remaining,
    'fpo_burned', '0',
    'pfos_burned', v_price_pfos::text,
    'treasury_bucket_each_fpo', v_bucket_each_fpo::text,
    'pfos_balance', v_current_balance::text
  );
end
$function$;

create or replace function public.claim_agent_marketplace_rental_run(
  p_renter_pi_uid text,
  p_entitlement_id uuid
) returns jsonb
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_entitlement public.agent_marketplace_rental_entitlements%rowtype;
begin
  if p_renter_pi_uid is null or length(btrim(p_renter_pi_uid)) not between 3 and 160
     or p_entitlement_id is null then
    raise exception 'INVALID_RENTAL_ENTITLEMENT';
  end if;

  update public.agent_marketplace_rental_entitlements
  set runs_remaining = case when runs_remaining is null then null else runs_remaining - 1 end,
      status = case when runs_remaining = 1 then 'consumed' else 'active' end,
      updated_at = now()
  where id = p_entitlement_id
    and renter_pi_uid = p_renter_pi_uid
    and status = 'active'
    and starts_at <= now()
    and (expires_at is null or expires_at > now())
    and (runs_remaining is null or runs_remaining > 0)
  returning * into v_entitlement;

  if not found then raise exception 'RENTAL_ENTITLEMENT_NOT_ACTIVE'; end if;

  return jsonb_build_object(
    'ok', true,
    'entitlement_id', v_entitlement.id,
    'listing_id', v_entitlement.listing_id,
    'agent_id', v_entitlement.agent_id,
    'billing_period', v_entitlement.billing_period,
    'runs_remaining', v_entitlement.runs_remaining,
    'expires_at', v_entitlement.expires_at
  );
end
$function$;

create or replace function public.approve_pi_fpo_reward(
  p_pi_uid text,
  p_amount_fpo numeric,
  p_reward_kind text,
  p_approval_reference text,
  p_approved_by text,
  p_idempotency_key uuid
) returns jsonb
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_ledger_id bigint;
  v_existing public.pi_economy_ledger%rowtype;
begin
  if p_pi_uid is null or length(btrim(p_pi_uid)) not between 3 and 160
     or p_amount_fpo is null or p_amount_fpo <= 0 or p_amount_fpo <> round(p_amount_fpo,8)
     or p_reward_kind not in ('contest_prize','community_reward','approved_bounty','manual_correction')
     or p_approval_reference is null or length(btrim(p_approval_reference)) not between 8 and 160
     or p_approved_by is null or length(btrim(p_approved_by)) not between 3 and 160
     or p_idempotency_key is null then
    raise exception 'INVALID_APPROVED_REWARD';
  end if;

  insert into public.user_wallets(pi_uid) values (p_pi_uid)
  on conflict (pi_uid) do nothing;

  insert into public.pi_economy_reward_approvals(
    approval_reference, pi_uid, amount_fpo, reward_kind, approved_by, idempotency_key
  ) values (
    p_approval_reference, p_pi_uid, p_amount_fpo, p_reward_kind, p_approved_by, p_idempotency_key
  )
  on conflict do nothing;

  if not found then
    select * into v_existing
    from public.pi_economy_ledger
    where pi_uid = p_pi_uid and idempotency_key = p_idempotency_key;
    if found and v_existing.action_type = 'approved_prize_reward'
       and v_existing.approved_rewards_delta = p_amount_fpo
       and v_existing.metadata ->> 'approval_reference' = p_approval_reference then
      return jsonb_build_object('ok', true, 'idempotent', true, 'approved_reward_fpo', p_amount_fpo);
    end if;
    raise exception 'REWARD_APPROVAL_REFERENCE_ALREADY_USED';
  end if;

  insert into public.pi_economy_ledger(
    pi_uid, action_type, idempotency_key, approved_rewards_delta, metadata
  ) values (
    p_pi_uid, 'approved_prize_reward', p_idempotency_key, p_amount_fpo,
    jsonb_build_object('approval_reference', p_approval_reference, 'reward_kind', p_reward_kind, 'approved_by', p_approved_by)
  );

  update public.user_wallets
  set approved_prizes_rewards = approved_prizes_rewards + p_amount_fpo,
      updated_at = now()
  where pi_uid = p_pi_uid;

  return jsonb_build_object('ok', true, 'idempotent', false, 'approved_reward_fpo', p_amount_fpo);
end
$function$;

create or replace function public.grant_approved_pfos_reward(
  p_pi_uid text,
  p_amount_pfos bigint,
  p_reward_kind text,
  p_award_reference text,
  p_approved_by text,
  p_idempotency_key uuid
) returns jsonb
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_inserted_reference text;
  v_existing public.pi_economy_pfo_grants%rowtype;
  v_new_balance bigint;
begin
  if p_pi_uid is null or length(btrim(p_pi_uid)) not between 3 and 160
     or p_amount_pfos is null or p_amount_pfos <= 0 or p_amount_pfos > 9007199254740991
     or p_reward_kind not in ('contest_prize','community_reward','approved_bounty','onboarding','completed_task','manual_correction')
     or p_award_reference is null or length(btrim(p_award_reference)) not between 8 and 160
     or p_approved_by is null or length(btrim(p_approved_by)) not between 3 and 160
     or p_idempotency_key is null then
    raise exception 'INVALID_APPROVED_PFO_GRANT';
  end if;

  insert into public.user_wallets(pi_uid) values (p_pi_uid)
  on conflict (pi_uid) do nothing;

  insert into public.pi_economy_pfo_grants(
    award_reference, pi_uid, amount_pfos, reward_kind, approved_by, idempotency_key
  ) values (
    p_award_reference, p_pi_uid, p_amount_pfos, p_reward_kind, p_approved_by, p_idempotency_key
  )
  on conflict do nothing
  returning award_reference into v_inserted_reference;

  if v_inserted_reference is null then
    select * into v_existing
    from public.pi_economy_pfo_grants
    where (pi_uid = p_pi_uid and idempotency_key = p_idempotency_key)
       or award_reference = p_award_reference
    limit 1;
    if not found or v_existing.pi_uid is distinct from p_pi_uid
       or v_existing.amount_pfos is distinct from p_amount_pfos
       or v_existing.reward_kind is distinct from p_reward_kind
       or v_existing.award_reference is distinct from p_award_reference then
      raise exception 'PFO_AWARD_REFERENCE_ALREADY_USED';
    end if;
    return jsonb_build_object(
      'ok', true,
      'idempotent', true,
      'pi_uid', p_pi_uid,
      'granted_pfos', v_existing.amount_pfos::text
    );
  end if;

  update public.user_wallets
  set pfos_balance = pfos_balance + p_amount_pfos,
      updated_at = now()
  where pi_uid = p_pi_uid
    and pfos_balance <= 9007199254740991 - p_amount_pfos
  returning pfos_balance into v_new_balance;
  if not found then raise exception 'PFO_BALANCE_LIMIT_EXCEEDED'; end if;

  insert into public.pi_economy_ledger(
    pi_uid, action_type, idempotency_key, pfos_delta, metadata
  ) values (
    p_pi_uid, 'approved_pfos_reward', p_idempotency_key, p_amount_pfos,
    jsonb_build_object(
      'award_reference', p_award_reference,
      'reward_kind', p_reward_kind,
      'approved_by', p_approved_by
    )
  );

  return jsonb_build_object(
    'ok', true,
    'idempotent', false,
    'pi_uid', p_pi_uid,
    'granted_pfos', p_amount_pfos::text,
    'pfos_balance', v_new_balance::text,
    'fpo_minting_enabled', false,
    'withdrawal_enabled', false
  );
end
$function$;

create or replace function public.get_pi_economy_wallet_summary(
  p_pi_uid text
) returns jsonb
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_wallet public.user_wallets%rowtype;
begin
  if p_pi_uid is null or length(btrim(p_pi_uid)) not between 3 and 160 then
    raise exception 'INVALID_PI_UID';
  end if;

  select * into v_wallet from public.user_wallets where pi_uid = p_pi_uid;
  if not found then
    return jsonb_build_object(
      'pi_uid', p_pi_uid, 'pfos_balance', '0',
      'fpo_redeemable_earnings', '0', 'approved_prizes_rewards', '0',
      'fpo_locked', '0', 'claimable_mainnet_fpo', '0',
      'fpo_burn_bps', 0, 'fpo_minting_enabled', false,
      'withdrawal_enabled', false
    );
  end if;

  return jsonb_build_object(
    'pi_uid', p_pi_uid,
    'pfos_balance', v_wallet.pfos_balance::text,
    'fpo_redeemable_earnings', v_wallet.fpo_redeemable_earnings::text,
    'approved_prizes_rewards', v_wallet.approved_prizes_rewards::text,
    'fpo_locked', v_wallet.fpo_locked::text,
    'claimable_mainnet_fpo', (v_wallet.fpo_redeemable_earnings + v_wallet.approved_prizes_rewards)::text,
    'fpo_burn_bps', 0,
    'fpo_minting_enabled', false,
    'withdrawal_enabled', false
  );
end
$function$;

revoke all on function public.set_agent_marketplace_pfo_price(text,uuid,bigint,integer) from public, anon, authenticated;
revoke all on function public.process_utility_action(text,text,bigint,uuid) from public, anon, authenticated;
revoke all on function public.process_marketplace_rental(text,uuid,uuid) from public, anon, authenticated;
revoke all on function public.claim_agent_marketplace_rental_run(text,uuid) from public, anon, authenticated;
grant execute on function public.claim_agent_marketplace_rental_run(text,uuid) to service_role;
revoke all on function public.approve_pi_fpo_reward(text,numeric,text,text,text,uuid) from public, anon, authenticated;
revoke all on function public.grant_approved_pfos_reward(text,bigint,text,text,text,uuid) from public, anon, authenticated;
revoke all on function public.get_pi_economy_wallet_summary(text) from public, anon, authenticated;
grant execute on function public.set_agent_marketplace_pfo_price(text,uuid,bigint,integer) to service_role;
grant execute on function public.process_utility_action(text,text,bigint,uuid) to service_role;
grant execute on function public.process_marketplace_rental(text,uuid,uuid) to service_role;
grant execute on function public.approve_pi_fpo_reward(text,numeric,text,text,text,uuid) to service_role;
grant execute on function public.grant_approved_pfos_reward(text,bigint,text,text,text,uuid) to service_role;
grant execute on function public.get_pi_economy_wallet_summary(text) to service_role;


-- Atomic publication wrapper: preserves the legacy zero-stroop compatibility
-- column but exposes and activates only the independent PFO price record.
create or replace function public.publish_agent_marketplace_pfo_listing(
  p_owner_pi_uid text,
  p_agent_id uuid,
  p_public_title text,
  p_public_summary text,
  p_category text,
  p_capability_manifest jsonb,
  p_billing_period text,
  p_license_code text,
  p_creator_label text,
  p_price_pfos bigint,
  p_creator_share_bps integer default 7000
) returns uuid
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_listing_id uuid;
begin
  if p_price_pfos is null or p_price_pfos <= 0 or p_price_pfos > 9007199254740991
     or p_creator_share_bps is null or p_creator_share_bps not between 0 and 10000 then
    raise exception 'INVALID_PFO_PRICING';
  end if;

  v_listing_id := public.publish_agent_marketplace_listing(
    p_owner_pi_uid, p_agent_id, p_public_title, p_public_summary, p_category,
    p_capability_manifest, 0, p_billing_period, p_license_code, p_creator_label
  );

  perform public.set_agent_marketplace_pfo_price(
    p_owner_pi_uid, v_listing_id, p_price_pfos, p_creator_share_bps
  );

  return v_listing_id;
end
$function$;



grant select, insert, update, delete on public.user_wallets, public.treasury_buckets,
  public.pi_economy_ledger, public.agent_marketplace_pfo_pricing,
  public.agent_marketplace_pfo_pricing_history, public.agent_marketplace_rental_entitlements, public.pi_economy_reward_approvals,
  public.pi_economy_pfo_grants to service_role;
grant usage, select on sequence public.pi_economy_ledger_id_seq to service_role;
revoke all on function public.publish_agent_marketplace_pfo_listing(
  text,uuid,text,text,text,jsonb,text,text,text,bigint,integer
) from public, anon, authenticated;
grant execute on function public.publish_agent_marketplace_pfo_listing(
  text,uuid,text,text,text,jsonb,text,text,text,bigint,integer
) to service_role;
