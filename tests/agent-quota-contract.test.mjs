import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const edge = await readFile(new URL('../supabase/functions/agent-workbench/index.ts', import.meta.url), 'utf8');
const ui = await readFile(new URL('../components/AgentMarketplacePanel.tsx', import.meta.url), 'utf8');
const migration = await readFile(new URL('../supabase/migrations/20261212084500_expanded_subscriber_agent_quotas.sql', import.meta.url), 'utf8');

test('subscriber workbench quotas are consistently 100 runs per 24-hour account window and 50 saved profiles', () => {
  assert.match(edge, /MAX_AGENT_RUNS_PER_24H = 100/);
  assert.match(edge, /MAX_SAVED_AGENTS_PER_SUBSCRIBER = 50/);
  assert.match(migration, /daily_count <= 100/);
  assert.match(migration, /daily_count < 100/);
  assert.match(ui, /dailyRuns\.limit/);
  assert.match(ui, /savedAgents\.limit/);
});

test('database run limiter retains atomic cooldown and service-role-only execution', () => {
  assert.match(migration, /security invoker/i);
  assert.match(migration, /set search_path = ''/i);
  assert.match(migration, /interval '10 seconds'/i);
  assert.match(migration, /interval '24 hours'/i);
  assert.match(migration, /revoke all on function public\.claim_agent_run_slot\(text\) from public, anon, authenticated/i);
  assert.match(migration, /grant execute on function public\.claim_agent_run_slot\(text\) to service_role/i);
});

test('agent actions remain behind the server-verified entitlement check', () => {
  const gate = edge.indexOf('const premiumAccess = await checkPremiumEntitlement(admin, user.uid)');
  const dispatch = edge.indexOf('const action = cleanText(body.action, 40)');
  assert.ok(gate >= 0 && dispatch > gate);
  assert.match(edge, /premiumAccess\.status === "ledger_unavailable"/);
  assert.match(edge, /if \(!premiumAccess\.active\)/);
});

test('the public agent catalogue UI includes every approved Mainnet read-only prototype and no unapproved market-risk template', () => {
  for (const key of [
    'cyber-threat-watch',
    'global-disaster-watch',
    'news-source-verifier',
    'public-health-watch',
    'space-anomaly-observer',
    'financial-distress-watch',
    'global-news-trend-watch',
    'source-freshness-auditor',
  ]) {
    assert.ok(ui.includes("'" + key + "'"), key + ' manifest is missing');
  }
  assert.equal(ui.includes("'market-risk-monitor'"), false);
  assert.match(ui, /!item\.requires_external_credentials/);
  assert.match(ui, /item\.mainnet_enabled === true/);
});
