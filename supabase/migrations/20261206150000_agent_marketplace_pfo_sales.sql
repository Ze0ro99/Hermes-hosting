-- Permanent PFO sale and ownership-transfer workflow for eligible user-owned agents.
-- This transfers the internal saved-agent record, not legal copyright, private source code,
-- a Stellar account, or a deployed smart-contract asset. This is not an on-chain transfer
-- and does not move Pi. The buyer accepts through Pi-authenticated application access.
-- Smart-contract templates are deliberately excluded.

alter table public.creator_asset_permissions
  drop constraint if exists creator_asset_permissions_scope_check;
alter table public.creator_asset_permissions
  add constraint creator_asset_permissions_scope_check
  check (scope in (
    'platform_improvement','ai_training','third_party_rental',
    'commercial_derivative','permanent_transfer'
  ));

alter table public.creator_asset_audit
  drop constraint if exists creator_asset_audit_event_type_check,
  drop constraint if exists creator_asset_audit_scope_check;
alter table public.creator_asset_audit
  add constraint creator_asset_audit_event_type_check
  check (event_type in (
    'ownership_attested','permission_granted','permission_revoked',
    'ownership_withdrawn','ownership_transferred','ownership_disputed'
  )),
  add constraint creator_asset_audit_scope_check
  check (scope is null or scope in (
    'platform_improvement','ai_training','third_party_rental',
    'commercial_derivative','permanent_transfer'
  ));

alter table public.agent_marketplace_pfo_pricing
  add column if not exists sale_enabled boolean not null default false,
  add column if not exists sale_pricing_mode text not null default 'algorithmic',
  add column if not exists sale_seller_price_pfos bigint,
  add column if not exists sale_price_pfos bigint,
  add column if not exists sale_reference_price_pfos bigint not null default 100,
  add column if not exists sale_markup_bps integer not null default 0,
  add column if not exists sale_last_priced_at timestamptz;

do $sale_constraints$
begin
  if not exists (select 1 from pg_constraint where conname='agent_marketplace_sale_pricing_mode_check') then
    alter table public.agent_marketplace_pfo_pricing
      add constraint agent_marketplace_sale_pricing_mode_check
      check (sale_pricing_mode in ('algorithmic','seller'));
  end if;
  if not exists (select 1 from pg_constraint where conname='agent_marketplace_sale_seller_price_check') then
    alter table public.agent_marketplace_pfo_pricing
      add constraint agent_marketplace_sale_seller_price_check
      check (sale_seller_price_pfos is null or sale_seller_price_pfos between 1 and 9007199254740991);
  end if;
  if not exists (select 1 from pg_constraint where conname='agent_marketplace_sale_price_check') then
    alter table public.agent_marketplace_pfo_pricing
      add constraint agent_marketplace_sale_price_check
      check (
        (sale_enabled=false and sale_price_pfos is null)
        or (sale_enabled=true and sale_price_pfos between 1 and 9007199254740991)
      );
  end if;
  if not exists (select 1 from pg_constraint where conname='agent_marketplace_sale_reference_check') then
    alter table public.agent_marketplace_pfo_pricing
      add constraint agent_marketplace_sale_reference_check
      check (sale_reference_price_pfos between 1 and 9007199254740991);
  end if;
  if not exists (select 1 from pg_constraint where conname='agent_marketplace_sale_markup_check') then
    alter table public.agent_marketplace_pfo_pricing
      add constraint agent_marketplace_sale_markup_check
      check (sale_markup_bps between 0 and 1500);
  end if;
end
$sale_constraints$;

create table if not exists public.agent_marketplace_sale_price_history (
  listing_id uuid not null references public.agent_marketplace_listings(id) on delete cascade,
  listing_version integer not null check (listing_version >= 1),
  priced_at timestamptz not null default now(),
  pricing_mode text not null check (pricing_mode in ('algorithmic','seller')),
  reference_price_pfos bigint not null check (reference_price_pfos > 0),
  charged_price_pfos bigint not null check (charged_price_pfos > 0),
  workload_units integer not null check (workload_units between 1 and 100),
  unique_market_participants_30d integer not null check (unique_market_participants_30d >= 0),
  seller_markup_bps integer not null check (seller_markup_bps between 0 and 1500),
  primary key (listing_id, listing_version, priced_at)
);

