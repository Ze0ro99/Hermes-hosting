-- Generated catalogue of 30,000 bounded draft blueprints plus Hermes receipt accounting.
-- All generated templates are drafts: Testnet and Mainnet execution remain disabled.
-- PFO rewards and 3-month subscription awards remain disabled until the owner approves
-- a compute-price/reward schedule and the runtime evidence policy.

create table if not exists public.agent_catalog_templates (
  id uuid primary key default gen_random_uuid(),
  catalog_key text not null unique,
  catalog_kind text not null check (catalog_kind in ('smart_contract_agent','smart_contract','ai_agent')),
  ordinal integer not null check (ordinal between 1 and 10000),
  category text not null check (category in ('monitoring','analysis','conditional_logic','settlement','governance','rental','risk','geospatial','liquidity','rewards')),
  title text not null check (length(title) between 5 and 160),
  description text not null check (length(description) between 20 and 900),
  use_cases text[] not null default '{}',
  estimated_compute_units integer not null check (estimated_compute_units between 1 and 100),
  compute_tier text not null check (compute_tier in ('basic','standard','advanced','intensive')),
  pricing_status text not null default 'awaiting_owner_approval' check (pricing_status in ('awaiting_owner_approval','approved','disabled')),
  price_pfos bigint check (price_pfos is null or price_pfos > 0),
  contract_source text,
  prompt_blueprint text not null,
  generated_spec jsonb not null default '{}'::jsonb,
  catalog_status text not null default 'available_draft' check (catalog_status in ('available_draft','review_hold','retired')),
  testnet_enabled boolean not null default false check (testnet_enabled = false),
  mainnet_enabled boolean not null default false check (mainnet_enabled = false),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (catalog_kind, ordinal)
);

create index if not exists agent_catalog_kind_category_idx
  on public.agent_catalog_templates(catalog_kind, category, ordinal);
create index if not exists agent_catalog_status_idx
  on public.agent_catalog_templates(catalog_status, catalog_kind);

-- Each generated blueprint is discoverable, but user-specific installations are private drafts.
create table if not exists public.agent_catalog_instances (
  id uuid primary key default gen_random_uuid(),
  owner_pi_uid text not null check (length(btrim(owner_pi_uid)) between 3 and 160),
  catalog_template_id uuid not null references public.agent_catalog_templates(id) on delete restrict,
  request_id uuid not null,
  instance_name text not null check (length(btrim(instance_name)) between 2 and 80),
  config jsonb not null default '{}'::jsonb check (jsonb_typeof(config) = 'object'),
  lifecycle_state text not null default 'draft' check (lifecycle_state in ('draft','review_pending','approved_sandbox','paused','archived')),
  execution_mode text not null default 'draft_only' check (execution_mode = 'draft_only'),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (owner_pi_uid, catalog_template_id),
  unique (owner_pi_uid, request_id)
);
create index if not exists agent_catalog_instances_owner_created_idx
  on public.agent_catalog_instances(owner_pi_uid, created_at desc);

-- Price is deliberately unset. No caller may choose the rate or override a quote.
create table if not exists public.agent_catalog_pricing_policy (
  id boolean primary key default true check (id),
  policy_status text not null default 'awaiting_owner_approval' check (policy_status in ('awaiting_owner_approval','approved','disabled')),
  price_per_compute_unit_pfos bigint check (price_per_compute_unit_pfos is null or price_per_compute_unit_pfos > 0),
  max_bundle_quantity integer not null default 100 check (max_bundle_quantity between 1 and 1000),
  approved_by text,
  approved_at timestamptz,
  updated_at timestamptz not null default now(),
  check (
    (policy_status = 'approved' and price_per_compute_unit_pfos is not null and approved_by is not null and approved_at is not null)
    or policy_status <> 'approved'
  )
);
insert into public.agent_catalog_pricing_policy(id) values (true) on conflict (id) do nothing;

