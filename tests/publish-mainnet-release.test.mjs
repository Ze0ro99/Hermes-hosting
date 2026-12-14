import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const workflow = await readFile(new URL('../.github/workflows/publish-mainnet-release.yml', import.meta.url), 'utf8');
const packageJson = JSON.parse(await readFile(new URL('../package.json', import.meta.url), 'utf8'));
const packageLock = JSON.parse(await readFile(new URL('../package-lock.json', import.meta.url), 'utf8'));
const changelog = await readFile(new URL('../CHANGELOG.md', import.meta.url), 'utf8');

test('release is gated on the upstream Vercel promotion and canonical smoke-test steps', () => {
  assert.match(workflow, /actions: read/);
  assert.ok(workflow.includes('actions/runs/${UPSTREAM_RUN_ID}/jobs'));
  assert.match(workflow, /Promote the exact smoke-tested staged Production deployment/);
  assert.match(workflow, /Verify stable production domain after promotion and roll back if unhealthy/);
  assert.match(workflow, /steps\.deployment\.outputs\.eligible == 'true'/);
});

test('GitHub CLI release operations specify the repository without requiring checkout', () => {
  assert.match(workflow, /gh release view .*--repo "\$\{GITHUB_REPOSITORY\}"/);
  assert.match(workflow, /gh release create .*--repo "\$\{GITHUB_REPOSITORY\}"/);
});

test('release preparation keeps package, lockfile, and changelog version aligned', () => {
  assert.equal(packageJson.version, '2.0.28');
  assert.equal(packageLock.version, packageJson.version);
  assert.equal(packageLock.packages[''].version, packageJson.version);
  assert.match(changelog, /^## \[2\.0\.27\] — 2026-12-13/m);
  assert.match(changelog, /^## \[2\.0\.26\] — 2026-12-12/m);
  assert.match(changelog, /^## \[2\.0\.25\] — 2026-12-12/m);
  assert.match(changelog, /^## \[2\.0\.24\] — 2026-12-12/m);
  assert.match(changelog, /^## \[2\.0\.23\] — 2026-12-11/m);
  assert.match(changelog, /^## \[2\.0\.22\] — 2026-12-11/m);
  assert.match(changelog, /^## \[2\.0\.21\] — 2026-12-10/m);
  assert.match(changelog, /^## \[2\.0\.20\] — 2026-12-08 \(candidate; depends on v2\.0\.19 integration PR\)/m);
  assert.match(changelog, /^## \[2\.0\.19\] — 2026-12-08/m);
  assert.match(changelog, /^## \[2\.0\.18\] — 2026-12-08/m);
  assert.match(changelog, /^## \[2\.0\.17\] — 2026-12-08/m);
  assert.match(changelog, /^## \[2\.0\.16\] — 2026-12-08/m);
  assert.match(changelog, /^## \[2\.0\.15\] — 2026-12-08/m);
  assert.match(changelog, /^## \[2\.0\.9\] — 2026-12-06 \(released/m);
  assert.match(workflow, /gh release create "\$\{TAG\}"/);
});