create table if not exists public.agent_marketplace_sales (
  id uuid primary key default gen_random_uuid(),
  listing_id uuid not null references public.agent_marketplace_listings(id) on delete restrict,
  agent_id uuid not null references public.user_agents(id) on delete restrict,
  asset_id uuid not null references public.creator_asset_ownership(id) on delete restrict,
  seller_pi_uid text not null references public.user_wallets(pi_uid) on delete restrict,
  buyer_pi_uid text not null references public.user_wallets(pi_uid) on delete restrict,
  listing_version_before integer not null check (listing_version_before >= 1),
  listing_version_after integer not null check (listing_version_after > listing_version_before),
  price_pfos bigint not null check (price_pfos between 1 and 9007199254740991),
  seller_share_bps integer not null check (seller_share_bps between 0 and 10000),
  seller_pfo_earnings numeric(30,8) not null check (seller_pfo_earnings >= 0),
  platform_fee_pfo numeric(30,8) not null check (platform_fee_pfo >= 0),
  fingerprint_sha256 text not null check (fingerprint_sha256 ~ '^[0-9a-f]{64}$'),
  idempotency_key uuid not null,
  created_at timestamptz not null default now(),
  constraint agent_marketplace_sales_unique_request unique (buyer_pi_uid,idempotency_key),
  constraint agent_marketplace_sales_distinct_owner check (seller_pi_uid <> buyer_pi_uid)
);
create index if not exists agent_marketplace_sales_listing_created_idx
  on public.agent_marketplace_sales(listing_id,created_at desc);
create index if not exists agent_marketplace_sales_buyer_created_idx
  on public.agent_marketplace_sales(buyer_pi_uid,created_at desc);

alter table public.agent_marketplace_sale_price_history enable row level security;
alter table public.agent_marketplace_sales enable row level security;
revoke all on public.agent_marketplace_sale_price_history,public.agent_marketplace_sales from public,anon,authenticated;
grant select,insert,update,delete on public.agent_marketplace_sale_price_history,public.agent_marketplace_sales to service_role;

-- Any change to a registered agent's identity/mission snapshot invalidates
-- its rights attestation and revokes all purposes, including permanent sale/rental.
create or replace function public.invalidate_creator_asset_on_agent_snapshot_change()
returns trigger
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_asset public.creator_asset_ownership%rowtype;
  v_permission record;
begin
  if old.template_key is not distinct from new.template_key
     and old.name is not distinct from new.name
     and old.mission is not distinct from new.mission then
    return new;
  end if;

  select * into v_asset
  from public.creator_asset_ownership
  where agent_id=old.id and owner_pi_uid=old.owner_pi_uid
  for update;

  if not found or v_asset.status <> 'declared' then
    return new;
  end if;

  update public.creator_asset_ownership
  set status='disputed',updated_at=now()
  where id=v_asset.id and owner_pi_uid=old.owner_pi_uid;

  for v_permission in
    select scope
    from public.creator_asset_permissions
    where asset_id=v_asset.id and owner_pi_uid=old.owner_pi_uid and status='granted'
    for update
  loop
    update public.creator_asset_permissions
    set status='revoked',revoked_at=now(),updated_at=now()
    where asset_id=v_asset.id and owner_pi_uid=old.owner_pi_uid and scope=v_permission.scope;

    insert into public.creator_asset_audit(owner_pi_uid,asset_id,event_type,scope,consent_version,details)
    values (
      old.owner_pi_uid,v_asset.id,'permission_revoked',v_permission.scope,1,
      jsonb_build_object('reason','snapshot_changed','previous_fingerprint_sha256',v_asset.fingerprint_sha256)
    );
  end loop;

  insert into public.creator_asset_audit(owner_pi_uid,asset_id,event_type,details)
  values (
    old.owner_pi_uid,v_asset.id,'ownership_disputed',
    jsonb_build_object('reason','snapshot_changed','previous_fingerprint_sha256',v_asset.fingerprint_sha256)
  );

  return new;
end
$function$;

drop trigger if exists creator_asset_snapshot_changed on public.user_agents;
create trigger creator_asset_snapshot_changed
after update of template_key,name,mission on public.user_agents
for each row execute function public.invalidate_creator_asset_on_agent_snapshot_change();

