import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const migration = readFileSync(
  new URL('../supabase/migrations/20261209170000_pi_mainnet_analytics_bounded_scans.sql', import.meta.url),
  'utf8',
);

const networkView = migration
  .split('create or replace view public.pi_chain_network_overview')[1]
  .split('create or replace view public.pi_chain_activity_windows')[0];

const activityView = migration
  .split('create or replace view public.pi_chain_activity_windows')[1];

test('Pi Mainnet analytics views keep SECURITY INVOKER', () => {
  assert.match(networkView, /with \(security_invoker = true\)/i);
  assert.match(activityView, /with \(security_invoker = true\)/i);
});

test('network overview bounds the operation aggregate to successful 24-hour rows', () => {
  const opStats = networkView
    .split('op_stats as (')[1]
    .split('latest_activity as (')[0];

  assert.match(opStats, /where transaction_successful = true/i);
  assert.match(opStats, /created_at >= now\(\) - interval '24 hours'/i);
  const executableOpStats = opStats.replace(/--.*$/gm, '');
  assert.doesNotMatch(executableOpStats, /max\\s*\\(\\s*created_at\\s*\\)/i);
});

test('network overview isolates latest activity as an index-friendly top-one lookup', () => {
  const latestActivity = networkView
    .split('latest_activity as (')[1]
    .split('sync_stats as (')[0];

  assert.match(latestActivity, /order by created_at desc\s+limit 1/i);
  assert.match(networkView, /a\.created_at as latest_indexed_activity_at/i);
});

test('activity windows read the successful 24-hour slice once and reuse it', () => {
  assert.match(activityView, /operations_24h as materialized/i);
  assert.match(activityView, /where o\.transaction_successful = true/i);
  assert.match(activityView, /o\.created_at >= b\.captured_at - interval '24 hours'/i);

  const reusedReads = activityView.match(/from operations_24h\s+o/gi) ?? [];
  assert.equal(reusedReads.length, 3, 'metrics, sender rollup and receiver rollup reuse the same materialized slice');
});

test('activity window response keeps its public 15m, 1h and 24h contract', () => {
  for (const value of [
    "'15m'::text",
    "'1h'::text",
    "'24h'::text",
    'operation_count',
    'payment_count',
    'claimable_created_count',
    'claimable_claimed_count',
    'native_payment_volume',
    'unique_senders',
    'unique_receivers',
    'last_activity_at',
  ]) {
    assert.ok(activityView.includes(value), 'missing public response contract: ' + value);
  }
  assert.match(activityView, /as v\([\s\S]*window_key[\s\S]*window_started_at[\s\S]*operation_count[\s\S]*payment_count[\s\S]*claimable_created_count[\s\S]*claimable_claimed_count[\s\S]*native_payment_volume[\s\S]*unique_senders[\s\S]*unique_receivers[\s\S]*last_activity_at/i);
});
