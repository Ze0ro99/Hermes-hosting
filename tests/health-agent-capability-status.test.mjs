import assert from 'node:assert/strict';
import test from 'node:test';
import { readFile } from 'node:fs/promises';

const healthRoute = await readFile(new URL('../app/api/health/route.ts', import.meta.url), 'utf8');

test('health endpoint reports the deployed read-only agent workbench accurately', () => {
  assert.match(healthRoute, /agents:\s*'user_triggered_read_only_simulation'/);
  assert.match(healthRoute, /agentExecution:\s*'simulation'/);
  assert.match(healthRoute, /agentExternalActions:\s*'disabled'/);
  assert.match(healthRoute, /agentWalletSigning:\s*'disabled'/);
  assert.doesNotMatch(healthRoute, /agents:\s*'preview_only'/);
});

test('health endpoint keeps financial execution capabilities disabled', () => {
  assert.match(healthRoute, /smartContracts:\s*'draft_only'/);
  assert.match(healthRoute, /a2u:\s*'disabled'/);
  assert.match(healthRoute, /transfers:\s*'disabled'/);
  assert.match(healthRoute, /x402Settlement:\s*'disabled'/);
  assert.match(healthRoute, /signingScope:\s*'server_side_a2u_only'/);
});
