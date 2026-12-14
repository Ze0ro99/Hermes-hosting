import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const read = (path) => readFileSync(new URL(path, import.meta.url), 'utf8');
const topNav = read('../components/TopNav.tsx');
const workspace = read('../components/ResearchWorkspace.tsx');
const gateway = read('../components/GatewayNavigation.tsx');
const scanner = read('../components/LinkScannerPanel.tsx');
const map = read('../components/MapLibreCanvas.tsx');
const status = read('../components/ServiceStatusPanel.tsx');

test('Premium membership is reachable from the main navigation and rendered in a home dialog', () => {
  assert.match(topNav, /onOpenSubscription/);
  assert.match(topNav, /Open Premium membership/);
  assert.match(workspace, /onOpenSubscription=\{\(\) => setIsSubscriptionOpen\(true\)\}/);
  assert.match(workspace, /role="dialog"/);
  assert.match(workspace, /<PiMonthlySubscriptionPanel locale=\{locale\} \/>/);
  assert.match(workspace, /id="premium-membership"/);
  assert.doesNotMatch(gateway, /subscription-quote-preview|premium-membership/);
});

test('premium readiness reports completed server-verified payment evidence', () => {
  const readiness = read('../app/api/pi/feature-readiness/route.ts');
  const payments = read('../lib/pi-mainnet-payments.mjs');
  assert.match(readiness, /getMainnetReleaseReadinessSnapshot/);
  assert.match(readiness, /livePiBrowserTransactionVerified: paymentEvidence\.verified/);
  assert.match(readiness, /firstCompletedPaymentAtUtc: paymentEvidence\.completedAt/);
  assert.match(payments, /rpc\/pi_mainnet_release_readiness_snapshot/);
  assert.match(payments, /getSupabaseServerHeaders\(key\)/);
});

test('live news is rendered on the home route rather than only behind a portal', () => {
  assert.match(workspace, /<LiveNewsPanel locale=\{locale\} \/>/);
  assert.match(gateway, /href: '\/#global-news'/);
});

test('the passive application URL analyzer is available on the home page', () => {
  assert.match(workspace, /<LinkScannerPanel locale=\{locale\} \/>/);
  assert.ok(gateway.includes("href: '/#link-analyzer'"));
  assert.match(scanner, /fetch\('\/api\/links\/analyze'/);
});

test('live operational service status is visible on the home page', () => {
  assert.match(workspace, /<ServiceStatusPanel locale=\{locale\} \/>/);
  assert.match(workspace, /id="service-health"/);
  assert.match(status, /fetch\('\/api\/health'/);
});

test('URL scanner preserves actionable API errors instead of replacing them with a generic failure', () => {
  assert.match(scanner, /typeof payload\.error === 'string'/);
  assert.match(scanner, /setMessage\(serverError \|\| copy\.inspectFailed/);
  assert.match(scanner, /setIdeasError\(cause instanceof Error \? cause\.message/);
});

test('MapLibre errors automatically return users to the classic map', () => {
  assert.match(map, /onUseClassicRef\.current\(\)/);
  assert.match(map, /Unable to load the MapLibre runtime/);
});

test('consumer navigation hides manual advanced-mode controls and gates premium map layers by verified entitlement', () => {
  assert.doesNotMatch(topNav, /onToggleProMode|advancedMode|SlidersHorizontal|isProMode/);
  assert.match(topNav, /onOpenAddEvent/);
  assert.match(workspace, /getMapPresentation\(isProMode \? 'pro' : 'simple'/);
  assert.match(workspace, /onOpenAddEvent=\{\(\) => setIsAddModalOpen\(true\)\}/);
  assert.match(workspace, /const \[isProMode, setIsProMode\] = useState\(false\)/);
  assert.match(workspace, /payload\.authenticated === true/);
  assert.match(workspace, /payload\.active === true/);
  assert.match(workspace, /isProMode=\{isProMode\}/);
  assert.doesNotMatch(workspace, /isProMode=\{false\}|Scenario preview notice|Advanced scenario preview/);
});
