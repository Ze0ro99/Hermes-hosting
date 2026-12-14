import assert from 'node:assert/strict';
import test from 'node:test';
import {
  AGENT_BUNDLE_FORMAT,
  createAgentBundle,
  parseAgentBundle,
} from '../lib/agent-bundle.mjs';

const agent = {
  id: 'user-owned-id-is-not-exported',
  template_key: 'news-source-verifier',
  name: 'News verifier',
  mission: 'Compare the claim with reliable public sources and preserve uncertainty.',
  status: 'active',
};

test('exports only the portable reviewed agent profile, not owner IDs or execution data', () => {
  const bundle = createAgentBundle({
    ...agent,
    owner_pi_uid: 'must-not-export',
    execution_mode: 'arbitrary-code',
    secret: 'must-not-export',
  }, '2026-12-06T00:00:00.000Z');

  assert.equal(bundle.format, AGENT_BUNDLE_FORMAT);
  assert.equal(bundle.agent.templateKey, 'news-source-verifier');
  assert.equal(bundle.agent.name, 'News verifier');
  assert.equal('owner_pi_uid' in bundle, false);
  assert.equal('execution_mode' in bundle, false);
  assert.equal('secret' in bundle.agent, false);
  assert.deepEqual(parseAgentBundle(JSON.stringify(bundle)), {
    templateKey: 'news-source-verifier',
    name: 'News verifier',
    mission: agent.mission,
  });
});

test('rejects non-active exports and oversized, wrong-version, or executable bundles', () => {
  assert.throws(() => createAgentBundle({ ...agent, status: 'paused' }), /active/i);
  const bundle = createAgentBundle(agent);
  assert.throws(() => parseAgentBundle(JSON.stringify(bundle) + ' '.repeat(70_000)), /64 KB/i);
  assert.throws(() => parseAgentBundle({ ...bundle, schemaVersion: 99 }), /format or version/i);
  assert.throws(() => parseAgentBundle({ ...bundle, agent: { ...bundle.agent, script: 'fetch secrets' } }), /unsupported agent fields/i);
  assert.throws(() => parseAgentBundle({ ...bundle, extra: 'not allowed' }), /unsupported top-level fields/i);
});

test('rejects unknown or malformed template identifiers and mission boundaries', () => {
  const bundle = createAgentBundle(agent);
  assert.throws(() => parseAgentBundle({ ...bundle, agent: { ...bundle.agent, templateKey: '../../api' } }), /template key/i);
  assert.throws(() => parseAgentBundle({ ...bundle, agent: { ...bundle.agent, mission: 'tiny' } }), /missions/i);
  assert.throws(() => parseAgentBundle({ ...bundle, exportedAtUtc: 'invalid' }), /timestamp/i);
});