-- Disabling or changing a creator's permanent-transfer consent immediately removes
-- the sale listing from the public purchase flow.
create or replace function public.disable_agent_sale_on_transfer_consent_revocation()
returns trigger
language plpgsql
security definer
set search_path = ''
as $function$
begin
  if old.scope = 'permanent_transfer' and old.status = 'granted' and new.status = 'revoked' then
    update public.agent_marketplace_pfo_pricing p
    set sale_enabled = false,
        sale_price_pfos = null,
        sale_last_priced_at = now(),
        updated_at = now()
    from public.agent_marketplace_listings l
    join public.creator_asset_ownership own on own.agent_id = l.agent_id
    where p.listing_id = l.id and own.id = new.asset_id;
  end if;
  return new;
end
$function$;

drop trigger if exists creator_asset_transfer_consent_revoked on public.creator_asset_permissions;
create trigger creator_asset_transfer_consent_revoked
after update of status on public.creator_asset_permissions
for each row execute function public.disable_agent_sale_on_transfer_consent_revocation();

create or replace function public.set_creator_asset_permission(
  p_owner_pi_uid text,
  p_asset_id uuid,
  p_scope text,
  p_granted boolean,
  p_consent_version smallint default 1
) returns boolean
language plpgsql
security invoker
set search_path = pg_catalog, public
as $function$
declare
  v_asset_status text;
  v_current_status text;
begin
  if p_owner_pi_uid is null or length(p_owner_pi_uid) < 3 or length(p_owner_pi_uid) > 160 then
    raise exception 'INVALID_OWNER';
  end if;
  if p_asset_id is null or p_scope is null or p_scope not in (
    'platform_improvement','ai_training','third_party_rental','commercial_derivative','permanent_transfer'
  ) or p_granted is null or p_consent_version is distinct from 1 then
    raise exception 'INVALID_PERMISSION_REQUEST';
  end if;

  select a.status into v_asset_status
  from public.creator_asset_ownership a
  where a.id = p_asset_id and a.owner_pi_uid = p_owner_pi_uid
  for update;
  if v_asset_status is null then
    raise exception 'ASSET_NOT_OWNED';
  end if;
  if p_granted and v_asset_status <> 'declared' then
    raise exception 'ASSET_NOT_ACTIVE';
  end if;

  select p.status into v_current_status
  from public.creator_asset_permissions p
  where p.asset_id = p_asset_id and p.owner_pi_uid = p_owner_pi_uid and p.scope = p_scope
  for update;

  if p_granted and v_current_status = 'granted' then
    return false;
  end if;
  if not p_granted and v_current_status is distinct from 'granted' then
    return false;
  end if;

  if p_granted then
    insert into public.creator_asset_permissions (
      asset_id, owner_pi_uid, scope, status, consent_version, granted_at, revoked_at, updated_at
    ) values (
      p_asset_id, p_owner_pi_uid, p_scope, 'granted', 1, now(), null, now()
    )
    on conflict (asset_id, scope) do update
    set status = 'granted',
        consent_version = 1,
        granted_at = now(),
        revoked_at = null,
        updated_at = now();
  else
    update public.creator_asset_permissions
    set status = 'revoked', revoked_at = now(), updated_at = now()
    where asset_id = p_asset_id and owner_pi_uid = p_owner_pi_uid and scope = p_scope;
  end if;

  insert into public.creator_asset_audit (
    owner_pi_uid, asset_id, event_type, scope, consent_version
  ) values (
    p_owner_pi_uid, p_asset_id,
    case when p_granted then 'permission_granted' else 'permission_revoked' end,
    p_scope, 1
  );

  return true;
end;
$function$;

create or replace function public.refresh_agent_marketplace_sale_price(
  p_listing_id uuid
) returns jsonb
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_rental_snapshot jsonb;
  v_pricing public.agent_marketplace_pfo_pricing%rowtype;
  v_listing public.agent_marketplace_listings%rowtype;
  v_policy public.marketplace_pricing_policy%rowtype;
  v_effort integer;
  v_demand integer;
  v_demand_bps integer;
  v_reference numeric(30,0);
  v_final numeric(30,0);
  v_cap numeric(30,0);
  v_markup integer;
