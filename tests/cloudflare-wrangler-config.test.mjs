import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

const readJson = (path) => JSON.parse(readFileSync(new URL(path, import.meta.url), 'utf8'));
const mainWorker = readJson('../wrangler.jsonc');
const backupWorker = readJson('../wrangler.mainnet-backup.jsonc');
const backupWorkflow = readFileSync(new URL('../.github/workflows/cloudflare-workers-backup.yml', import.meta.url), 'utf8');
const primaryWorkflow = readFileSync(new URL('../.github/workflows/cloudflare-workers-primary-deploy.yml', import.meta.url), 'utf8');
const vercelWorkflow = readFileSync(new URL('../.github/workflows/vercel-prebuilt-deploy.yml', import.meta.url), 'utf8');
const ciWorkflow = readFileSync(new URL('../.github/workflows/ci.yml', import.meta.url), 'utf8');
const previewWorkflow = readFileSync(new URL('../.github/workflows/cloudflare-preview.yml', import.meta.url), 'utf8');

test('main Cloudflare Worker has the expected identity and Preview configuration', () => {
  assert.equal(mainWorker.name, 'foresight-paths-m');
  assert.equal(mainWorker.main, 'cloudflare-worker.ts');
  assert.equal(mainWorker.triggers, undefined);
  assert.equal(mainWorker.keep_vars, false, 'only committed Wrangler vars may be deployed');
  assert.equal(mainWorker.previews.vars.PI_MAINNET_APP_ENABLED, 'false');
  assert.equal(mainWorker.previews.vars.PI_NETWORK, 'Pi Testnet');
  assert.equal(mainWorker.previews.vars.PI_SANDBOX_MODE, 'true');
  assert.equal(mainWorker.previews.vars.NEXT_PUBLIC_PI_SANDBOX_MODE, 'true');
  assert.equal(mainWorker.previews.vars.PI_PAYMENTS_ENABLED, 'false');
  assert.equal(mainWorker.previews.vars.PI_PAYMENT_INTENT_LEDGER_READY, 'false');
  assert.equal(mainWorker.previews.vars.PI_ENTITLEMENT_LEDGER_ENABLED, 'false');
  assert.equal(mainWorker.previews.vars.PI_MAINNET_PAYMENTS_APPROVED, 'false');
  assert.equal(mainWorker.previews.vars.PLATFORM_FEE_BPS, '0');
  assert.equal(mainWorker.previews.vars.SUPABASE_URL, 'https://mlrbbnjoczpfmbgewgrm.supabase.co');
  assert.equal(mainWorker.previews.vars.NEXT_PUBLIC_SUPABASE_URL, 'https://mlrbbnjoczpfmbgewgrm.supabase.co');
  assert.notEqual(mainWorker.previews.vars.SUPABASE_URL, mainWorker.vars.SUPABASE_URL);
  assert.notEqual(mainWorker.previews.vars.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY, mainWorker.vars.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY);
  assert.equal(mainWorker.previews.vars.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY, 'sb_publishable_ODM5FyObpvsoo28oLBGwLw_9NdeCvZs');
  assert.equal(mainWorker.previews.services, undefined);
  assert.equal(mainWorker.services[0].service, 'foresight-paths-m');
  assert.equal(mainWorker.assets.run_worker_first, false, 'static assets must bypass Worker invocation on the Free plan');
});

test('the existing Mainnet backup Worker configuration remains isolated and unchanged in identity', () => {
  assert.equal(backupWorker.name, 'foresight-paths-mainnet-backup');
  assert.equal(backupWorker.keep_vars, false, 'backup dashboard-only vars must not persist');
  assert.equal(backupWorker.vars.NEXT_PUBLIC_SITE_URL, 'https://foresight-paths-mainnet-backup.kamelkadah910.workers.dev');
  assert.equal(backupWorker.services[0].service, 'foresight-paths-mainnet-backup');
  assert.equal(backupWorker.assets.run_worker_first, false, 'backup static assets must bypass Worker invocation');
});

test('main and backup deployments do not retain dashboard-only plaintext variables', () => {
  assert.doesNotMatch(primaryWorkflow, /--keep-vars/);
  assert.doesNotMatch(backupWorkflow, /--keep-vars/);
});

