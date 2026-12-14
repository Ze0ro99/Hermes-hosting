import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const edge = readFileSync(new URL('../supabase/functions/agent-workbench/index.ts', import.meta.url), 'utf8');
const runAgent = edge.split('async function runAgent(')[1]?.split('\nasync function createProposal(')[0] || '';

test('rented agent runs require an active entitlement bound to the Pi UID and listing version', () => {
  assert.ok(runAgent.length > 0);
  assert.match(runAgent, /agent_marketplace_rental_entitlements/);
  assert.match(runAgent, /renter_pi_uid", uid/);
  assert.match(runAgent, /listing_version/);
  assert.match(runAgent, /current_version/);
  assert.match(runAgent, /claim_agent_marketplace_rental_run/);
});

test('rented execution rechecks the creator third-party rental consent', () => {
  assert.match(runAgent, /creator_asset_ownership/);
  assert.match(runAgent, /creator_asset_permissions/);
  assert.match(runAgent, /third_party_rental/);
  assert.match(runAgent, /\.eq\("status", "granted"\)/);
  assert.match(runAgent, /isMainnetReadOnlyAgentTemplate/);
});

test('rented execution never reads the creator private mission or executes external actions', () => {
  const rentedBranch = runAgent.split('if (isRentalRun)')[1]?.split('} else {')[0] || '';
  assert.ok(rentedBranch.length > 0);
  assert.match(rentedBranch, /select\("id,template_key,status"\)/);
  assert.doesNotMatch(rentedBranch, /select\([^)]*mission/);
  assert.match(runAgent, /execution_mode: "simulation"/);
  assert.match(runAgent, /claim_agent_run_slot/);
});

test('active rental entitlements can be restored after the Pioneer signs in again', () => {
  assert.match(edge, /async function marketplaceMyRentals/);
  assert.match(edge, /marketplace_my_rentals/);
  assert.match(edge, /agent_marketplace_rental_entitlements/);
  assert.match(edge, /creator_pfo_earnings/);
});