begin
  v_rental_snapshot := public.refresh_agent_marketplace_reference_price(p_listing_id);
  if coalesce((v_rental_snapshot ->> 'ok')::boolean,false) is not true then
    raise exception 'SALE_REFERENCE_PRICE_UNAVAILABLE';
  end if;
  select * into v_listing
  from public.agent_marketplace_listings l
  where l.id=p_listing_id and l.listing_status='published';
  if not found then raise exception 'LISTING_NOT_AVAILABLE'; end if;
  select * into v_pricing
  from public.agent_marketplace_pfo_pricing p
  where p.listing_id=p_listing_id and p.enabled=true
  for update;
  if not found then raise exception 'PFO_PRICING_NOT_AVAILABLE'; end if;
  if not v_pricing.sale_enabled then
    return jsonb_build_object('ok',true,'sale_enabled',false,'sale_price_pfos',null);
  end if;
  select * into v_policy from public.marketplace_pricing_policy where id=true;
  if not found then raise exception 'MARKETPLACE_PRICING_POLICY_UNAVAILABLE'; end if;

  v_effort := least(100,greatest(1,v_pricing.workload_units));
  select count(distinct market_uid)::integer into v_demand
  from (
    select e.renter_pi_uid as market_uid
    from public.agent_marketplace_rental_entitlements e
    where e.listing_id=p_listing_id and e.renter_pi_uid<>v_listing.owner_pi_uid
      and e.created_at>=now()-interval '30 days'
    union
    select s.buyer_pi_uid as market_uid
    from public.agent_marketplace_sales s
    where s.listing_id=p_listing_id and s.buyer_pi_uid<>v_listing.owner_pi_uid
      and s.created_at>=now()-interval '30 days'
  ) participants;

  v_demand_bps := least(v_policy.max_demand_premium_bps,
    v_demand*v_policy.demand_premium_bps_per_unique_renter);
  v_reference := greatest(1,ceil(
    v_policy.base_pfos_per_effort_unit::numeric*v_effort*(10000+v_demand_bps)/10000
  ));
  if v_reference>9007199254740991 then raise exception 'ALGORITHMIC_PRICE_OVERFLOW'; end if;

  if v_pricing.sale_pricing_mode='algorithmic' then
    v_final:=v_reference;
    v_markup:=0;
  else
    if v_pricing.sale_seller_price_pfos is null then raise exception 'SALE_PRICE_REQUIRED'; end if;
    v_cap:=ceil(v_reference*(10000+v_policy.seller_markup_cap_bps)/10000);
    v_final:=least(v_pricing.sale_seller_price_pfos::numeric,v_cap);
    v_markup:=greatest(0,least(1500,floor((v_final-v_reference)*10000/v_reference)::integer));
  end if;

  update public.agent_marketplace_pfo_pricing
  set sale_price_pfos=v_final::bigint,
      sale_reference_price_pfos=v_reference::bigint,
      sale_markup_bps=v_markup,
      sale_last_priced_at=now(),
      updated_at=now()
  where listing_id=p_listing_id;

  if v_pricing.sale_last_priced_at is null
     or v_pricing.sale_price_pfos is distinct from v_final::bigint
     or v_pricing.sale_reference_price_pfos is distinct from v_reference::bigint
     or v_pricing.sale_markup_bps is distinct from v_markup then
    insert into public.agent_marketplace_sale_price_history(
      listing_id,listing_version,pricing_mode,reference_price_pfos,charged_price_pfos,
      workload_units,unique_market_participants_30d,seller_markup_bps
    ) values (
      p_listing_id,v_listing.current_version,v_pricing.sale_pricing_mode,
      v_reference::bigint,v_final::bigint,v_effort,v_demand,v_markup
    );
  end if;

  return jsonb_build_object(
    'ok',true,'sale_enabled',true,'listing_id',p_listing_id,
    'sale_pricing_mode',v_pricing.sale_pricing_mode,
    'sale_price_pfos',v_final::text,'sale_reference_price_pfos',v_reference::text,
    'workload_units',v_effort,'unique_market_participants_30d',v_demand,
    'sale_markup_bps',v_markup,'seller_markup_cap_bps',v_policy.seller_markup_cap_bps
  );
end
$function$;

