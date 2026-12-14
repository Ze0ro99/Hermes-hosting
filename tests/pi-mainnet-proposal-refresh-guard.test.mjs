import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const read = (path) => readFile(new URL(path, import.meta.url), 'utf8');

test('Pi Mainnet proposal refresh guard is private and service-role only', async () => {
  const migration = await read('../supabase/migrations/20261209150000_pi_mainnet_proposal_refresh_guard.sql');

  assert.ok(migration.includes('create table public.pi_chain_proposal_refresh_guard'));
  assert.ok(migration.includes('alter table public.pi_chain_proposal_refresh_guard enable row level security'));
  assert.ok(migration.includes('revoke all on public.pi_chain_proposal_refresh_guard from public, anon, authenticated'));
  assert.ok(migration.includes('grant all on public.pi_chain_proposal_refresh_guard to service_role'));
  assert.ok(migration.includes('security definer'));
  assert.ok(migration.includes('least(greatest(coalesce(p_min_interval_seconds, 900), 60), 3600)'));
  assert.ok(migration.includes('return found;'));
  assert.ok(!/grant\s+execute[^;]*\bto\s+(public|anon|authenticated)\b/i.test(migration));
});

test('Pi Mainnet indexer throttles optional proposal aggregation outside the indexing transaction', async () => {
  const indexer = await read('../supabase/functions/pi-mainnet-indexer/index.ts');
  const acquire = indexer.indexOf('"acquire_pi_mainnet_proposal_refresh"');
  const generate = indexer.indexOf('"generate_pi_mainnet_draft_proposals"');

  assert.ok(acquire >= 0, 'the indexer must acquire the independent proposal-refresh guard');
  assert.ok(generate > acquire, 'proposal aggregation must run only after guard acquisition');
  assert.ok(indexer.includes('p_min_interval_seconds: 900'));
  assert.ok(indexer.includes('draftProposalRefresh'));
  assert.ok(indexer.includes('draftProposalRefresh = "failed"'));
  assert.ok(indexer.includes('draftProposalRefresh = "unavailable"'));
  assert.ok(indexer.includes('The separate guard transaction remains committed'));
});
