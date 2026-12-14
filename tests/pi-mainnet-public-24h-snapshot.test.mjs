import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const route = readFileSync(new URL('../app/api/pi/mainnet-activity/route.ts', import.meta.url), 'utf8');
const migration = readFileSync(
  new URL('../supabase/migrations/20261213020000_pi_mainnet_public_24h_snapshot.sql', import.meta.url),
  'utf8',
);
const hardeningMigration = readFileSync(
  new URL('../supabase/migrations/20261213023021_pi_mainnet_snapshot_private_api_schema.sql', import.meta.url),
  'utf8',
);

test('public 24-hour overview is materialized once instead of rescanning the chain for each API request', () => {
  assert.match(migration, /create materialized view public\.pi_chain_public_24h_overview_snapshot/i);
  assert.match(migration, /with data/i);
  assert.match(migration, /where created_at >= now\(\) - interval '24 hours'/i);
  assert.match(migration, /transaction_successful = true/i);
  assert.match(migration, /create unique index[\s\S]*?\(network\)/i);
});

test('initial concurrent refresh is scheduled every five minutes without blocking overview readers', () => {
  assert.match(migration, /cron\.schedule\([\s\S]*?'pi-mainnet-public-24h-overview-refresh'[\s\S]*?'\*\/5 \* \* \* \*'/i);
  assert.match(migration, /refresh materialized view concurrently public\.pi_chain_public_24h_overview_snapshot/i);
  assert.match(migration, /cron\.unschedule\(existing_job_id\)/i);
});

test('raw snapshot is moved outside exposed public schema and the public wrapper remains invoker-secure', () => {
  assert.match(hardeningMigration, /alter materialized view public\.pi_chain_public_24h_overview_snapshot[\s\S]*?set schema pi_internal/i);
  assert.match(hardeningMigration, /grant usage on schema pi_internal to anon, authenticated, service_role/i);
  assert.match(hardeningMigration, /grant select on table pi_internal\.pi_chain_public_24h_overview_snapshot[\s\S]*?to anon, authenticated, service_role/i);
  assert.match(hardeningMigration, /alter view public\.pi_chain_public_24h_overview[\s\S]*?set \(security_invoker = true\)/i);
  assert.match(hardeningMigration, /revoke all on table public\.pi_chain_public_24h_overview[\s\S]*?from public, anon, authenticated, service_role/i);
  assert.match(hardeningMigration, /grant select on table public\.pi_chain_public_24h_overview[\s\S]*?to anon, authenticated, service_role/i);
  assert.match(hardeningMigration, /refresh materialized view concurrently pi_internal\.pi_chain_public_24h_overview_snapshot/i);
  assert.doesNotMatch(hardeningMigration, /security_invoker\s*=\s*false/i);
  assert.doesNotMatch(hardeningMigration, /grant select on table public\.pi_chain_public_24h_overview_snapshot to anon/i);
});

test('Mainnet activity API reads only the public aggregate view, never the internal snapshot', () => {
  assert.match(route, /networkOverview: 'pi_chain_public_24h_overview/);
  assert.doesNotMatch(route, /pi_internal|pi_chain_public_24h_overview_snapshot/);
});

test('snapshot migrations do not mutate chain or economy ledgers', () => {
  for (const source of [migration, hardeningMigration]) {
    assert.doesNotMatch(source, /^\s*(insert|update|delete|truncate|drop)\s+into?\s+public\.(pi_chain_|pi_economy_|agent_marketplace_)/im);
    assert.doesNotMatch(source, /wallet_sign|send_transaction|pfo_grant/i);
  }
});

test('Mainnet activity API requests and returns the snapshot freshness marker', () => {
  assert.match(route, /snapshot_refreshed_at_utc/);
  assert.match(route, /overview_snapshot_refreshed_at_utc/);
});