create or replace function public.set_agent_marketplace_sale_pricing(
  p_owner_pi_uid text,
  p_listing_id uuid,
  p_sale_enabled boolean,
  p_sale_pricing_mode text,
  p_sale_seller_price_pfos bigint
) returns jsonb
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_owner text;
begin
  if p_owner_pi_uid is null or length(btrim(p_owner_pi_uid)) not between 3 and 160
     or p_listing_id is null or p_sale_enabled is null
     or p_sale_pricing_mode is null or p_sale_pricing_mode not in ('algorithmic','seller')
     or (p_sale_enabled and p_sale_pricing_mode='seller'
         and (p_sale_seller_price_pfos is null or p_sale_seller_price_pfos not between 1 and 9007199254740991))
     or ((not p_sale_enabled or p_sale_pricing_mode='algorithmic') and p_sale_seller_price_pfos is not null) then
    raise exception 'INVALID_SALE_PRICING';
  end if;

  select l.owner_pi_uid into v_owner
  from public.agent_marketplace_listings l
  where l.id=p_listing_id and l.listing_status='published'
  for update;
  if v_owner is null or v_owner is distinct from p_owner_pi_uid then
    raise exception 'LISTING_NOT_OWNED_OR_NOT_PUBLISHED';
  end if;

  if p_sale_enabled and not exists (
    select 1
    from public.agent_marketplace_listings l
    join public.creator_asset_ownership own
      on own.agent_id=l.agent_id and own.owner_pi_uid=l.owner_pi_uid and own.status='declared'
    join public.creator_asset_permissions permission
      on permission.asset_id=own.id and permission.owner_pi_uid=own.owner_pi_uid
    where l.id=p_listing_id and l.owner_pi_uid=p_owner_pi_uid
      and permission.scope='permanent_transfer' and permission.status='granted'
  ) then raise exception 'CREATOR_HAS_NOT_ENABLED_PERMANENT_TRANSFER'; end if;

  update public.agent_marketplace_pfo_pricing
  set sale_enabled=p_sale_enabled,
      sale_pricing_mode=p_sale_pricing_mode,
      sale_seller_price_pfos=p_sale_seller_price_pfos,
      sale_price_pfos=case when p_sale_enabled then sale_reference_price_pfos else null end,
      updated_at=now()
  where listing_id=p_listing_id and enabled=true;
  if not found then raise exception 'PFO_PRICING_NOT_AVAILABLE'; end if;

  if not p_sale_enabled then
    return jsonb_build_object('ok',true,'sale_enabled',false,'sale_price_pfos',null);
  end if;
  return public.refresh_agent_marketplace_sale_price(p_listing_id);
end
$function$;

-- Expanded publisher preserves backwards compatibility and does not enable sale
-- unless the owner explicitly opted in and granted permanent_transfer consent.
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
  p_creator_share_bps integer,
  p_sale_enabled boolean,
  p_sale_pricing_mode text,
  p_sale_seller_price_pfos bigint
) returns uuid
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_listing_id uuid;
begin
  v_listing_id := public.publish_agent_marketplace_listing(
    p_owner_pi_uid,p_agent_id,p_public_title,p_public_summary,p_category,
    p_capability_manifest,0,p_billing_period,p_license_code,p_creator_label
  );
  perform public.set_agent_marketplace_pricing(
    p_owner_pi_uid,v_listing_id,p_pricing_mode,p_seller_price_pfos,p_creator_share_bps
  );
  perform public.set_agent_marketplace_sale_pricing(
    p_owner_pi_uid,v_listing_id,p_sale_enabled,p_sale_pricing_mode,p_sale_seller_price_pfos
  );
  return v_listing_id;
end
$function$;

