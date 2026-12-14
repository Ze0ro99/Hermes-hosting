import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const route = readFileSync(new URL('../app/api/pi/mainnet-activity/route.ts', import.meta.url), 'utf8');
const publicOverviewMigration = readFileSync(new URL('../supabase/migrations/20261212130000_pi_mainnet_public_24h_overview.sql', import.meta.url), 'utf8');

test('fresh indexer status bypasses the data cache while aggregate totals use a five-minute cache', () => {
  assert.match(route, /cacheSeconds === null[\s\S]*?cache: 'no-store'/);
  assert.match(route, /AGGREGATE_CACHE_TTL_SECONDS = 300/);
  assert.match(route, /next:\s*\{\s*revalidate:\s*cacheSeconds/);
  assert.match(route, /Vercel-CDN-Cache-Control/);
  assert.doesNotMatch(route, /export const dynamic = 'force-dynamic'/);
  assert.doesNotMatch(route, /export const revalidate = 0/);
  assert.match(route, /Cache-Control': sharedCacheControl/);
});

test('observatory response discloses source freshness separately from response time', () => {
  assert.match(route, /buildPiMainnetDataFreshness\(indexerRows\)/);
  assert.match(route, /dataFreshness,/);
  assert.match(route, /fetchedAtUtc: generatedAtUtc/);
});

test('missing public Supabase configuration remains non-cacheable', () => {
  assert.match(route, /NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY/);
  assert.match(route, /status: 'unconfigured'[\s\S]*?Cache-Control': 'no-store'/);
});

test('only verified receipt provenance uses the server-only Supabase key', () => {
  assert.match(route, /const serverKey = getSupabaseServerKey\(\)/);
  assert.match(route, /getSupabaseServerHeaders\(serverKey\)/);
  assert.match(route, /name === 'verifiedAppReceipts' \? serverHeaders : publicHeaders/);
  assert.match(route, /SUPABASE_SERVER_CREDENTIALS_UNAVAILABLE/);
});

test('observatory reads a bounded 24-hour overview while keeping expensive short windows deferred', () => {
  assert.match(route, /const results = await Promise\.allSettled\(names\.map/);
  for (const name of ['ledger', 'networkOverview', 'recent', 'flow', 'indexer']) {
    assert.match(route, new RegExp('\\b' + name + ':'));
  }
  assert.match(route, /networkOverview: 'pi_chain_public_24h_overview/);
  assert.doesNotMatch(route, /pi_chain_proposals|proposals:/);
  assert.match(route, /toPublicPiMainnetNetworkInsights/);
  assert.doesNotMatch(route, /pi_chain_activity_windows/);
  assert.match(route, /windows: \[\]/);
  assert.match(route, /const DEFERRED_DATASETS = \['activity_windows'\]/);
  assert.match(route, /transactions_24h: aggregate\?\.transactions_24h \?\? null/);
  assert.match(route, /operations_24h: aggregate\?\.operations_24h \?\? null/);
  assert.match(route, /native_payment_volume_24h: aggregate\?\.native_payment_volume_24h \?\? null/);
});

test('public overview migration limits the invoker view to already-public chain tables', () => {
  assert.match(publicOverviewMigration, /create or replace view public\.pi_chain_public_24h_overview/);
  assert.match(publicOverviewMigration, /with \(security_invoker = true\)/);
  for (const table of ['pi_chain_transactions', 'pi_chain_operations', 'pi_chain_ledgers']) {
    assert.match(publicOverviewMigration, new RegExp('public\\.' + table));
  }
  assert.doesNotMatch(publicOverviewMigration, /from public\.pi_chain_sync_state/i);
  assert.match(publicOverviewMigration, /revoke all on table public\.pi_chain_public_24h_overview from public, anon, authenticated, service_role/);
  assert.match(publicOverviewMigration, /grant select on table public\.pi_chain_public_24h_overview to anon, authenticated, service_role/);
});
