import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const read = (relativePath) => readFileSync(new URL(relativePath, import.meta.url), 'utf8');
const workspace = read('../components/ResearchWorkspace.tsx');
const navigation = read('../components/GatewayNavigation.tsx');
const portalRoute = read('../app/portals/[portal]/page.tsx');
const portalRegistry = read('../lib/portal-i18n.ts');
const statusPanel = read('../components/ServiceStatusPanel.tsx');
const releaseNotice = read('../components/ReleaseNotice72h.tsx');
const creatorRights = read('../components/CreatorRightsPanel.tsx');
const portalGuide = read('../lib/portal-guide-i18n.ts');
const packageJson = JSON.parse(read('../package.json'));

test('consumer service status remains available as a concise summary, not an engineering workboard', () => {
  assert.match(workspace, /<ServiceStatusPanel locale=\{locale\} \/>/);
  assert.match(workspace, /id="service-health"/);
  assert.match(navigation, /id: 'service-status'/);
  assert.match(portalRoute, /case 'service-status'/);
  assert.match(portalRegistry, /^\s*'service-status':/m);
  assert.match(statusPanel, /copy\.summaryOperational/);
  assert.match(statusPanel, /copy\.summarySetup/);
  assert.match(statusPanel, /fetch\('\/api\/health'/);
  assert.doesNotMatch(statusPanel, /SERVICE_ORDER\.map|copy\.serviceNames\[key\]|copy\.statuses\[value\]/);
  assert.match(statusPanel, /<details/);
  assert.match(statusPanel, /protocolCopy\.version/);
  assert.match(statusPanel, /protocolCopy\.ledger/);
  assert.doesNotMatch(statusPanel, /A2U|x402|Soroban|wallet signing|draft_only/i);
});

test('the public release notice matches the package version and describes the available read-only agent templates', () => {
  assert.equal(packageJson.version, '2.0.28');
  assert.match(releaseNotice, /Foresight Paths 2\.0\.28/);
  assert.doesNotMatch(releaseNotice, /2\.0\.26|prototype agents|نماذج أولية|prototypes/);
  assert.match(releaseNotice, /100 read-only simulation runs/);
  assert.match(releaseNotice, /PFO\/PFOs are internal application points/);
});


test('consumer-facing rights and marketplace guide copy use PFO/PFOs only', () => {
  assert.doesNotMatch(releaseNotice, /\bFPO\b/i);
  assert.doesNotMatch(creatorRights, /\bFPO\b/i);
  assert.doesNotMatch(portalGuide, /\bFPO\b/i);
  assert.match(creatorRights, /PFO\/PFOs issuance/);
});
