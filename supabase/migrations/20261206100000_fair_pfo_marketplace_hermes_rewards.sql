-- Fair PFO marketplace pricing and attested Hermes rewards.
-- PFOs are internal points. PFO accounting credits below are not an on-chain mint or withdrawal.

alter table public.user_wallets
  add column if not exists pfo_accrued_earnings numeric(30,8) not null default 0;
alter table public.pi_economy_ledger
  add column if not exists pfo_accrued_delta numeric(30,8) not null default 0;
alter table public.treasury_buckets
  add column if not exists operations_compute_gas_pfo numeric(38,8) not null default 0,
  add column if not exists permanently_locked_liquidity_pfo numeric(38,8) not null default 0,
  add column if not exists community_rewards_pfo numeric(38,8) not null default 0,
  add column if not exists research_development_pfo numeric(38,8) not null default 0,
  add column if not exists total_pfo_accrued numeric(30,8) not null default 0;

do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'user_wallets_pfo_accrued_nonnegative') then
    alter table public.user_wallets add constraint user_wallets_pfo_accrued_nonnegative check (pfo_accrued_earnings >= 0);
  end if;
  if not exists (select 1 from pg_constraint where conname = 'pi_economy_ledger_pfo_accrued_delta_finite') then
    alter table public.pi_economy_ledger add constraint pi_economy_ledger_pfo_accrued_delta_finite
      check (pfo_accrued_delta > '-100000000000000000000000000000'::numeric and pfo_accrued_delta < '100000000000000000000000000000'::numeric);
  end if;
  if not exists (select 1 from pg_constraint where conname = 'treasury_pfo_buckets_nonnegative') then
    alter table public.treasury_buckets add constraint treasury_pfo_buckets_nonnegative check (
      operations_compute_gas_pfo >= 0 and permanently_locked_liquidity_pfo >= 0
      and community_rewards_pfo >= 0 and research_development_pfo >= 0 and total_pfo_accrued >= 0
    );
  end if;
end
$$;

create table if not exists public.marketplace_pricing_policy (
  id boolean primary key default true check (id),
  base_pfos_per_effort_unit bigint not null default 100 check (base_pfos_per_effort_unit between 1 and 1000000000),
  demand_premium_bps_per_unique_renter integer not null default 25 check (demand_premium_bps_per_unique_renter between 0 and 500),
  max_demand_premium_bps integer not null default 1000 check (max_demand_premium_bps between 0 and 2000),
  seller_markup_cap_bps integer not null default 1500 check (seller_markup_cap_bps between 0 and 1500),
  updated_at timestamptz not null default now()
);
insert into public.marketplace_pricing_policy(id) values (true) on conflict (id) do nothing;

alter table public.agent_marketplace_pfo_pricing
  add column if not exists pricing_mode text not null default 'algorithmic',
  add column if not exists seller_price_pfos bigint,
  add column if not exists algorithmic_reference_pfos bigint not null default 100,
  add column if not exists workload_units integer not null default 1,
  add column if not exists unique_renters_30d integer not null default 0,
  add column if not exists seller_markup_bps integer not null default 0,
  add column if not exists last_priced_at timestamptz;

do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'agent_marketplace_pricing_mode_valid') then
    alter table public.agent_marketplace_pfo_pricing add constraint agent_marketplace_pricing_mode_valid
      check (pricing_mode in ('algorithmic','seller'));
  end if;
  if not exists (select 1 from pg_constraint where conname = 'agent_marketplace_seller_price_positive') then
    alter table public.agent_marketplace_pfo_pricing add constraint agent_marketplace_seller_price_positive
      check (seller_price_pfos is null or seller_price_pfos between 1 and 9007199254740991);
  end if;
  if not exists (select 1 from pg_constraint where conname = 'agent_marketplace_reference_positive') then
    alter table public.agent_marketplace_pfo_pricing add constraint agent_marketplace_reference_positive
      check (algorithmic_reference_pfos between 1 and 9007199254740991);
  end if;
  if not exists (select 1 from pg_constraint where conname = 'agent_marketplace_effort_valid') then
    alter table public.agent_marketplace_pfo_pricing add constraint agent_marketplace_effort_valid
      check (workload_units between 1 and 100 and unique_renters_30d between 0 and 1000000 and seller_markup_bps between 0 and 1500);
  end if;
