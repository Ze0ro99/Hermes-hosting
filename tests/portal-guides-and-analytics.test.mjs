import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const locales = ['en', 'ar', 'fr', 'id', 'vi'];
const portalIds = [
  'global-news',
  'cyber-defense',
  'link-analyzer',
  'agent-marketplace',
  'agent-contract-studio',
  'subscription-quote-preview',
  'service-status',
];

const guide = await readFile(new URL('../lib/portal-guide-i18n.ts', import.meta.url), 'utf8');
const modal = await readFile(new URL('../components/PortalGuideModal.tsx', import.meta.url), 'utf8');
const frame = await readFile(new URL('../components/PortalFrame.tsx', import.meta.url), 'utf8');
const route = await readFile(new URL('../app/portals/[portal]/page.tsx', import.meta.url), 'utf8');
const analytics = await readFile(new URL('../components/ObservatoryAnalyticsPanel.tsx', import.meta.url), 'utf8');
const workspace = await readFile(new URL('../components/ResearchWorkspace.tsx', import.meta.url), 'utf8');
const nav = await readFile(new URL('../components/GatewayNavigation.tsx', import.meta.url), 'utf8');

test('every independently routed portal has service and usage guidance in all supported locales', () => {
  for (const portalId of portalIds) {
    assert.ok(guide.includes("'" + portalId + "'"), 'Missing guide for ' + portalId);
  }
  for (const locale of locales) {
    assert.match(guide, new RegExp('^\\s*' + locale + ': \\{', 'm'));
  }
  assert.match(modal, /role="dialog"/);
  assert.match(modal, /getFocusable/);
  assert.match(modal, /event\.key !== 'Tab'/);
  assert.match(modal, /aria-modal="true"/);
  assert.match(modal, /Escape/);
  assert.match(frame, /PortalGuideModal/);
  assert.match(frame, /setManuallyOpenedGuide\(true\)/);
  assert.match(frame, /foresight-paths\.portal-guide\.v1\.\$\{encodeURIComponent\(portalId\)\}\.completed/);
  assert.match(frame, /localStorage\.getItem\(guideStorageKey\) === 'true'/);
  assert.match(frame, /localStorage\.setItem\(guideStorageKey, 'true'\)/);
  assert.match(frame, /useSyncExternalStore/);
  assert.match(frame, /foresight-paths:portal-guide-storage/);
  assert.match(frame, /isGuideCompleted === false && !dismissedInSession/);
  assert.doesNotMatch(frame, /setGuideOpen\(true\)/);
  assert.match(route, /key=\{portalId\}/);
});

test('the observatory exposes existing model metrics with explicit non-live interpretation', () => {
  for (const phrase of ['Next-cascade heuristic', 'Model resilience score', 'Disinformation input peak', 'Weighted impact input (bps)', 'Narrative-map coupling', 'Economic-marker vector', 'Modeled geodesic span', 'not a measured incident likelihood', 'not a Pi Network measurement', 'not live infrastructure telemetry', 'not proof that a hypothesis is true']) {
    assert.ok(analytics.includes(phrase), 'Missing metric interpretation: ' + phrase);
  }
  assert.match(analytics, /equationSteps\.map/);
  assert.match(analytics, /globalSignals\.length/);
  assert.match(workspace, /<ObservatoryAnalyticsPanel/);
  assert.match(workspace, /platformImpact=\{platformMatrix\}/);
  assert.match(workspace, /events=\{analysisEvents\}/);
  assert.match(workspace, /forecasts=\{forecasts\}/);
  assert.match(workspace, /selectedItem=\{selectedItem\}/);
  assert.match(workspace, /onSelectItem=\{setSelectedItem\}/);
  assert.match(analytics, /onSelectItem\(\{ kind: item\.kind, id: item\.id \}\)/);
  assert.match(analytics, /focusedRelatedRecords/);
  assert.match(analytics, /computeSelectedRiskIndicators/);
  assert.match(analytics, /Selected map item — focused indicators/);
  assert.match(nav, /observatory-analytics/);
});

test('portal guides preserve distinctions between source data, drafts, preview-only services, and Pi units', () => {
  assert.match(guide, /CISA/);
  assert.match(guide, /penetration test/i);
  assert.match(guide, /not Pi/);
  assert.match(guide, /does not charge Pi/);
  assert.match(guide, /not audited, deployed/);
});
