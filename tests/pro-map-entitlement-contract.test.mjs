import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const workspace = readFileSync(new URL('../components/ResearchWorkspace.tsx', import.meta.url), 'utf8');
const subscription = readFileSync(new URL('../components/PiMonthlySubscriptionPanel.tsx', import.meta.url), 'utf8');

test('premium map layers follow verified server-side Pi entitlement, not a hard-coded mode', () => {
  assert.match(workspace, /const \[isProMode, setIsProMode\] = useState\(false\)/);
  assert.match(workspace, /fetch\('\/api\/pi\/subscriptions\/status'/);
  assert.match(workspace, /payload\.authenticated === true/);
  assert.match(workspace, /payload\.active === true/);
  assert.match(workspace, /advanced_event_and_map_ai_analysis/);
  assert.match(workspace, /getMapPresentation\(isProMode \? 'pro' : 'simple'/);
  assert.match(workspace, /isProMode=\{isProMode\}/);
  assert.doesNotMatch(workspace, /isProMode=\{false\}/);
});

test('subscription status changes refresh the map entitlement without a page reload', () => {
  assert.match(subscription, /foresight:entitlement-updated/);
  assert.match(workspace, /addEventListener\('foresight:entitlement-updated'/);
  assert.match(workspace, /removeEventListener\('foresight:entitlement-updated'/);
});
