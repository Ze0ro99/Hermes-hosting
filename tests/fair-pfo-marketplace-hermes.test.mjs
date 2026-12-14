import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const read = (path) => readFile(new URL('../' + path, import.meta.url), 'utf8');

test('marketplace defaults are conservative and seller markup is capped at 15%', async () => {
  const sql = await read('supabase/migrations/20261206100000_fair_pfo_marketplace_hermes_rewards.sql');
  assert.match(sql, /base_pfos_per_effort_unit bigint not null default 100/);
  assert.match(sql, /demand_premium_bps_per_unique_renter integer not null default 25/);
  assert.match(sql, /max_demand_premium_bps integer not null default 1000/);
  assert.match(sql, /seller_markup_cap_bps integer not null default 1500/);
  assert.match(sql, /pricing_mode in \('algorithmic','seller'\)/);
  assert.match(sql, /v_final := v_reference;/);
  assert.match(sql, /v_cap := ceil\(v_reference \* \(10000 \+ v_policy\.seller_markup_cap_bps\) \/ 10000\)/);
  assert.match(sql, /v_final := least\(v_pricing\.seller_price_pfos::numeric, v_cap\)/);
});

test('reference price rises with trailing demand and workload, with bounded inputs', async () => {
  const sql = await read('supabase/migrations/20261206100000_fair_pfo_marketplace_hermes_rewards.sql');
  assert.match(sql, /avg\(\(r\.result ->> 'marketplace_effort_units'\)::numeric\)/);
  assert.match(sql, /r\.created_at >= now\(\) - interval '30 days'/);
  assert.match(sql, /least\(100, greatest\(1,/);
  assert.match(sql, /count\(distinct e\.renter_pi_uid\)::integer/);
  assert.match(sql, /v_demand \* v_policy\.demand_premium_bps_per_unique_renter/);
  assert.match(sql, /v_policy\.max_demand_premium_bps/);
  assert.match(sql, /agent_marketplace_price_history/);
  assert.match(sql, /v_pricing\.price_pfos is distinct from v_final::bigint/);
});

test('rental burns buyer PFOs and credits creator in PFO accounting units, using only PFOs internal accounting', async () => {
  const sql = await read('supabase/migrations/20261206100000_fair_pfo_marketplace_hermes_rewards.sql');
  const rental = sql.slice(
    sql.indexOf('create or replace function public.process_marketplace_rental'),
    sql.indexOf('create or replace function public.get_pi_economy_wallet_summary')
  );
  assert.match(rental, /pfos_balance = pfos_balance - v_price_pfos/);
  assert.match(rental, /total_pfos_burned = total_pfos_burned \+ v_price_pfos/);
  assert.match(rental, /pfo_accrued_earnings = public\.user_wallets\.pfo_accrued_earnings \+ excluded\.pfo_accrued_earnings/);
  assert.match(rental, /'pfo_conversion_ratio', '10000:1'/);
  assert.match(rental, /pfo_accrued_delta = 0/);
  assert.match(rental, /'creator_pfo_earnings', v_existing\.metadata ->> 'creator_pfo_earnings'/);
  assert.doesNotMatch(rental, /fpo_redeemable_earnings|fpo_redeemable_delta/);
  assert.match(rental, /on conflict \(pi_uid, idempotency_key\) do nothing/);
});

test('PFO accounting credits are without secondary currency labels and not withdrawable', async () => {
  const sql = await read('supabase/migrations/20261206100000_fair_pfo_marketplace_hermes_rewards.sql');
  assert.match(sql, /add column if not exists pfo_accrued_earnings/);
  assert.match(sql, /add column if not exists pfo_accrued_delta/);
  assert.match(sql, /'pfo_accrued_earnings', v_wallet\.pfo_accrued_earnings::text/);
  assert.match(sql, /'fpo_minting_enabled', false, 'withdrawal_enabled', false/);
  assert.match(sql, /pfo_onchain_minting_enabled', false/);
});

test('Hermes policy proposes proportional PFOs but remains disabled until trusted attestation and approval', async () => {
  const sql = await read('supabase/migrations/20261206100000_fair_pfo_marketplace_hermes_rewards.sql');
  const base = await read('supabase/migrations/20261205120000_agent_catalog_hermes_rewards.sql');
  const edge = await read('supabase/functions/agent-workbench/index.ts');
  assert.match(base, /program_enabled boolean not null default false/);
  assert.match(base, /max_receipts_per_device_daily integer not null default 50/);
  assert.match(base, /max_compute_units_per_device_daily integer not null default 1000/);
  assert.match(sql, /pfo_per_compute_unit = coalesce\(pfo_per_compute_unit, 1\)/);
  assert.match(sql, /minimum_tasks_for_three_months = coalesce\(minimum_tasks_for_three_months, 100\)/);
  assert.match(sql, /and program_enabled = false and approved_by is null/);
  assert.match(sql, /create table if not exists public\.hermes_runtime_attestations/);
  assert.match(sql, /verification_status text not null check \(verification_status in \('verified','rejected'\)\)/);
  assert.match(sql, /EXTERNAL_ATTESTATION_REQUIRED/);
  assert.match(sql, /v_attestation\.verified_compute_units > v_receipt\.compute_units/);
  assert.match(sql, /v_award := v_attestation\.verified_compute_units::bigint \* v_policy\.pfo_per_compute_unit/);
  assert.match(sql, /a\.task_verified = true/);
  assert.match(sql, /v_verified_tasks >= v_policy\.minimum_tasks_for_three_months/);
  assert.match(sql, /make_interval\(months => v_policy\.subscription_months\)/);
  assert.match(edge, /async function hermesRewardsStatus/);
  assert.match(edge, /case "hermes_rewards_status":/);
});

test('the user interface exposes both price modes and only displays independent Hermes progress', async () => {
  const market = await read('components/AgentMarketplacePanel.tsx');
  const cloud = await read('components/CloudAgentView.tsx');
  assert.match(market, /pricingMode, pricePfos, creatorSharePercent/);
  assert.match(market, /Algorithmic price|algorithmicPricing/);
  assert.match(market, /Effective price is auto-capped at 115%/);
  assert.match(market, /pfo_accrued_earnings/);
  assert.match(market, /formatPfos\(allocation\.creatorPfos\)/);
  assert.doesNotMatch(market, /formatScaledFpo|creator_fpo_earnings|claimablePfo/);
  assert.match(cloud, /hermes_rewards_status/);
  assert.match(cloud, /independent attestor/i);
  assert.match(cloud, /Disabled pending approval/);
});


test('each Hermes award writes a positive, idempotent PFO delta to the economy ledger before balance credit', async () => {
  const sql = await read('supabase/migrations/20261206130000_hermes_compute_reward_economy_ledger.sql');
  const insert = sql.indexOf('insert into public.pi_economy_ledger');
  const wallet = sql.indexOf('update public.user_wallets', insert);
  assert.ok(insert >= 0 && wallet > insert, 'ledger row must be inserted before the wallet balance is credited');
  assert.match(sql, /'hermes_compute_reward'/);
  assert.match(sql, /idempotency_key, pfos_delta, metadata/);
  assert.match(sql, /p_receipt_id,/);
  assert.match(sql, /v_award,/);
  assert.match(sql, /on conflict \(pi_uid, idempotency_key\) do nothing/);
  assert.match(sql, /HERMES_ECONOMY_LEDGER_KEY_CONFLICT/);
  assert.match(sql, /'attestation_provider', v_attestation\.provider_id/);
  assert.match(sql, /'attestation_digest', v_attestation\.attestation_digest/);
});


test('Hermes partial task progress earns only unique attested segments and never counts as a completed task', async () => {
  const sql = await read('supabase/migrations/20261206130000_hermes_compute_reward_economy_ledger.sql');
  const edge = await read('supabase/functions/agent-workbench/index.ts');
  const record = sql.slice(sql.indexOf('create or replace function public.record_hermes_runtime_receipt'),
    sql.indexOf('create or replace function public.settle_hermes_attested_receipt'));
  const settle = sql.slice(sql.indexOf('create or replace function public.settle_hermes_attested_receipt'));
  assert.match(record, /p_event_type not in \('heartbeat','task_progress','task_completed'\)/);
  assert.match(sql, /drop constraint if exists hermes_runtime_receipts_event_type_check/);
  assert.match(sql, /event_type in \('heartbeat','task_progress','task_completed'\)/);
  assert.match(record, /p_event_type in \('task_progress','task_completed'\) and p_compute_units = 0/);
  assert.match(sql, /hermes_work_segment_reference_unique/);
  assert.match(sql, /hermes_completed_task_reference_unique/);
  assert.match(settle, /v_receipt\.event_type in \('task_progress','task_completed'\)/);
  assert.match(settle, /work_segment_reference is null/);
  assert.match(settle, /PARTIAL_TASK_CANNOT_COUNT_AS_COMPLETED/);
  assert.match(settle, /count\(distinct a\.task_reference\)/);
  assert.match(settle, /r\.event_type = 'task_completed'/);
  assert.doesNotMatch(settle, /r\.event_type in \('task_progress','task_completed'\)\s+and a\.task_verified/);
  assert.match(edge, /verifiedTaskReferences/);
  assert.match(edge, /const taskCount = verifiedTaskReferences\.size/);
});