-- 10,000 of each kind = 30,000 deterministic draft templates.
with kinds(kind, kind_order, display_name) as (
  values
    ('smart_contract_agent'::text, 1, 'Smart Contract Agent'),
    ('smart_contract'::text, 2, 'Soroban Contract Blueprint'),
    ('ai_agent'::text, 3, 'AI Research Agent')
),
categories(category, category_no) as (
  values
    ('monitoring'::text, 1), ('analysis', 2), ('conditional_logic', 3),
    ('settlement', 4), ('governance', 5), ('rental', 6),
    ('risk', 7), ('geospatial', 8), ('liquidity', 9), ('rewards', 10)
),
numbers as (
  select generate_series(1, 10000)::integer as ordinal
)
insert into public.agent_catalog_templates (
  catalog_key, catalog_kind, ordinal, category, title, description, use_cases,
  estimated_compute_units, compute_tier, pricing_status, price_pfos,
  contract_source, prompt_blueprint, generated_spec, catalog_status,
  testnet_enabled, mainnet_enabled
)
select
  k.kind || '-' || lpad(n.ordinal::text, 5, '0'),
  k.kind,
  n.ordinal,
  c.category,
  k.display_name || ' · ' || initcap(replace(c.category, '_', ' ')) || ' · ' || lpad(n.ordinal::text, 5, '0'),
  case
    when k.kind = 'smart_contract' then
      'A Soroban-oriented source blueprint for ' || replace(c.category, '_', ' ') ||
      '. It is a draft for local review and compilation; it is not deployed and cannot move Pi or other assets.'
    when k.kind = 'smart_contract_agent' then
      'A defensive, policy-bounded assistant for ' || replace(c.category, '_', ' ') ||
      ' contract workflows. It prepares checks and review artifacts only; it cannot sign, submit, settle, or invoke privileged actions.'
    else
      'A read-only AI research assistant for ' || replace(c.category, '_', ' ') ||
      ' workflows. It summarizes permitted public data, cites evidence, identifies uncertainty, and never performs external actions.'
  end,
  case c.category
    when 'monitoring' then array['Monitor approved public feeds','Summarize changes','Raise review-only alerts']
    when 'analysis' then array['Compare source-attributed records','Explain assumptions','Produce evidence summaries']
    when 'conditional_logic' then array['Draft condition trees','Evaluate sample inputs','Generate dry-run explanations']
    when 'settlement' then array['Model ledger scenarios','Check arithmetic invariants','Prepare settlement test cases']
    when 'governance' then array['Summarize proposals','Compare voting rules','Prepare governance review notes']
    when 'rental' then array['Model rental entitlements','Check licence parameters','Prepare rental test fixtures']
    when 'risk' then array['Classify risk signals','Explain confidence limits','Prepare mitigation checklists']
    when 'geospatial' then array['Validate geographic inputs','Summarize public map signals','Flag missing coordinates']
    when 'liquidity' then array['Model pool parameters','Run local arithmetic checks','Explain risk assumptions']
    else array['Model reward allocation','Check policy constraints','Prepare audit summaries']
  end,
  1 + ((n.ordinal * 7 + c.category_no * 3 + k.kind_order) % 40),
  case
    when (1 + ((n.ordinal * 7 + c.category_no * 3 + k.kind_order) % 40)) <= 8 then 'basic'
    when (1 + ((n.ordinal * 7 + c.category_no * 3 + k.kind_order) % 40)) <= 18 then 'standard'
    when (1 + ((n.ordinal * 7 + c.category_no * 3 + k.kind_order) % 40)) <= 30 then 'advanced'
    else 'intensive'
  end,
  'awaiting_owner_approval',
  null,
  case when k.kind = 'smart_contract' then
    E'#![no_std]\nuse soroban_sdk::{contract, contractimpl, Env};\n\n#[contract]\npub struct DraftContract;\n\n#[contractimpl]\nimpl DraftContract {\n    pub fn version(_env: Env) -> u32 { 1 }\n}\n\n// Draft scaffold only. Add reviewed storage, authorization, invariants, and tests before Testnet use.'
  else null end,
  case
    when k.kind = 'smart_contract' then
      'Draft a Soroban Rust contract for the specified category. Include authorization checks, bounded inputs, explicit error cases, storage-expiry review, unit tests, and a threat model. Do not implement token transfer, wallet signing, privileged admin bypasses, or Mainnet deployment.'
    when k.kind = 'smart_contract_agent' then
      'Act as a defensive contract-review agent. Inspect only provided source and test artifacts. Return findings with severity, evidence, confidence, and remediation. Never execute code, sign, deploy, transfer assets, or contact arbitrary endpoints.'
    else
      'Act as a read-only research assistant. Use only approved public records and user-provided context. Attribute sources, preserve timestamps, classify evidence as documented/plausible/disputed/speculative/symbolic, and state uncertainty. Never scan, exploit, trade, transfer, sign, or execute external actions.'
  end,
  jsonb_build_object(
    'runtime_mode', case when k.kind = 'ai_agent' then 'read_only' else 'draft_only' end,
    'review_required', true,
    'testnet_enabled', false,
    'mainnet_enabled', false,
    'external_side_effects', false,
    'asset_signing', false,
    'transfer_capability', false,
    'category', c.category,
    'template_ordinal', n.ordinal
  ),
  'available_draft',
  false,
  false