end
$$;

create table if not exists public.agent_marketplace_price_history (
  listing_id uuid not null references public.agent_marketplace_listings(id) on delete cascade,
  listing_version integer not null check (listing_version >= 1),
  priced_at timestamptz not null default now(),
  pricing_mode text not null check (pricing_mode in ('algorithmic','seller')),
  reference_price_pfos bigint not null check (reference_price_pfos > 0),
  charged_price_pfos bigint not null check (charged_price_pfos > 0),
  workload_units integer not null check (workload_units between 1 and 100),
  unique_renters_30d integer not null check (unique_renters_30d >= 0),
  seller_markup_bps integer not null check (seller_markup_bps between 0 and 1500),
  primary key (listing_id, listing_version, priced_at)
);

alter table public.marketplace_pricing_policy enable row level security;
alter table public.agent_marketplace_price_history enable row level security;
revoke all on public.marketplace_pricing_policy, public.agent_marketplace_price_history from public, anon, authenticated;
grant select, insert, update, delete on public.marketplace_pricing_policy, public.agent_marketplace_price_history to service_role;

create or replace function public.refresh_agent_marketplace_reference_price(
  p_listing_id uuid
) returns jsonb
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_listing public.agent_marketplace_listings%rowtype;
  v_pricing public.agent_marketplace_pfo_pricing%rowtype;
  v_policy public.marketplace_pricing_policy%rowtype;
  v_effort integer;
  v_demand integer;
  v_demand_bps integer;
  v_reference numeric(30,0);
  v_final numeric(30,0);
  v_markup integer;
  v_cap numeric(30,0);
begin
  select * into v_listing
  from public.agent_marketplace_listings
  where id = p_listing_id and listing_status = 'published'
  for update;
  if not found then raise exception 'LISTING_NOT_AVAILABLE'; end if;

  select * into v_pricing
  from public.agent_marketplace_pfo_pricing
  where listing_id = p_listing_id and enabled = true
  for update;
  if not found then raise exception 'PFO_PRICING_NOT_AVAILABLE'; end if;

  select * into v_policy from public.marketplace_pricing_policy where id = true;
  if not found then raise exception 'MARKETPLACE_PRICING_POLICY_UNAVAILABLE'; end if;

  select coalesce(
    least(100, greatest(1, round(avg((r.result ->> 'marketplace_effort_units')::numeric))::integer)),
    case when v_listing.capability_level = 'demo' then 2 else 1 end
  )
  into v_effort
  from public.agent_runs r
  where r.agent_id = v_listing.agent_id
    and r.owner_pi_uid = v_listing.owner_pi_uid
    and r.created_at >= now() - interval '30 days'
    and r.result ? 'marketplace_effort_units'
    and (r.result ->> 'marketplace_effort_units') ~ '^[0-9]{1,3}$'
    and (r.result ->> 'marketplace_effort_units')::integer between 1 and 100
    and r.run_status not in ('unavailable','failed','error');

  select count(distinct e.renter_pi_uid)::integer
  into v_demand
  from public.agent_marketplace_rental_entitlements e
  where e.listing_id = p_listing_id
    and e.renter_pi_uid <> v_listing.owner_pi_uid
    and e.created_at >= now() - interval '30 days';

  v_demand_bps := least(
    v_policy.max_demand_premium_bps,
    v_demand * v_policy.demand_premium_bps_per_unique_renter
  );
  v_reference := greatest(1, ceil(
    v_policy.base_pfos_per_effort_unit::numeric
    * v_effort
    * (10000 + v_demand_bps) / 10000
  ));

  if v_reference > 9007199254740991 then raise exception 'ALGORITHMIC_PRICE_OVERFLOW'; end if;

  if v_pricing.pricing_mode = 'algorithmic' then
    v_final := v_reference;
    v_markup := 0;
  else
    if v_pricing.seller_price_pfos is null then raise exception 'SELLER_PRICE_REQUIRED'; end if;
    v_cap := ceil(v_reference * (10000 + v_policy.seller_markup_cap_bps) / 10000);
    -- Keep the seller's requested amount, but cap the effective price whenever
    -- the reference moves. A stale manual price must never disable the listing.
    v_final := least(v_pricing.seller_price_pfos::numeric, v_cap);
    v_markup := greatest(0, least(1500, floor((v_final - v_reference) * 10000 / v_reference)::integer));
  end if;

  update public.agent_marketplace_pfo_pricing
  set price_pfos = v_final::bigint,
      algorithmic_reference_pfos = v_reference::bigint,
      workload_units = v_effort,
      unique_renters_30d = v_demand,
      seller_markup_bps = v_markup,
      last_priced_at = now(),
      updated_at = now()
  where listing_id = p_listing_id;

  if v_pricing.last_priced_at is null
     or v_pricing.price_pfos is distinct from v_final::bigint
     or v_pricing.algorithmic_reference_pfos is distinct from v_reference::bigint
     or v_pricing.workload_units is distinct from v_effort
     or v_pricing.unique_renters_30d is distinct from v_demand
     or v_pricing.seller_markup_bps is distinct from v_markup then
    insert into public.agent_marketplace_price_history(
      listing_id, listing_version, pricing_mode, reference_price_pfos, charged_price_pfos,
      workload_units, unique_renters_30d, seller_markup_bps
    ) values (
      p_listing_id, v_listing.current_version, v_pricing.pricing_mode,
      v_reference::bigint, v_final::bigint, v_effort, v_demand, v_markup
    );
  end if;

  return jsonb_build_object(
    'ok', true, 'listing_id', p_listing_id, 'pricing_mode', v_pricing.pricing_mode,
    'reference_price_pfos', v_reference::text, 'price_pfos', v_final::text,
    'workload_units', v_effort, 'unique_renters_30d', v_demand,
    'seller_markup_bps', v_markup, 'seller_markup_cap_bps', v_policy.seller_markup_cap_bps
  );
