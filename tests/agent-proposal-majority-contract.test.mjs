import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const migration = readFileSync(new URL('../supabase/migrations/20261208170000_agent_proposal_quorum_four.sql', import.meta.url), 'utf8');
const edge = readFileSync(new URL('../supabase/functions/agent-workbench/index.ts', import.meta.url), 'utf8');
const panel = readFileSync(new URL('../components/AgentMarketplacePanel.tsx', import.meta.url), 'utf8');

test('governance gate serializes votes and requires four distinct voters', () => {
  assert.match(migration, /for update/i);
  assert.match(migration, /v_minimum_participants constant integer := 4/i);
  assert.match(migration, /on conflict \(proposal_id, owner_pi_uid\) do nothing/i);
  assert.match(migration, /v_total >= v_minimum_participants/i);
});

test('only strict majority changes proposal status and ties remain open', () => {
  assert.match(migration, /v_votes_for > v_votes_against then\s+v_status := 'approved'/i);
  assert.match(migration, /v_votes_against > v_votes_for then\s+v_status := 'rejected'/i);
  assert.match(migration, /tie_deferred_open_for_further_votes/i);
  assert.match(migration, /executionState', 'not_executed'/i);
});

test('edge function uses the atomic database RPC, never direct client-side status updates', () => {
  const start = edge.indexOf('async function castVote(');
  const end = edge.indexOf('async function createSubscriptionPreview', start);
  const body = edge.slice(start, end);
  assert.match(body, /admin\.rpc\("cast_agent_proposal_vote"/);
  assert.doesNotMatch(body, /from\("agent_proposal_votes"\)\.insert/);
});


test('rejected proposals can be revised as new proposals without mutating the original ballot', () => {
  assert.match(panel, /function reProposeProposal\(proposal: Proposal\)/);
  assert.match(panel, /proposal\.status === 'rejected'[\s\S]*?reProposeProposal\(proposal\)/);
  assert.match(panel, /Revised version of proposal /);
  assert.match(panel, /proposal\.id/);
  assert.match(panel, /create_proposal/);
  assert.doesNotMatch(panel.slice(panel.indexOf('function reProposeProposal'), panel.indexOf('async function submitProposal')), /update\(|delete\(|voteProposal\(/);
});

test('majority approval exposes owner, security, staging and release gates but never executes work', () => {
  assert.match(panel, /proposal\.status === 'approved'[\s\S]*?approvedNotExecuted/);
  for (const key of ['ownerReview','securityReview','stagingValidation','releaseApproval']) {
    assert.match(panel, new RegExp(key));
  }
  assert.match(edge, /execution_state: "not_executed"/);
  assert.match(migration, /'not_executed'/i);
});

test('governance release-stage guidance is translated across all five interface locales', () => {
  const governance = panel.slice(panel.indexOf('const GOVERNANCE_COPY'), panel.indexOf('function governanceText'));
  for (const locale of ['en','ar','fr','id','vi']) {
    const match = governance.match(new RegExp('^  ' + locale + ': \\{([^\\n]*)', 'm'));
    assert.ok(match, 'Missing locale ' + locale);
    const section = match[1];
    for (const key of ['repropose','approvedNotExecuted','ownerReview','securityReview','stagingValidation','releaseApproval']) {
      assert.match(section, new RegExp(key + ':'));
    }
  }
});