test('main and backup Workers redact query strings from Observability telemetry', () => {
  assert.equal(mainWorker.observability.redact_query_string, true);
  assert.equal(backupWorker.observability.redact_query_string, true);
});

test('Cloudflare backup automation explicitly uses its dedicated Wrangler config', () => {
  assert.match(backupWorkflow, /test -f wrangler\.mainnet-backup\.jsonc/);
  assert.match(backupWorkflow, /opennextjs-cloudflare build --config wrangler\.mainnet-backup\.jsonc/);
  assert.match(backupWorkflow, /wrangler secret list --config wrangler\.mainnet-backup\.jsonc/);
  assert.match(backupWorkflow, /wrangler deploy --config wrangler\.mainnet-backup\.jsonc/);
  assert.match(backupWorkflow, /wrangler versions upload --config wrangler\.mainnet-backup\.jsonc/);
  assert.match(backupWorkflow, /wrangler versions deploy --config wrangler\.mainnet-backup\.jsonc/);
  assert.match(backupWorkflow, /\.vars \| to_entries\[\] \| \[\.key, \.value\] \| @tsv' wrangler\.mainnet-backup\.jsonc/);
});

test('Wrangler-only changes do not trigger a Vercel application deployment', () => {
  assert.match(vercelWorkflow, /wrangler\*\.jsonc/);
});

test('Cloudflare uses the pinned OpenNext build without changing the normal Next.js build', () => {
  const packageJson = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8'));
  const packageLock = readJson('../package-lock.json');
  assert.equal(packageJson.scripts.build, 'next build');
  assert.equal(packageJson.scripts['build:cloudflare'], 'npm ci --include=dev && ./node_modules/.bin/opennextjs-cloudflare build');
  assert.equal(packageJson.dependencies['@opennextjs/cloudflare'], '1.20.19');
  assert.equal(packageJson.dependencies.wrangler, '4.172.1');
  assert.equal(packageJson.devDependencies['@opennextjs/cloudflare'], undefined);
  assert.equal(packageJson.devDependencies.wrangler, undefined);
  assert.equal(packageLock.packages[''].dependencies['@opennextjs/cloudflare'], '1.20.19');
  assert.equal(packageLock.packages[''].dependencies.wrangler, '4.172.1');
  assert.equal(packageLock.packages['node_modules/@opennextjs/cloudflare'].version, '1.20.19');
  assert.equal(packageLock.packages['node_modules/@opennextjs/cloudflare'].dev, undefined);
  assert.equal(packageLock.packages['node_modules/wrangler'].version, '4.172.1');
  assert.equal(packageJson.overrides.terser, '5.51.3');
});


test('pull requests and the resilience branch build local OpenNext artifacts without enabling Preview deployment', () => {
  assert.match(ciWorkflow, /Build OpenNext Worker artifacts locally \(no Preview deployment\)[\s\S]*?if: github\.event_name == 'pull_request' \|\| startsWith\(github\.ref, 'refs\/heads\/portal\/'\) \|\| github\.ref == 'refs\/heads\/fix\/mainnet-heartbeat-mcp-resilience-open-tools-20261211'[\s\S]*?run: npm run build:cloudflare/);
  assert.match(ciWorkflow, /Verify local OpenNext Worker artifacts[\s\S]*?test -s \.open-next\/worker\.js/);
  assert.match(ciWorkflow, /test -d \.open-next\/assets/);
  assert.match(ciWorkflow, /test -s \.open-next\/assets\/_headers/);
  assert.match(ciWorkflow, /wrangler deploy --outdir \.dry-run --dry-run/);
  assert.ok(ciWorkflow.includes('match = re.search(r"Total Upload:\\s*([0-9]+(?:\\.[0-9]+)?)\\s*(B|KiB|MiB|GiB)", output)'));
  assert.ok(ciWorkflow.includes('limit = 64 * 1024**2'));
});

test('Cloudflare static assets preserve security headers and cache immutable Next.js chunks', () => {
  const headers = readFileSync(new URL('../public/_headers', import.meta.url), 'utf8');
  assert.match(headers, /X-Content-Type-Options:\s*nosniff/i);
  assert.match(headers, /Referrer-Policy:\s*strict-origin-when-cross-origin/i);
  assert.match(headers, /Strict-Transport-Security:\s*max-age=63072000/i);
  const generalRule = headers.split('/_next/static/*')[0];
  assert.doesNotMatch(generalRule, /Cache-Control:/i, 'avoid conflicting global cache directives');
  assert.match(headers, /\/_next\/static\/\*[\s\S]*?Cache-Control:\s*public,\s*max-age=31536000,\s*immutable/i);
  const middleware = readFileSync(new URL('../middleware.ts', import.meta.url), 'utf8');
  assert.match(middleware, /_next\/static/);
  assert.match(middleware, /_next\/image/);
});

test('primary Cloudflare entrypoint exports the scheduled handler required by the existing Cron trigger', () => {
  const worker = readFileSync(new URL('../cloudflare-worker.ts', import.meta.url), 'utf8');
  assert.ok(worker.includes('export async function scheduled('));
  assert.ok(worker.includes('WORKER_SELF_REFERENCE'));
  assert.ok(worker.includes('env.PI_SANDBOX_MODE === "true"'));
  assert.ok(worker.includes('env.PI_MAINNET_APP_ENABLED !== "true"'));
  assert.ok(worker.includes('export default { fetch: handler.fetch, scheduled }'));
});

test('Cloudflare Preview builds use a valid deterministic per-PR canonical origin', () => {
  assert.equal(mainWorker.previews.vars.NEXT_PUBLIC_SITE_URL, 'https://foresight-paths-m.kamelkadah910.workers.dev');
  assert.match(previewWorkflow, /NEXT_PUBLIC_SITE_URL: https:\/\/pr-\$\{\{ github\.event\.pull_request\.number \|\| inputs\.pr_number \}\}-foresight-paths-m\.kamelkadah910\.workers\.dev/);
  assert.ok(previewWorkflow.includes('test -n "${PR_NUMBER}"'));
  assert.ok(previewWorkflow.includes('workflow_dispatch:'));
  assert.ok(previewWorkflow.includes('actual_head_repo'));
  assert.ok(previewWorkflow.includes('actual_head_sha'));
  assert.ok(previewWorkflow.includes('actual_head_ref'));
  assert.ok(previewWorkflow.includes('actual_base'));
  assert.ok(previewWorkflow.includes('actual_state'));
  assert.ok(previewWorkflow.includes("github.event_name == 'workflow_dispatch'"));
  assert.ok(previewWorkflow.includes("github.event_name == 'pull_request'"));
});


test('portal workstream merges are excluded from automatic Mainnet Production deployments', () => {
  const portalReleaseGuard = "!startsWith(github.event.workflow_run.head_commit.message, 'feat(portal')";
  const docsReleaseGuard = "!startsWith(github.event.workflow_run.head_commit.message, 'docs')";
  assert.ok(vercelWorkflow.includes(portalReleaseGuard));
  assert.ok(primaryWorkflow.includes(portalReleaseGuard));
  assert.ok(backupWorkflow.includes(portalReleaseGuard));
  assert.ok(vercelWorkflow.includes(docsReleaseGuard));
  assert.ok(primaryWorkflow.includes(docsReleaseGuard));
  assert.ok(backupWorkflow.includes(docsReleaseGuard));
  assert.ok(vercelWorkflow.includes("github.event_name == 'workflow_dispatch'"), 'an explicit protected Production dispatch remains available');
  assert.ok(backupWorkflow.includes("github.event.workflow_run.event == 'push'"));
});


test('Mainnet deployment workflow guards use balanced GitHub expressions', () => {
  const expressionFor = (source) => source.match(/^\\s+if:\\s*(.*)$/m)?.[1] || '';
  const isBalanced = (expression) => {
    let depth = 0;
    let inSingleQuotedString = false;
    for (const character of expression) {
      if (character === "'") {
        inSingleQuotedString = !inSingleQuotedString;
        continue;
      }
      if (inSingleQuotedString) continue;
      if (character === '(') depth += 1;
      if (character === ')') {
        depth -= 1;
        if (depth < 0) return false;
      }
    }
    return depth === 0 && !inSingleQuotedString;
  };
  for (const [name, source] of [
    ['Vercel', vercelWorkflow],
    ['Cloudflare primary', primaryWorkflow],
    ['Cloudflare backup', backupWorkflow],
  ]) {
    assert.ok(isBalanced(expressionFor(source)), name + ' deployment condition has unbalanced parentheses or quotes');
  }
});