end
$function$;

create or replace function public.set_agent_marketplace_pricing(
  p_owner_pi_uid text,
  p_listing_id uuid,
  p_pricing_mode text,
  p_seller_price_pfos bigint,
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
     or p_listing_id is null
     or p_pricing_mode is null or p_pricing_mode not in ('algorithmic','seller')
     or (p_pricing_mode = 'seller' and (p_seller_price_pfos is null or p_seller_price_pfos not between 1 and 9007199254740991))
     or (p_pricing_mode = 'algorithmic' and p_seller_price_pfos is not null)
     or p_creator_share_bps is null or p_creator_share_bps not between 0 and 10000 then
    raise exception 'INVALID_MARKETPLACE_PRICING';
  end if;

  select l.owner_pi_uid into v_owner
  from public.agent_marketplace_listings l
  where l.id = p_listing_id and l.listing_status = 'published'
  for update;
  if v_owner is null or v_owner is distinct from p_owner_pi_uid then
    raise exception 'LISTING_NOT_OWNED_OR_NOT_PUBLISHED';
  end if;

  insert into public.agent_marketplace_pfo_pricing(
    listing_id, price_pfos, creator_share_bps, enabled, pricing_mode, seller_price_pfos
  ) values (
    p_listing_id, coalesce(p_seller_price_pfos, 100), p_creator_share_bps, true,
    p_pricing_mode, p_seller_price_pfos
  )
  on conflict (listing_id) do update set
    creator_share_bps = excluded.creator_share_bps,
    enabled = true,
    pricing_mode = excluded.pricing_mode,
    seller_price_pfos = excluded.seller_price_pfos,
    updated_at = now();

  return public.refresh_agent_marketplace_reference_price(p_listing_id);
end
$function$;

create or replace function public.publish_agent_marketplace_listing_with_pricing(
  p_owner_pi_uid text,
  p_agent_id uuid,
  p_public_title text,
  p_public_summary text,
  p_category text,
  p_capability_manifest jsonb,
  p_billing_period text,
  p_license_code text,
  p_creator_label text,
  p_pricing_mode text,
  p_seller_price_pfos bigint,
  p_creator_share_bps integer default 7000
) returns uuid
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_listing_id uuid;
begin
  v_listing_id := public.publish_agent_marketplace_listing(
    p_owner_pi_uid, p_agent_id, p_public_title, p_public_summary, p_category,
    p_capability_manifest, 0, p_billing_period, p_license_code, p_creator_label
  );
  perform public.set_agent_marketplace_pricing(
    p_owner_pi_uid, v_listing_id, p_pricing_mode, p_seller_price_pfos, p_creator_share_bps
  );
  return v_listing_id;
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
  v_creator_earnings_pfo numeric(30,8);
  v_platform_fee_pfo numeric(30,8);
  v_bucket_each_pfo numeric(38,8);
  v_current_balance bigint;
  v_agent_id uuid;
  v_listing_version integer;
  v_billing_period text;
  v_license_code text;
  v_entitlement_id uuid;
  v_expires_at timestamptz;
  v_runs_remaining integer;
  v_price_snapshot jsonb;
begin
  if p_renter_pi_uid is null or length(btrim(p_renter_pi_uid)) not between 3 and 160
     or p_listing_id is null or p_idempotency_key is null then
    raise exception 'INVALID_RENTAL_INPUT';
  end if;

  insert into public.user_wallets(pi_uid) values (p_renter_pi_uid)
  on conflict (pi_uid) do nothing;

  insert into public.pi_economy_ledger(pi_uid, action_type, listing_id, idempotency_key, metadata)
  values (p_renter_pi_uid, 'marketplace_rental', p_listing_id, p_idempotency_key, '{}'::jsonb)
  on conflict (pi_uid, idempotency_key) do nothing
  returning id into v_ledger_id;

  if v_ledger_id is null then
    select * into v_existing from public.pi_economy_ledger
    where pi_uid = p_renter_pi_uid and idempotency_key = p_idempotency_key;
    if not found or v_existing.action_type is distinct from 'marketplace_rental'
       or v_existing.listing_id is distinct from p_listing_id then
      raise exception 'IDEMPOTENCY_KEY_REUSED';
    end if;
    return jsonb_build_object(
      'ok', true, 'idempotent', true, 'listing_id', p_listing_id,
      'charged_pfos', (-v_existing.pfos_delta)::text,
      'creator_pfo_earnings', v_existing.metadata ->> 'creator_pfo_earnings',
      'platform_fee_pfo', v_existing.metadata ->> 'platform_fee_pfo',
      'entitlement_id', v_existing.metadata ->> 'entitlement_id',
      'billing_period', v_existing.metadata ->> 'billing_period',
      'expires_at', v_existing.metadata ->> 'expires_at',
      'pfo_points_burned', (-v_existing.pfos_delta)::text,
      'pfo_conversion_ratio', '10000:1'
    );
  end if;

  v_price_snapshot := public.refresh_agent_marketplace_reference_price(p_listing_id);

  select l.owner_pi_uid, p.price_pfos, p.creator_share_bps, l.agent_id,
         l.current_version, l.billing_period, l.license_code
  into v_creator_pi_uid, v_price_pfos, v_creator_share_bps, v_agent_id,
       v_listing_version, v_billing_period, v_license_code
  from public.agent_marketplace_listings l
  join public.agent_marketplace_pfo_pricing p on p.listing_id = l.id
  where l.id = p_listing_id and l.listing_status = 'published' and p.enabled = true
  for update of l, p;

  if v_creator_pi_uid is null or v_price_pfos is null then raise exception 'LISTING_NOT_AVAILABLE_FOR_PFO_RENTAL'; end if;
  if v_creator_pi_uid = p_renter_pi_uid then raise exception 'CREATOR_CANNOT_RENT_OWN_LISTING'; end if;

  if not exists (
    select 1 from public.creator_asset_ownership own
    join public.creator_asset_permissions permission
      on permission.asset_id = own.id and permission.owner_pi_uid = own.owner_pi_uid
    where own.agent_id = v_agent_id and own.owner_pi_uid = v_creator_pi_uid
      and own.status = 'declared' and permission.scope = 'third_party_rental'
      and permission.status = 'granted'
  ) then raise exception 'CREATOR_HAS_NOT_ENABLED_THIRD_PARTY_RENTAL'; end if;

  v_creator_earnings_pfo := round(v_price_pfos::numeric * v_creator_share_bps / 100000000, 8);
  v_platform_fee_pfo := round(v_price_pfos::numeric * (10000 - v_creator_share_bps) / 100000000, 8);
  v_bucket_each_pfo := round(v_platform_fee_pfo / 4, 8);

  if v_billing_period = 'per_run' then
    v_runs_remaining := 1; v_expires_at := null;
  elsif v_billing_period = 'weekly' then
    v_runs_remaining := null; v_expires_at := now() + interval '7 days';
  else
    v_runs_remaining := null; v_expires_at := now() + interval '30 days';
  end if;

  update public.user_wallets
  set pfos_balance = pfos_balance - v_price_pfos, updated_at = now()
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

  insert into public.user_wallets(pi_uid, pfo_accrued_earnings)
  values (v_creator_pi_uid, v_creator_earnings_pfo)
  on conflict (pi_uid) do update set
    pfo_accrued_earnings = public.user_wallets.pfo_accrued_earnings + excluded.pfo_accrued_earnings,
    updated_at = now();

  insert into public.pi_economy_ledger(
    pi_uid, counterparty_pi_uid, action_type, listing_id, idempotency_key,
    pfo_accrued_delta, metadata
  ) values (
    v_creator_pi_uid, p_renter_pi_uid, 'marketplace_rental_earning',
    p_listing_id, gen_random_uuid(), v_creator_earnings_pfo,
    jsonb_build_object('renter_idempotency_key', p_idempotency_key, 'price_pfos', v_price_pfos)
  );

  update public.treasury_buckets
  set operations_compute_gas_pfo = operations_compute_gas_pfo + v_bucket_each_pfo,
      permanently_locked_liquidity_pfo = permanently_locked_liquidity_pfo + v_bucket_each_pfo,
      community_rewards_pfo = community_rewards_pfo + v_bucket_each_pfo,
      research_development_pfo = research_development_pfo + v_bucket_each_pfo,
      total_pfos_burned = total_pfos_burned + v_price_pfos,
      total_pfo_accrued = total_pfo_accrued + v_platform_fee_pfo,
      updated_at = now()
  where id = true;

  update public.pi_economy_ledger
  set counterparty_pi_uid = v_creator_pi_uid,
      pfos_delta = -v_price_pfos,
      pfo_accrued_delta = 0,
      treasury_delta = jsonb_build_object(
        'operations_compute_gas_pfo', v_bucket_each_pfo::text,
        'permanently_locked_liquidity_pfo', v_bucket_each_pfo::text,
        'community_rewards_pfo', v_bucket_each_pfo::text,
        'research_development_pfo', v_bucket_each_pfo::text
      ),
      metadata = jsonb_build_object(
        'price_pfos', v_price_pfos::text,
        'creator_share_bps', v_creator_share_bps,
        'creator_pfo_earnings', v_creator_earnings_pfo::text,
        'platform_fee_pfo', v_platform_fee_pfo::text,
        'pfo_conversion_ratio', '10000:1',
        'pfo_points_burned', v_price_pfos::text,
        'entitlement_id', v_entitlement_id,
        'billing_period', v_billing_period,
        'expires_at', v_expires_at
      )
  where id = v_ledger_id;

  return jsonb_build_object(
    'ok', true, 'idempotent', false, 'listing_id', p_listing_id,
    'charged_pfos', v_price_pfos::text,
    'creator_pfo_earnings', v_creator_earnings_pfo::text,
    'platform_fee_pfo', v_platform_fee_pfo::text,
    'entitlement_id', v_entitlement_id,
    'billing_period', v_billing_period,
    'expires_at', v_expires_at,
    'runs_remaining', v_runs_remaining,
    'pfo_points_burned', v_price_pfos::text,
    'pfo_conversion_ratio', '10000:1',
    'treasury_bucket_each_pfo', v_bucket_each_pfo::text,
    'pfos_balance', v_current_balance::text,
    'pricing', v_price_snapshot
  );
end
$function$;

create or replace function public.get_pi_economy_wallet_summary(p_pi_uid text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_wallet public.user_wallets%rowtype;
begin
  if p_pi_uid is null or length(btrim(p_pi_uid)) not between 3 and 160 then raise exception 'INVALID_PI_UID'; end if;
  select * into v_wallet from public.user_wallets where pi_uid = p_pi_uid;
  if not found then
    return jsonb_build_object(
      'pi_uid', p_pi_uid, 'pfos_balance', '0', 'pfo_accrued_earnings', '0',
      'fpo_redeemable_earnings', '0', 'approved_prizes_rewards', '0',
      'fpo_locked', '0', 'claimable_mainnet_fpo', '0',
      'fpo_minting_enabled', false, 'withdrawal_enabled', false
    );
  end if;
  return jsonb_build_object(
    'pi_uid', p_pi_uid,
    'pfos_balance', v_wallet.pfos_balance::text,
    'pfo_accrued_earnings', v_wallet.pfo_accrued_earnings::text,
    'fpo_redeemable_earnings', v_wallet.fpo_redeemable_earnings::text,
    'approved_prizes_rewards', v_wallet.approved_prizes_rewards::text,
    'fpo_locked', v_wallet.fpo_locked::text,
    'claimable_mainnet_fpo', (v_wallet.fpo_redeemable_earnings + v_wallet.approved_prizes_rewards)::text,
    'fpo_minting_enabled', false, 'withdrawal_enabled', false,
    'pfo_onchain_minting_enabled', false
  );
end
$function$;

-- Configure a conservative proposal only; the programme remains disabled and unapproved.
update public.hermes_reward_policy
set pfo_per_compute_unit = coalesce(pfo_per_compute_unit, 1),
    minimum_tasks_for_three_months = coalesce(minimum_tasks_for_three_months, 100),
    updated_at = now()
where id = true and program_enabled = false and approved_by is null;

create table if not exists public.hermes_runtime_attestations (
  id uuid primary key default gen_random_uuid(),
  receipt_id uuid not null unique references public.hermes_runtime_receipts(id) on delete restrict,
  provider_id text not null check (length(btrim(provider_id)) between 3 and 120),
  attestation_reference text not null unique check (length(btrim(attestation_reference)) between 8 and 240),
  verified_compute_units integer not null check (verified_compute_units between 1 and 100),
  task_verified boolean not null default false,
  attestation_digest text not null check (attestation_digest ~ '^[0-9a-f]{64}$'),
  verification_status text not null check (verification_status in ('verified','rejected')),
  verified_at timestamptz not null,
  created_at timestamptz not null default now()
);
create index if not exists hermes_runtime_attestations_verified_idx
  on public.hermes_runtime_attestations(verified_at desc) where verification_status = 'verified';
alter table public.hermes_runtime_attestations enable row level security;
revoke all on public.hermes_runtime_attestations from public, anon, authenticated;
grant select, insert, update, delete on public.hermes_runtime_attestations to service_role;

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
  if v_receipt.event_type = 'heartbeat' or v_attestation.verified_compute_units < 1 then
    raise exception 'NO_REWARDABLE_COMPUTE';
  end if;

  v_award := v_attestation.verified_compute_units::bigint * v_policy.pfo_per_compute_unit;
  if v_award > 9007199254740991 then raise exception 'HERMES_REWARD_OVERFLOW'; end if;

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
    select count(*)::integer into v_verified_tasks
    from public.hermes_reward_ledger l
    join public.hermes_runtime_receipts r on r.id = l.receipt_id
    join public.hermes_runtime_attestations a on a.receipt_id = r.id
    where l.owner_pi_uid = v_receipt.owner_pi_uid
      and l.award_state = 'awarded'
      and r.event_type = 'task_completed'
      and a.verification_status = 'verified'
      and a.task_verified = true;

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

revoke all on function public.refresh_agent_marketplace_reference_price(uuid) from public, anon, authenticated;
revoke all on function public.set_agent_marketplace_pricing(text,uuid,text,bigint,integer) from public, anon, authenticated;
revoke all on function public.publish_agent_marketplace_listing_with_pricing(text,uuid,text,text,text,jsonb,text,text,text,text,bigint,integer) from public, anon, authenticated;
revoke all on function public.settle_hermes_attested_receipt(uuid) from public, anon, authenticated;
revoke all on function public.get_pi_economy_wallet_summary(text) from public, anon, authenticated;

grant execute on function public.refresh_agent_marketplace_reference_price(uuid) to service_role;
grant execute on function public.set_agent_marketplace_pricing(text,uuid,text,bigint,integer) to service_role;
grant execute on function public.publish_agent_marketplace_listing_with_pricing(text,uuid,text,text,text,jsonb,text,text,text,text,bigint,integer) to service_role;
grant execute on function public.settle_hermes_attested_receipt(uuid) to service_role;
grant execute on function public.get_pi_economy_wallet_summary(text) to service_role;
