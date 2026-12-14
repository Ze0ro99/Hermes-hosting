import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const workflow = await readFile(new URL('../.github/workflows/vercel-prebuilt-deploy.yml', import.meta.url), 'utf8');
const vercelConfig = JSON.parse(await readFile(new URL('../vercel.json', import.meta.url), 'utf8'));

test('prebuilt production deploy validates exact Mainnet SHA and fetches parent for path gating', () => {
  assert.match(workflow, /TARGET_REF="main"/);
  assert.match(workflow, /git fetch --no-tags --depth=2 origin "refs\/heads\/\$\{TARGET_REF\}"/);
  assert.match(workflow, /ACTUAL_SHA=.*TARGET_SHA/s);
  assert.match(workflow, /git diff --name-only "\$\{TARGET_SHA\}\^" "\$\{TARGET_SHA\}"/);
});

test('normal CI workflow-run deployments skip docs, tests, and workflow-only changes', () => {
  assert.match(workflow, /\*\.md\|docs\/\*\|tests\/\*\|\.github\/workflows\/\*\|AGENTS\.md/);
  assert.match(workflow, /Skipping Vercel deployment for docs\/test\/workflow-only commit/);
  assert.match(workflow, /vercel\.json\)/);
});

test('manual production retries force deployment only after exact successful Mainnet CI validation', () => {
  assert.match(workflow, /workflow_run:\s+workflows:/);
  assert.match(workflow, /GITHUB_EVENT_NAME.*workflow_dispatch/s);
  assert.ok(workflow.includes('Waiting for exact Mainnet CI'));
  assert.ok(workflow.includes('Production deploy blocked: exact Mainnet CI completed'));
  assert.match(workflow, /vercel deploy --prebuilt --prod/);
  assert.doesNotMatch(workflow, /^  schedule:/m);
});


test('Vercel Git-linked deployments are disabled while CLI prebuilt deploy remains configured', () => {
  assert.equal(vercelConfig.git?.deploymentEnabled, false);
  assert.match(workflow, /vercel deploy --prebuilt --prod/);
});

test('automatic pull request Preview is restricted to this same-repository branch and waits for exact-head CI', () => {
  assert.match(workflow, /^  pull_request:\s+branches:\s+- main/m);
  assert.ok(workflow.includes("github.event.pull_request.head.repo.full_name == github.repository"));
  assert.ok(workflow.includes("github.head_ref == 'feat/mainnet-dynamic-fee-preview-checkout'"));
  assert.ok(workflow.includes("github.head_ref == 'feat/temporal-risk-and-workspace-economics'"));
  assert.ok(workflow.includes("github.head_ref == 'feat/cyber-defense-layered-playbooks'"));
  assert.ok(workflow.includes("github.head_ref == 'feat/pi-mainnet-network-insights'"));
  assert.ok(workflow.includes("github.head_ref == 'feat/workspace-plan-economics'"));
  assert.ok(workflow.includes("github.head_ref == 'feat/pfo-governance-pq-activation'"));
  assert.ok(workflow.includes("github.head_ref == 'feat/pfo-workspace-economics-panel'"));
  assert.ok(workflow.includes("github.head_ref == 'chore/release-2.0.18'"));
  assert.ok(workflow.includes("github.head_ref == 'fix/pi-mainnet-data-cache-staleness'"));
  assert.ok(workflow.includes("PULL_REQUEST_HEAD_SHA: ${{ github.event.pull_request.head.sha }}"));
  assert.ok(workflow.includes("PULL_REQUEST_HEAD_REF: ${{ github.event.pull_request.head.ref }}"));
  assert.ok(workflow.includes('DEPLOYMENT_TARGET="preview"'));
  assert.ok(workflow.includes('for attempt in $(seq 1 60); do'));
  assert.ok(workflow.includes('Waiting for exact-head Mainnet CI'));
  assert.ok(workflow.includes('Preview blocked: exact-head Mainnet CI completed'));
});

test('main production deployment is triggered by successful CI completion, not duplicate push or scheduled builds', () => {
  assert.match(workflow, /^  workflow_run:\s+workflows:/m);
  assert.doesNotMatch(workflow, /^  push:/m);
  assert.doesNotMatch(workflow, /^  schedule:/m);
  assert.ok(!workflow.includes("      - '**'"));
  assert.ok(!workflow.includes("github.event_name == 'push' && github.ref_name != 'main'"));
  assert.ok(workflow.includes("github.event_name == 'workflow_dispatch' && inputs.deployment_target == 'preview'"));
  assert.ok(workflow.includes("this exact branch commit has no successful pull-request CI run"));
  assert.ok(workflow.includes("REQUESTED_TARGET: ${{ github.event_name == 'pull_request' && 'preview' || inputs.deployment_target || 'production' }}"));
});

test('Preview runs coalesce by branch ref and cancel superseded Preview jobs only', () => {
  assert.ok(workflow.includes("format('foresight-mainnet-preview-{0}', github.head_ref)"));
  assert.ok(workflow.includes("format('foresight-mainnet-preview-{0}', github.ref_name)"));
  assert.ok(workflow.includes("cancel-in-progress: ${{ github.event_name == 'pull_request' || (github.event_name == 'workflow_dispatch' && inputs.deployment_target == 'preview') }}"));
  assert.ok(workflow.includes("'foresight-mainnet-production-deploy'"));
  assert.ok(!workflow.includes("format('foresight-mainnet-preview-{0}', github.sha)"));
});

test('manual Preview deploy validates the exact pull-request CI SHA and uses preview environment only', () => {
  assert.match(workflow, /deployment_target:/);
  assert.match(workflow, /event=pull_request/);
  assert.match(workflow, /this exact branch commit has no successful pull-request CI run/);
  assert.ok(workflow.includes('vercel pull --yes --environment="${DEPLOYMENT_ENVIRONMENT}"'));
  assert.ok(workflow.includes('vercel build --prod --token="${VERCEL_TOKEN}"'));
  assert.ok(workflow.includes('vercel build --token="${VERCEL_TOKEN}"'));
  assert.match(workflow, /vercel deploy --prebuilt --token/);
  assert.match(workflow, /steps\.target\.outputs\.environment == 'production'/);
  assert.match(workflow, /Vercel deployment has no Git commit SHA metadata/);
});

test('Neural 4D Preview is allow-listed and smoke-tested behind Vercel protection without financial actions', () => {
  assert.ok(workflow.includes("github.head_ref == 'feat/neural4d-hermes-integration-20261210'"));
  assert.ok(workflow.includes('"${PULL_REQUEST_HEAD_REF}" != "feat/neural4d-hermes-integration-20261210"'));
  const start = workflow.indexOf('      - name: Smoke-test staged Preview through Vercel protection (read-only)');
  const end = workflow.indexOf('      - name: Smoke-test staged Production deployment before promotion', start);
  assert.ok(start >= 0 && end > start);
  const smoke = workflow.slice(start, end);
  assert.ok(smoke.includes('/portals/command-center'));
  assert.ok(smoke.includes('4D Neural Engine'));
  assert.ok(smoke.includes('/api/pi/feature-readiness'));
  assert.ok(smoke.includes('/api/pi/mainnet-heartbeat'));
  assert.ok(smoke.includes('read_only_simulation'));
  assert.ok(smoke.includes('simulation_only'));
  assert.ok(smoke.includes("transfers: 'disabled'"));
  assert.ok(!smoke.includes('/api/news'));
  assert.ok(!smoke.includes('payment-intent'));
});
