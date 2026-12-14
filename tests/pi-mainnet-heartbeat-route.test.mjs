import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const route = readFileSync(new URL('../app/api/pi/mainnet-heartbeat/route.ts', import.meta.url), 'utf8');

test('Pi heartbeat reads only the latest ledger and the small indexer-status view', () => {
  assert.match(route, /pi_chain_ledgers\?select=sequence,closed_at,protocol_version&order=sequence\.desc&limit=1/);
  assert.match(route, /pi_chain_indexer_status\?select=resource,sync_status,last_synced_at/);
  assert.match(route, /data: \{ overview, windows: \[\], indexer: indexerRows \}/);
  assert.match(route, /deferred: \['activity_windows'\]/);
  assert.match(route, /Number\.isSafeInteger\(ledgerSequence\) && ledgerSequence > 0/);
  assert.match(route, /hasValidIndexerRows/);
  assert.match(route, /requiredIndexerResources = \['operations', 'transactions'\]/);
  assert.match(route, /hasRequiredIndexerRows/);
  assert.match(route, /resourceSyncAges\.every\(\(age\) => age !== null && age >= -30 && age <= 180\)/);
  assert.doesNotMatch(route, /pi_chain_network_overview|pi_chain_activity_windows|pi_chain_recent_activity|pi_chain_operations|transaction_hash|from_account|to_account/);
});

test('Pi heartbeat endpoint is read-only, uncached and bounded', () => {
  assert.match(route, /dynamic = 'force-dynamic'/);
  assert.match(route, /cache: 'no-store'/);
  assert.match(route, /Cache-Control': 'no-store'/);
  assert.match(route, /AbortSignal\.timeout\(5000\)/);
  assert.match(route, /Promise\.allSettled/);
  assert.doesNotMatch(route, /\.insert\(|\.update\(|\.delete\(|\.rpc\(/);
});