create or replace function public.process_marketplace_sale(
  p_buyer_pi_uid text,
  p_buyer_label text,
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
  v_seller_pi_uid text;
  v_price_pfos bigint;
  v_creator_share_bps integer;
  v_seller_earnings_pfo numeric(30,8);
  v_platform_fee_pfo numeric(30,8);
  v_bucket_each_pfo numeric(38,8);
  v_current_balance bigint;
  v_agent_id uuid;
  v_asset_id uuid;
  v_fingerprint text;
  v_listing_version integer;
  v_new_listing_version integer;
  v_public_title text;
  v_public_summary text;
  v_category text;
  v_capability_level text;
  v_capability_manifest jsonb;
  v_billing_period text;
  v_license_code text;
  v_creator_label text;
  v_sale_id uuid;
  v_price_snapshot jsonb;
  v_permission record;
begin
  if p_buyer_pi_uid is null or length(btrim(p_buyer_pi_uid)) not between 3 and 160
     or p_listing_id is null or p_idempotency_key is null
     or p_buyer_label is null or length(btrim(p_buyer_label)) not between 1 and 60 then
    raise exception 'INVALID_SALE_INPUT';
  end if;

  insert into public.user_wallets(pi_uid) values(p_buyer_pi_uid)
  on conflict (pi_uid) do nothing;

  insert into public.pi_economy_ledger(pi_uid,action_type,listing_id,idempotency_key,metadata)
  values(p_buyer_pi_uid,'marketplace_sale',p_listing_id,p_idempotency_key,'{}'::jsonb)
  on conflict (pi_uid,idempotency_key) do nothing
  returning id into v_ledger_id;

  if v_ledger_id is null then
    select * into v_existing from public.pi_economy_ledger
    where pi_uid=p_buyer_pi_uid and idempotency_key=p_idempotency_key;
    if not found or v_existing.action_type is distinct from 'marketplace_sale'
       or v_existing.listing_id is distinct from p_listing_id then
      raise exception 'IDEMPOTENCY_KEY_REUSED';
    end if;
    return jsonb_build_object(
      'ok',true,'idempotent',true,'sale_id',v_existing.metadata->>'sale_id',
      'listing_id',p_listing_id,'charged_pfos',(-v_existing.pfos_delta)::text,
      'seller_pfo_earnings',v_existing.metadata->>'seller_pfo_earnings',
      'seller_pi_uid',v_existing.metadata->>'seller_pi_uid',
      'buyer_pi_uid',p_buyer_pi_uid,'pfo_points_burned',(-v_existing.pfos_delta)::text
    );
  end if;

  v_price_snapshot := public.refresh_agent_marketplace_sale_price(p_listing_id);
  if coalesce((v_price_snapshot->>'sale_enabled')::boolean,false) is not true then
    raise exception 'SALE_NOT_ENABLED';
  end if;

  select l.owner_pi_uid,p.sale_price_pfos,p.creator_share_bps,l.agent_id,
         own.id,own.fingerprint_sha256,l.current_version,l.public_title,
         l.public_summary,l.category,l.capability_level,l.capability_manifest,l.billing_period,l.license_code,l.creator_label
  into v_seller_pi_uid,v_price_pfos,v_creator_share_bps,v_agent_id,
       v_asset_id,v_fingerprint,v_listing_version,v_public_title,
       v_public_summary,v_category,v_capability_level,v_capability_manifest,v_billing_period,v_license_code,v_creator_label
  from public.agent_marketplace_listings l
  join public.agent_marketplace_pfo_pricing p
    on p.listing_id=l.id and p.enabled=true and p.sale_enabled=true
  join public.user_agents a
    on a.id=l.agent_id and a.owner_pi_uid=l.owner_pi_uid and a.status='active'
  join public.creator_asset_ownership own
    on own.agent_id=l.agent_id and own.owner_pi_uid=l.owner_pi_uid and own.status='declared'
  where l.id=p_listing_id and l.listing_status='published'
  for update of l,p,a,own;

  if v_seller_pi_uid is null or v_price_pfos is null or v_asset_id is null then
    raise exception 'SALE_LISTING_NOT_AVAILABLE';
  end if;
  if v_seller_pi_uid=p_buyer_pi_uid then raise exception 'CANNOT_BUY_OWN_AGENT'; end if;

  if not exists (
    select 1 from public.creator_asset_permissions permission
    where permission.asset_id=v_asset_id and permission.owner_pi_uid=v_seller_pi_uid
      and permission.scope='permanent_transfer' and permission.status='granted'
  ) then raise exception 'PERMANENT_TRANSFER_CONSENT_REQUIRED'; end if;

  if exists (
    select 1 from public.agent_marketplace_rental_entitlements e
    where e.listing_id=p_listing_id and e.status='active'
      and ((e.billing_period='per_run' and coalesce(e.runs_remaining,0)>0)
        or (e.billing_period in ('weekly','monthly') and e.expires_at>now()))
  ) then raise exception 'ACTIVE_RENTALS_BLOCK_SALE'; end if;

  v_seller_earnings_pfo := round(v_price_pfos::numeric*v_creator_share_bps/100000000,8);
  v_platform_fee_pfo := round(v_price_pfos::numeric*(10000-v_creator_share_bps)/100000000,8);
  v_bucket_each_pfo := round(v_platform_fee_pfo/4,8);

  update public.user_wallets
  set pfos_balance=pfos_balance-v_price_pfos,updated_at=now()
  where pi_uid=p_buyer_pi_uid and pfos_balance>=v_price_pfos
  returning pfos_balance into v_current_balance;
  if not found then raise exception 'INSUFFICIENT_PFOS'; end if;

  insert into public.user_wallets(pi_uid,pfo_accrued_earnings)
  values(v_seller_pi_uid,v_seller_earnings_pfo)
  on conflict(pi_uid) do update set
    pfo_accrued_earnings=public.user_wallets.pfo_accrued_earnings+excluded.pfo_accrued_earnings,
    updated_at=now();

  v_sale_id:=gen_random_uuid();
  v_new_listing_version:=v_listing_version+1;

  insert into public.agent_marketplace_sales(
    id,listing_id,agent_id,asset_id,seller_pi_uid,buyer_pi_uid,
    listing_version_before,listing_version_after,price_pfos,seller_share_bps,
    seller_pfo_earnings,platform_fee_pfo,fingerprint_sha256,idempotency_key
  ) values (
    v_sale_id,p_listing_id,v_agent_id,v_asset_id,v_seller_pi_uid,p_buyer_pi_uid,
    v_listing_version,v_new_listing_version,v_price_pfos,v_creator_share_bps,
    v_seller_earnings_pfo,v_platform_fee_pfo,v_fingerprint,p_idempotency_key
  );

  for v_permission in
    select permission.scope
    from public.creator_asset_permissions permission
    where permission.asset_id=v_asset_id and permission.owner_pi_uid=v_seller_pi_uid
    order by permission.scope
    for update
  loop
    if exists (
      select 1 from public.creator_asset_permissions permission
      where permission.asset_id=v_asset_id and permission.owner_pi_uid=v_seller_pi_uid
        and permission.scope=v_permission.scope and permission.status='granted'
    ) then
      insert into public.creator_asset_audit(
        owner_pi_uid,asset_id,event_type,scope,consent_version,details
      ) values (
        v_seller_pi_uid,v_asset_id,'permission_revoked',v_permission.scope,1,
        jsonb_build_object('reason','ownership_transferred','sale_id',v_sale_id,'buyer_pi_uid',p_buyer_pi_uid)
      );
    end if;
  end loop;

  delete from public.creator_asset_permissions
  where asset_id=v_asset_id and owner_pi_uid=v_seller_pi_uid;

  update public.user_agents
  set owner_pi_uid=p_buyer_pi_uid,updated_at=now()
  where id=v_agent_id and owner_pi_uid=v_seller_pi_uid;
  if not found then raise exception 'AGENT_OWNERSHIP_CHANGED_DURING_SALE'; end if;

  update public.creator_asset_ownership
  set owner_pi_uid=p_buyer_pi_uid,status='declared',attested_at=now(),updated_at=now()
  where id=v_asset_id and owner_pi_uid=v_seller_pi_uid;
  if not found then raise exception 'ASSET_OWNERSHIP_CHANGED_DURING_SALE'; end if;

  update public.agent_marketplace_listings
  set owner_pi_uid=p_buyer_pi_uid,creator_label=btrim(p_buyer_label),
      current_version=v_new_listing_version,updated_at=now()
  where id=p_listing_id and owner_pi_uid=v_seller_pi_uid and agent_id=v_agent_id;
  if not found then raise exception 'LISTING_OWNERSHIP_CHANGED_DURING_SALE'; end if;

  insert into public.agent_marketplace_versions(
    listing_id,version_number,public_snapshot,price_stroops,currency,billing_period,license_code
  ) values (
    p_listing_id,v_new_listing_version,
    jsonb_build_object(
      'public_title',v_public_title,'public_summary',v_public_summary,'category',v_category,
      'capability_level',v_capability_level,'capability_manifest',v_capability_manifest,
      'creator_label',btrim(p_buyer_label),'ownership_transfer_sale_id',v_sale_id
    ),0,'PI',v_billing_period,v_license_code
  );

  -- A new owner must explicitly re-authorise any future rental and resale.
  update public.agent_marketplace_pfo_pricing
  set sale_enabled=false,sale_price_pfos=null,sale_last_priced_at=now(),updated_at=now()
  where listing_id=p_listing_id;

  insert into public.creator_asset_audit(owner_pi_uid,asset_id,event_type,details)
  values
    (v_seller_pi_uid,v_asset_id,'ownership_transferred',
     jsonb_build_object('sale_id',v_sale_id,'new_owner_pi_uid',p_buyer_pi_uid,'price_pfos',v_price_pfos::text,'role','seller')),
    (p_buyer_pi_uid,v_asset_id,'ownership_transferred',
     jsonb_build_object('sale_id',v_sale_id,'previous_owner_pi_uid',v_seller_pi_uid,'fingerprint_sha256',v_fingerprint,'role','buyer'));

  insert into public.pi_economy_ledger(
    pi_uid,counterparty_pi_uid,action_type,listing_id,idempotency_key,pfo_accrued_delta,metadata
  ) values (
    v_seller_pi_uid,p_buyer_pi_uid,'marketplace_sale_earning',p_listing_id,gen_random_uuid(),
    v_seller_earnings_pfo,
    jsonb_build_object('sale_id',v_sale_id,'price_pfos',v_price_pfos::text,'seller_share_bps',v_creator_share_bps,'buyer_pi_uid',p_buyer_pi_uid)
  );

  update public.treasury_buckets
  set operations_compute_gas_pfo=operations_compute_gas_pfo+v_bucket_each_pfo,
      permanently_locked_liquidity_pfo=permanently_locked_liquidity_pfo+v_bucket_each_pfo,
      community_rewards_pfo=community_rewards_pfo+v_bucket_each_pfo,
      research_development_pfo=research_development_pfo+v_bucket_each_pfo,
      total_pfos_burned=total_pfos_burned+v_price_pfos,
      total_pfo_accrued=total_pfo_accrued+v_platform_fee_pfo,
      updated_at=now()
  where id=true;

  update public.pi_economy_ledger
  set counterparty_pi_uid=v_seller_pi_uid,
      pfos_delta=-v_price_pfos,
      pfo_accrued_delta=0,
      treasury_delta=jsonb_build_object(
        'operations_compute_gas_pfo',v_bucket_each_pfo::text,
        'permanently_locked_liquidity_pfo',v_bucket_each_pfo::text,
        'community_rewards_pfo',v_bucket_each_pfo::text,
        'research_development_pfo',v_bucket_each_pfo::text
      ),
      metadata=jsonb_build_object(
        'sale_id',v_sale_id,'seller_pi_uid',v_seller_pi_uid,'seller_pfo_earnings',v_seller_earnings_pfo::text,
        'sale_price_pfos',v_price_pfos::text,'seller_share_bps',v_creator_share_bps,
        'platform_fee_pfo',v_platform_fee_pfo::text,'pfo_points_burned',v_price_pfos::text,
        'ownership_transferred_to',p_buyer_pi_uid,'listing_version_after',v_new_listing_version,
        'fingerprint_sha256',v_fingerprint
      )
  where id=v_ledger_id;

  return jsonb_build_object(
    'ok',true,'sale_id',v_sale_id,'listing_id',p_listing_id,'agent_id',v_agent_id,
    'seller_pi_uid',v_seller_pi_uid,'buyer_pi_uid',p_buyer_pi_uid,
    'sale_price_pfos',v_price_pfos::text,'seller_pfo_earnings',v_seller_earnings_pfo::text,
    'platform_fee_pfo',v_platform_fee_pfo::text,'pfo_points_burned',v_price_pfos::text,
    'ownership_transferred',true,'new_listing_version',v_new_listing_version,
    'pfos_balance',v_current_balance::text
  );
end
$function$;

revoke all on function public.refresh_agent_marketplace_sale_price(uuid) from public,anon,authenticated;
revoke all on function public.set_agent_marketplace_sale_pricing(text,uuid,boolean,text,bigint) from public,anon,authenticated;
revoke all on function public.publish_agent_marketplace_listing_with_pricing(text,uuid,text,text,text,jsonb,text,text,text,text,bigint,integer,boolean,text,bigint) from public,anon,authenticated;
revoke all on function public.process_marketplace_sale(text,text,uuid,uuid) from public,anon,authenticated;
grant execute on function public.refresh_agent_marketplace_sale_price(uuid) to service_role;
grant execute on function public.set_agent_marketplace_sale_pricing(text,uuid,boolean,text,bigint) to service_role;
grant execute on function public.publish_agent_marketplace_listing_with_pricing(text,uuid,text,text,text,jsonb,text,text,text,text,bigint,integer,boolean,text,bigint) to service_role;
grant execute on function public.process_marketplace_sale(text,text,uuid,uuid) to service_role;
