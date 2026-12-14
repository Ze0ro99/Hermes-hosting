import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const route = readFileSync(new URL('../app/api/links/ideas/route.ts', import.meta.url), 'utf8');

test('project-roadmap provider fallback stays behind Pi identity, entitlement and quota gates', () => {
  const identity = route.indexOf('exchangePiAccessToken(token)');
  const entitlement = route.indexOf('getPiMonthlyEntitlement(identity.user.uid)');
  const quota = route.indexOf('consumeIdeaSlot(identity.user.uid)');
  const fallback = route.indexOf('const respondWithOpenRouterFallback = async');
  assert.ok(identity >= 0 && entitlement > identity && quota > entitlement && fallback > quota);
});

test('project-roadmap fallback is opt-in, validates provider output and degrades deterministically', () => {
  assert.match(route, /getOpenRouterFallbackConfig\(\)/);
  assert.match(route, /isValidProjectRoadmapPayload\(parsedResult\)/);
  assert.match(route, /mode: 'openrouter_free_fallback'/);
  assert.match(route, /mode: 'deterministic_fallback'/);
  assert.match(route, /if \(!apiKey\)/);
  assert.match(route, /return deterministicFallback\(\)/);
  assert.doesNotMatch(route, /AI project recommendations are not configured on this deployment/);
});
