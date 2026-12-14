import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const migration = readFileSync(
  new URL('../supabase/migrations/20261208103000_optimize_pi_mainnet_analytics_views.sql', import.meta.url),
  'utf8',
);

test('Pi Mainnet analytics views retain invoker security', () => {
  const viewDeclarations = migration.match(/create or replace view public\.pi_chain_(?:network_overview|activity_windows)[\s\S]*?with \(security_invoker = true\)/gi) ?? [];
  assert.equal(viewDeclarations.length, 2, 'both public analytics views must remain SECURITY INVOKER');
});

test('rolling windows use bounded per-account last-seen rollups', () => {
  assert.match(migration, /where o\.transaction_successful = true[\s\S]*?o\.created_at >= b\.captured_at - interval '24 hours'/i);
  assert.match(migration, /sender_last_seen as \([\s\S]*?max\(o\.created_at\) as last_seen[\s\S]*?group by coalesce\(o\.from_account, o\.source_account\)/i);
  assert.match(migration, /receiver_last_seen as \([\s\S]*?max\(o\.created_at\) as last_seen[\s\S]*?group by o\.to_account/i);
  assert.doesNotMatch(
    migration,
    /with windows\(window_key, window_interval\)[\s\S]*?left join public\.pi_chain_operations/i,
    'do not re-expand all operations by joining them to every time window',
  );
});

test('analytics output contract keeps the 15m, 1h and 24h window metrics', () => {
  for (const field of [
    'operation_count',
    'payment_count',
    'claimable_created_count',
    'claimable_claimed_count',
    'native_payment_volume',
    'unique_senders',
    'unique_receivers',
    'last_activity_at',
  ]) {
    assert.match(migration, new RegExp('\\b' + field + '\\b', 'i'));
  }
  for (const window of ['15m', '1h', '24h']) {
    assert.match(migration, new RegExp("'" + window + "'::text"));
  }
});

test('network overview preserves Mainnet status and 24-hour rollup fields', () => {
  for (const field of [
    'latest_ledger_sequence',
    'protocol_version',
    'transactions_24h',
    'successful_transactions_24h',
    'operations_24h',
    'native_payment_volume_24h',
    'latest_indexed_activity_at',
    'indexer_last_synced_at',
    'healthy_resources',
    'total_resources',
  ]) {
    assert.match(migration, new RegExp('\\b' + field + '\\b', 'i'));
  }
  assert.match(migration, /'Pi Mainnet'::text as network/i);
});