from kinds k
cross join numbers n
join categories c on c.category_no = ((n.ordinal - 1) % 10) + 1
on conflict (catalog_key) do nothing;

-- Hermes device signatures provide message integrity, not independent proof of physical compute.
-- Receipts therefore remain provisional and rewards stay disabled until an approved evidence policy
-- and a PFO-per-compute-unit rate are configured.
create table if not exists public.hermes_reward_policy (
  id boolean primary key default true check (id),
  program_enabled boolean not null default false,
  pfo_per_compute_unit bigint check (pfo_per_compute_unit is null or pfo_per_compute_unit > 0),
  max_receipts_per_device_daily integer not null default 50 check (max_receipts_per_device_daily between 1 and 500),
  max_compute_units_per_device_daily integer not null default 1000 check (max_compute_units_per_device_daily between 1 and 100000),
  minimum_tasks_for_three_months integer check (minimum_tasks_for_three_months is null or minimum_tasks_for_three_months between 1 and 1000000),
  subscription_months integer not null default 3 check (subscription_months = 3),
  approved_by text,
  approved_at timestamptz,
  updated_at timestamptz not null default now(),
  check (
    not program_enabled
    or (pfo_per_compute_unit is not null and minimum_tasks_for_three_months is not null and approved_by is not null and approved_at is not null)
  )
);
insert into public.hermes_reward_policy(id) values (true) on conflict (id) do nothing;

