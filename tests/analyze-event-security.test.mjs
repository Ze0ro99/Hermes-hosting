import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const route = await readFile(new URL('../app/api/analyze-event/route.ts', import.meta.url), 'utf8');
const component = await readFile(new URL('../components/ResearchWorkspace.tsx', import.meta.url), 'utf8');

test('Gemini event analysis requires a verified Pi app session', () => {
  assert.match(route, /PI_APP_SESSION_COOKIE/);
  assert.match(route, /foresight_pi_oauth_session/);
  assert.match(route, /openPiAppStudioSession\(/);
  assert.match(route, /PI_APP_SESSION_SECRET/);
  assert.match(route, /https:\/\/api\.minepi\.com\/v2\/me/);
  assert.match(route, /verifiedUid !== session\.uid/);
});

test('Gemini event analysis is origin-checked and rate-limited before calling Gemini', () => {
  assert.match(route, /Cross-origin analysis requests are not allowed/);
  assert.match(route, /consume_url_inspection_slot/);
  assert.match(route, /foresight-paths:event-analysis:v1:/);
  assert.match(route, /const RATE_LIMIT = 5/);
  assert.match(route, /const RATE_WINDOW_SECONDS = 60/);
  assert.ok(route.indexOf('consumeEventAnalysisSlot(session.uid)') < route.indexOf('await generateGeminiContentWithFallback('));
});


test('Gemini provider failures return an explicit deterministic fallback without bypassing Pi entitlement or rate limits', () => {
  assert.match(route, /mode: 'deterministic_fallback'/);
  assert.match(route, /Gemini analysis request failed; deterministic fallback returned/);
  assert.ok(route.includes('if (!entitlement.active)'));
  assert.ok(route.includes("code: 'SUBSCRIPTION_REQUIRED'"));
  assert.ok(route.includes('if (!slot.allowed)'));
  assert.ok(route.indexOf('consumeEventAnalysisSlot(session.uid)') < route.indexOf('respondWithDeterministicFallback'));
  assert.ok(route.indexOf('if (!entitlement.active)') < route.indexOf('consumeEventAnalysisSlot(session.uid)'));
});

test('new events fall back to local deterministic analysis only when Gemini is unavailable', () => {
  const start = component.indexOf('const handleAddEvent');
  const end = component.indexOf('const handleRunDeepAiOnExisting', start);
  const handler = component.slice(start, end);
  assert.match(handler, /AI_PROVIDER_QUOTA_EXHAUSTED/);
  assert.match(handler, /AI_PROVIDER_RATE_LIMITED/);
  assert.match(handler, /AI_PROVIDER_UNAVAILABLE/);
  assert.match(handler, /buildDeterministicEventAnalysis/);
  assert.match(handler, /local deterministic analysis/i);
  assert.doesNotMatch(handler, /aiAnalyzed:\s*true/);
});
