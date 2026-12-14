import { readFileSync } from 'node:fs';
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildPortalExportBody,
  loadPortalWorkstreams,
  resolvePortalWorkstream,
  validatePortalChangeSet,
} from '../scripts/portal-workstream.mjs';

const registry = loadPortalWorkstreams();

test('registry defines nine unique portal branches and scoped module directories', () => {
  assert.equal(registry.portals.length, 9);
  assert.equal(new Set(registry.portals.map((portal) => portal.id)).size, 9);
  assert.equal(new Set(registry.portals.map((portal) => portal.branch)).size, 9);
  assert.equal(new Set(registry.portals.map((portal) => portal.modulePath)).size, 9);
  for (const portal of registry.portals) {
    assert.equal(portal.branch, `portal/${portal.id}`);
    assert.ok(portal.blueprint.startsWith('docs/portal-blueprints/'));
    if (portal.sourceStatus === 'existing') {
      assert.ok(portal.sourcePaths.length > 0);
    } else {
      assert.equal(portal.sourceStatus, 'planned');
      assert.deepEqual(portal.sourcePaths, []);
    }
  }
});

test('branch resolution is strict and refuses unknown or malformed branches', () => {
  assert.equal(resolvePortalWorkstream('portal/pfo-wallet').id, 'pfo-wallet');
  assert.throws(() => resolvePortalWorkstream('feature/pfo-wallet'), /portal/);
  assert.throws(() => resolvePortalWorkstream('portal/not-registered'), /not registered/);
  assert.throws(() => resolvePortalWorkstream('portal/../main'), /portal/);
});

test('a portal may export only its own module and matching test directory', () => {
  const result = validatePortalChangeSet('portal/pfo-wallet', [
    'portals/pfo-wallet/README.md',
    'portals/pfo-wallet/portal.json',
    'tests/portals/pfo-wallet/wallet-contract.test.mjs',
  ]);
  assert.equal(result.valid, true);
  assert.deepEqual(result.unexpectedPaths, []);
});

test('cross-portal, shared-shell, payment and database files are rejected from a portal branch', () => {
  const result = validatePortalChangeSet('portal/pfo-wallet', [
    'portals/pfo-wallet/README.md',
    'components/PiPaymentButton.tsx',
    'supabase/migrations/999_mutation.sql',
    'portals/foresight-community/README.md',
  ]);
  assert.equal(result.valid, false);
  assert.deepEqual(result.unexpectedPaths, [
    'components/PiPaymentButton.tsx',
    'supabase/migrations/999_mutation.sql',
    'portals/foresight-community/README.md',
  ]);
});

test('unsafe and empty change sets are rejected', () => {
  const traversal = validatePortalChangeSet('portal/hermes-hosting', [
    'portals/hermes-hosting/../../.env',
  ]);
  assert.equal(traversal.valid, false);
  assert.deepEqual(traversal.invalidPaths, ['portals/hermes-hosting/../../.env']);

  const empty = validatePortalChangeSet('portal/foresight-intelligence', []);
  assert.equal(empty.valid, false);
  assert.match(empty.message, /No module changes/);
});

test('export PR body keeps payment authority centralized and disables automatic deployment', () => {
  const body = buildPortalExportBody(resolvePortalWorkstream('portal/pfo-agent-economy', registry));
  assert.match(body, /target: `main`/);
  assert.match(body, /Auto-merge and Production deployment are disabled/);
  assert.match(body, /PFO\/PFOs remain internal points/);
  assert.match(body, /Existing Mainnet receipts/);
});

test('community is identified as planned rather than an existing application module', () => {
  const community = registry.portals.find((portal) => portal.id === 'foresight-community');
  assert.equal(community.sourceStatus, 'planned');
  assert.deepEqual(community.sourcePaths, []);
  assert.ok(community.guardrails.some((item) => item.includes('Community chat and teams are planned work')));
});

test('the 4D observatory maps to the actual observatory component directory', () => {
  const observatory = registry.portals.find((portal) => portal.id === 'pi-neural-4d-observatory');
  assert.ok(observatory.sourcePaths.includes('components/observatory/Neural4DEngine.tsx'));
  assert.ok(observatory.sourcePaths.includes('components/observatory/PiTransactionFlowGraph.tsx'));
  assert.ok(observatory.sourcePaths.includes('components/observatory/NeuralFilamentsCanvas.tsx'));
});

test('unit test discovery includes every nested portal branch contract test', () => {
  const packageJson = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8'));
  assert.equal(packageJson.scripts.test, 'node --test tests/*.test.mjs "tests/**/*.test.mjs"');
});

test('portal branch exporter uses the repository native SHA-256 object format', () => {
  const workflow = readFileSync(new URL('../.github/workflows/portal-branch-export.yml', import.meta.url), 'utf8');
  assert.ok(workflow.includes('git init --object-format=sha256'));
  assert.ok(workflow.includes('GITHUB_REF#refs/heads/'));
  assert.ok(workflow.includes('ACTUAL_SHA'));
  assert.ok(workflow.includes('gh workflow run cloudflare-preview.yml'));
  assert.ok(!workflow.includes('actions/checkout@v4'));
});

test('portal export compares branch and main trees without requiring a merge base', () => {
  const workflow = readFileSync(new URL('../.github/workflows/portal-branch-export.yml', import.meta.url), 'utf8');
  assert.ok(workflow.includes('git diff --name-only "origin/main HEAD"'));
  assert.ok(!workflow.includes('origin/main...HEAD'));
});