create table if not exists public.hermes_runtime_devices (
  id uuid primary key default gen_random_uuid(),
  owner_pi_uid text not null check (length(btrim(owner_pi_uid)) between 3 and 160),
  device_label text not null check (length(btrim(device_label)) between 2 and 80),
  public_key_spki_base64 text not null check (length(public_key_spki_base64) between 40 and 2048),
  status text not null default 'active' check (status in ('active','revoked')),
  daily_window date not null default current_date,
  daily_receipts_count integer not null default 0 check (daily_receipts_count between 0 and 500),
  daily_compute_units integer not null default 0 check (daily_compute_units between 0 and 100000),
  last_seen_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists hermes_runtime_devices_owner_idx on public.hermes_runtime_devices(owner_pi_uid, created_at desc);

create table if not exists public.hermes_runtime_receipts (
  id uuid primary key,
  device_id uuid not null references public.hermes_runtime_devices(id) on delete restrict,
  owner_pi_uid text not null,
  event_type text not null check (event_type in ('heartbeat','task_completed')),
  compute_units integer not null check (compute_units between 0 and 100),
  evidence_digest text not null check (evidence_digest ~ '^[0-9a-f]{64}$'),
  occurred_at timestamptz not null,
  signature_base64 text not null check (length(signature_base64) between 40 and 256),
  verification_level text not null default 'device_signature_only' check (verification_level = 'device_signature_only'),
  reward_state text not null default 'pending_policy' check (reward_state in ('pending_policy','pending_external_attestation','approved','rejected')),
  created_at timestamptz not null default now(),
  check ((event_type = 'heartbeat' and compute_units = 0) or (event_type = 'task_completed' and compute_units between 1 and 100))
);
create index if not exists hermes_runtime_receipts_owner_created_idx on public.hermes_runtime_receipts(owner_pi_uid, created_at desc);
create index if not exists hermes_runtime_receipts_device_created_idx on public.hermes_runtime_receipts(device_id, created_at desc);

create table if not exists public.hermes_reward_ledger (
  receipt_id uuid primary key references public.hermes_runtime_receipts(id) on delete restrict,
  owner_pi_uid text not null,
  pfo_awarded bigint not null default 0 check (pfo_awarded >= 0),
  award_state text not null default 'pending_policy' check (award_state in ('pending_policy','pending_external_attestation','awarded','rejected')),
  policy_version text not null default 'unapproved',
  created_at timestamptz not null default now(),
  awarded_at timestamptz
);
create index if not exists hermes_reward_ledger_owner_idx on public.hermes_reward_ledger(owner_pi_uid, created_at desc);

create table if not exists public.hermes_subscription_entitlements (
  id uuid primary key default gen_random_uuid(),
  owner_pi_uid text not null,
  source text not null default 'hermes_verified_runtime' check (source = 'hermes_verified_runtime'),
  starts_at timestamptz not null,
  expires_at timestamptz not null,
  status text not null default 'active' check (status in ('active','expired','revoked')),
  created_at timestamptz not null default now(),
  check (expires_at > starts_at)
);
create unique index if not exists hermes_one_active_subscription_award_idx
  on public.hermes_subscription_entitlements(owner_pi_uid)
  where status = 'active';

alter table public.agent_catalog_templates enable row level security;
alter table public.agent_catalog_instances enable row level security;
alter table public.agent_catalog_pricing_policy enable row level security;
alter table public.hermes_reward_policy enable row level security;
alter table public.hermes_runtime_devices enable row level security;
alter table public.hermes_runtime_receipts enable row level security;
alter table public.hermes_reward_ledger enable row level security;
alter table public.hermes_subscription_entitlements enable row level security;

drop policy if exists "public read agent catalog drafts" on public.agent_catalog_templates;
create policy "public read agent catalog drafts" on public.agent_catalog_templates
  for select to anon, authenticated using (catalog_status = 'available_draft');
drop policy if exists "service role manages agent catalog instances" on public.agent_catalog_instances;
create policy "service role manages agent catalog instances" on public.agent_catalog_instances
  for all to service_role using (true) with check (true);
drop policy if exists "service role manages catalog pricing policy" on public.agent_catalog_pricing_policy;
create policy "service role manages catalog pricing policy" on public.agent_catalog_pricing_policy
  for all to service_role using (true) with check (true);
drop policy if exists "service role manages Hermes reward policy" on public.hermes_reward_policy;
create policy "service role manages Hermes reward policy" on public.hermes_reward_policy
  for all to service_role using (true) with check (true);
drop policy if exists "service role manages Hermes devices" on public.hermes_runtime_devices;
create policy "service role manages Hermes devices" on public.hermes_runtime_devices
  for all to service_role using (true) with check (true);
drop policy if exists "service role manages Hermes receipts" on public.hermes_runtime_receipts;
create policy "service role manages Hermes receipts" on public.hermes_runtime_receipts
  for all to service_role using (true) with check (true);
drop policy if exists "service role manages Hermes rewards" on public.hermes_reward_ledger;
create policy "service role manages Hermes rewards" on public.hermes_reward_ledger
  for all to service_role using (true) with check (true);
drop policy if exists "service role manages Hermes subscriptions" on public.hermes_subscription_entitlements;
create policy "service role manages Hermes subscriptions" on public.hermes_subscription_entitlements
  for all to service_role using (true) with check (true);

revoke all on public.agent_catalog_templates from public;
grant select on public.agent_catalog_templates to anon, authenticated;
revoke all on public.agent_catalog_instances, public.agent_catalog_pricing_policy,
  public.hermes_reward_policy, public.hermes_runtime_devices, public.hermes_runtime_receipts,
  public.hermes_reward_ledger, public.hermes_subscription_entitlements
  from public, anon, authenticated;
grant select, insert, update, delete on public.agent_catalog_instances to service_role;
grant select, insert, update, delete on public.agent_catalog_pricing_policy to service_role;
grant select, insert, update, delete on public.hermes_reward_policy to service_role;
grant select, insert, update, delete on public.hermes_runtime_devices to service_role;
grant select, insert, update, delete on public.hermes_runtime_receipts to service_role;
grant select, insert, update, delete on public.hermes_reward_ledger to service_role;
grant select, insert, update, delete on public.hermes_subscription_entitlements to service_role;

create or replace function public.install_agent_catalog_template(
  p_owner_pi_uid text,
  p_catalog_template_id uuid,
  p_request_id uuid,
  p_instance_name text
) returns jsonb
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_instance public.agent_catalog_instances%rowtype;
begin
  if p_owner_pi_uid is null or length(btrim(p_owner_pi_uid)) not between 3 and 160
     or p_catalog_template_id is null or p_request_id is null
     or p_instance_name is null or length(btrim(p_instance_name)) not between 2 and 80 then
    raise exception 'INVALID_CATALOG_INSTALL';
  end if;

  if not exists (
    select 1 from public.agent_catalog_templates
    where id = p_catalog_template_id and catalog_status = 'available_draft'
  ) then
    raise exception 'CATALOG_TEMPLATE_UNAVAILABLE';
  end if;

  select * into v_instance
  from public.agent_catalog_instances
  where owner_pi_uid = p_owner_pi_uid and (catalog_template_id = p_catalog_template_id or request_id = p_request_id)
  for update;

  if found then
    if v_instance.catalog_template_id <> p_catalog_template_id or v_instance.request_id <> p_request_id then
      raise exception 'CATALOG_IDEMPOTENCY_KEY_REUSED';
    end if;
    return jsonb_build_object('ok', true, 'idempotent', true, 'instance', to_jsonb(v_instance));
  end if;

  insert into public.agent_catalog_instances(owner_pi_uid,catalog_template_id,request_id,instance_name)
  values (p_owner_pi_uid,p_catalog_template_id,p_request_id,btrim(p_instance_name))
  returning * into v_instance;

  return jsonb_build_object('ok', true, 'idempotent', false, 'instance', to_jsonb(v_instance));
end
$function$;

revoke all on function public.install_agent_catalog_template(text,uuid,uuid,text) from public, anon, authenticated;
grant execute on function public.install_agent_catalog_template(text,uuid,uuid,text) to service_role;

-- Called only after the server has verified an Ed25519 signature against the registered device key.
-- It enforces per-device daily quotas and records a provisional receipt; it does not award PFO yet.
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
     or p_event_type not in ('heartbeat','task_completed')
     or p_compute_units is null or p_compute_units not between 0 and 100
     or p_evidence_digest !~ '^[0-9a-f]{64}$'
     or p_occurred_at is null or abs(extract(epoch from (now() - p_occurred_at))) > 300
     or p_signature_base64 is null or length(p_signature_base64) not between 40 and 256 then
    raise exception 'INVALID_HERMES_RECEIPT';
  end if;

  if (p_event_type = 'heartbeat' and p_compute_units <> 0)
     or (p_event_type = 'task_completed' and p_compute_units = 0) then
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

revoke all on function public.record_hermes_runtime_receipt(text,uuid,uuid,text,integer,text,timestamptz,text) from public, anon, authenticated;
grant execute on function public.record_hermes_runtime_receipt(text,uuid,uuid,text,integer,text,timestamptz,text) to service_role;

create or replace view public.agent_catalog_counts as
select catalog_kind, count(*)::integer as template_count
from public.agent_catalog_templates
where catalog_status = 'available_draft'
group by catalog_kind;
grant select on public.agent_catalog_counts to anon, authenticated;
