import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const migration = readFileSync(new URL('../supabase/migrations/20261205103000_pi_uid_micro_economy_ledger.sql', import.meta.url), 'utf8');

test('wallet ledger is keyed to verified Pi UID, not Supabase auth UUID', () => {
  assert.match(migration, /pi_uid text primary key/i);
  assert.doesNotMatch(migration, /references\s+auth\.users/i);
  assert.match(migration, /unique\s*\(pi_uid,\s*idempotency_key\)/i);
});

test('PFO balance and creator PFO accruals are internal, and legacy schema fields remain non-user-facing', () => {
  assert.match(migration, /pfos_balance bigint/i);
  assert.match(migration, /fpo_redeemable_earnings numeric\(30,8\)/i);
  assert.match(migration, /approved_prizes_rewards numeric\(30,8\)/i);
  assert.match(migration, /total_fpo_burned numeric\(30,8\) not null default 0 check \(total_fpo_burned = 0\)/i);
  assert.match(migration, /fpo_burn_bps integer not null default 0 check \(fpo_burn_bps = 0\)/i);
});

test('rental pricing is read from the published listing, never caller supplied', () => {
  const rental = migration.split('create or replace function public.process_marketplace_rental')[1];
  assert.ok(rental);
  const functionBody = rental.split('create or replace function public.approve_pi_fpo_reward')[0];
  assert.match(functionBody, /join public\.agent_marketplace_pfo_pricing/i);
  assert.match(functionBody, /l\.owner_pi_uid/i);
  assert.match(functionBody, /p\.price_pfos/i);
  assert.match(functionBody, /p\.creator_share_bps/i);
  assert.doesNotMatch(functionBody.slice(0, functionBody.indexOf(') returns jsonb')), /p_creator_pi_uid|p_price_pfos|p_creator_share_bps/i);
});

test('all financial RPCs are service-role only and use a safe definer search path', () => {
  const functionCount = (migration.match(/security definer\s+set search_path = ''/gi) || []).length;
  assert.ok(functionCount >= 5);
  assert.match(migration, /grant execute on function public\.process_utility_action\(text,text,bigint,uuid\) to service_role/i);
  assert.match(migration, /grant execute on function public\.process_marketplace_rental\(text,uuid,uuid\) to service_role/i);
  assert.match(migration, /revoke all on public\.user_wallets from public, anon, authenticated/i);
  assert.match(migration, /alter table public\.user_wallets enable row level security/i);
});

test('utility action and rental operations are idempotent', () => {
  assert.match(migration, /on conflict \(pi_uid, idempotency_key\) do nothing/i);
  assert.match(migration, /IDEMPOTENCY_KEY_REUSED/i);
});


test('rental entitlements are version-bound, creator-consented, and service-role claimed', () => {
  assert.match(migration, /create table if not exists public\.agent_marketplace_rental_entitlements/i);
  assert.match(migration, /listing_version integer not null/i);
  assert.match(migration, /billing_period in \('per_run','weekly','monthly'\)/i);
  assert.match(migration, /runs_remaining between 0 and 1/i);
  assert.match(migration, /third_party_rental/i);
  assert.match(migration, /permission\.status = 'granted'/i);
  assert.match(migration, /create or replace function public\.claim_agent_marketplace_rental_run/i);
  assert.match(migration, /grant execute on function public\.claim_agent_marketplace_rental_run\(text,uuid\) to service_role/i);
  assert.match(migration, /alter table public\.agent_marketplace_rental_entitlements enable row level security/i);
});

test('approved internal PFO grants are not blockchain token claims and not client-callable', () => {
  assert.match(migration, /create table if not exists public\.pi_economy_pfo_grants/i);
  assert.match(migration, /create or replace function public\.grant_approved_pfos_reward/i);
  assert.match(migration, /grant execute on function public\.grant_approved_pfos_reward\(text,bigint,text,text,text,uuid\) to service_role/i);
  assert.match(migration, /revoke all on function public\.grant_approved_pfos_reward\(text,bigint,text,text,text,uuid\) from public, anon, authenticated/i);
  assert.match(migration, /pfos_balance = pfos_balance \+ p_amount_pfos/i);
});

test('PFO listing price and creator share are preserved for every listing version', () => {
  assert.match(migration, /create table if not exists public\.agent_marketplace_pfo_pricing_history/i);
  assert.match(migration, /primary key \(listing_id, listing_version\)/i);
  assert.match(migration, /insert into public\.agent_marketplace_pfo_pricing_history/i);
  assert.match(migration, /p_price_pfos > 9007199254740991/i);
  assert.match(migration, /p_cost_pfos > 9007199254740991/i);
  assert.match(migration, /p_creator_share_bps not between 0 and 10000/i);
});


test('wallet reconciliation RPC is aggregate-only, read-only, and server-role restricted', async () => {
  const sql = readFileSync(new URL('../supabase/migrations/20261207000100_pi_economy_reconciliation_audit.sql', import.meta.url), 'utf8');
  const fn = sql.slice(
    sql.indexOf('create or replace function public.audit_pi_economy_wallet_reconciliation'),
    sql.indexOf('comment on function public.audit_pi_economy_wallet_reconciliation')
  );
  assert.match(fn, /language sql\s+stable\s+security invoker/i);
  assert.match(fn, /set search_path = ''/i);
  assert.match(fn, /full outer join ledger_totals/i);
  assert.match(fn, /sum\(pfos_delta\)/i);
  assert.match(fn, /sum\(pfo_accrued_delta\)/i);
  assert.match(fn, /'balanced'/i);
  assert.match(sql, /revoke all on function public\.audit_pi_economy_wallet_reconciliation\(\) from public, anon, authenticated/i);
  assert.match(sql, /grant execute on function public\.audit_pi_economy_wallet_reconciliation\(\) to service_role/i);
  assert.doesNotMatch(sql, /\b(insert|update|delete)\s+into\b/i);
});
