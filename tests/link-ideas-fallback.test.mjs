import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { buildDeterministicProjectRoadmap } from '../lib/link-ideas-fallback.mjs';

const secureScan = {
  host: 'example.test',
  httpStatus: 200,
  reachability: 'reachable',
  https: true,
  securityHeaders: { hsts: true, csp: true, nosniff: true, frameProtection: true },
  app: {
    hasPiSdk: true,
    hasPiInit: true,
    hasPiAuthenticate: true,
    hasPrivacyPolicy: true,
    hasViewport: true
  }
};

test('deterministic fallback identifies concrete passive-scan gaps', () => {
  const result = buildDeterministicProjectRoadmap({
    ...secureScan,
    https: false,
    securityHeaders: { hsts: false, csp: false, nosniff: false, frameProtection: false },
    app: { ...secureScan.app, hasPiSdk: false, hasPiAuthenticate: false, hasPrivacyPolicy: false, hasViewport: false }
  }, 'en');

  assert.ok(result.priorityFixes.some((item) => item.title === 'Enforce HTTPS'));
  assert.ok(result.priorityFixes.some((item) => item.title === 'Define a restrictive Content Security Policy'));
  assert.ok(result.priorityFixes.some((item) => item.title === 'Complete Pi authentication handling'));
  assert.equal(result.caveats.length, 2);
  assert.match(result.caveats[0], /Gemini could not complete/);
});

test('deterministic fallback uses requested supported locale', () => {
  const result = buildDeterministicProjectRoadmap({
    ...secureScan,
    app: { ...secureScan.app, hasPrivacyPolicy: false }
  }, 'ar');

  assert.match(result.executiveSummary, /أظهر الفحص القاعدي/);
  assert.match(result.priorityFixes[0].title, /سياسة خصوصية/);
  assert.match(result.caveats[0], /تعذر على Gemini/);
});

test('deterministic fallback stays useful when no measured gaps are found', () => {
  const result = buildDeterministicProjectRoadmap(secureScan, 'vi');

  assert.equal(result.priorityFixes.length, 1);
  assert.equal(result.priorityFixes[0].priority, 'low');
  assert.equal(result.productIdeas.length, 1);
  assert.match(result.caveats[1], /quét thụ động/);
});

test('unknown locale safely defaults to English and host text is bounded', () => {
  const result = buildDeterministicProjectRoadmap({
    ...secureScan,
    host: 'a'.repeat(400),
    app: { ...secureScan.app, hasPiInit: false }
  }, 'xx');

  assert.match(result.executiveSummary, /^A deterministic review of /);
  assert.ok(result.executiveSummary.length < 900);
});


test('missing Gemini credentials still return deterministic suggestions after auth, entitlement and quota checks', () => {
  const route = readFileSync(new URL('../app/api/links/ideas/route.ts', import.meta.url), 'utf8');
  const keyRead = route.indexOf("const apiKey = process.env.GEMINI_API_KEY?.trim()");
  const bodyRead = route.indexOf("const body = parsed.value");
  const summaryReady = route.indexOf("const scanSummary = {");
  const localeReady = route.indexOf("const locale =");
  const deterministicBuilder = route.indexOf("buildDeterministicProjectRoadmap(scanSummary, locale)");
  const deterministicHelper = route.indexOf("const deterministicFallback =");
  const openRouterHelper = route.indexOf("const respondWithOpenRouterFallback =");
  const fallback = route.indexOf("if (!apiKey)");
  const client = route.indexOf("new GoogleGenAI({ apiKey })");
  assert.ok(keyRead >= 0 && bodyRead > keyRead);
  assert.ok(summaryReady > bodyRead && localeReady > summaryReady);
  assert.ok(deterministicHelper > localeReady && deterministicBuilder > deterministicHelper);
  assert.ok(openRouterHelper > deterministicHelper && fallback > openRouterHelper && client > fallback);
  const deterministicBlock = route.slice(deterministicHelper, openRouterHelper);
  assert.match(deterministicBlock, /model: 'deterministic-fallback'/);
  assert.match(deterministicBlock, /mode: 'deterministic_fallback'/);
  const fallbackBlock = route.slice(fallback, client);
  assert.match(fallbackBlock, /respondWithOpenRouterFallback\(\)/);
  assert.match(fallbackBlock, /return deterministicFallback\(\)/);
  assert.doesNotMatch(fallbackBlock, /new GoogleGenAI|generateGeminiContentWithFallback/);
  assert.match(route.slice(0, fallback), /getPiMonthlyEntitlement/);
  assert.match(route.slice(0, fallback), /consumeIdeaSlot/);
});

test('PFO delivery allocation is visible in the plan estimator and remains planning-only', () => {
  const estimator = readFileSync(new URL('../components/PlanEconomicsEstimator.tsx', import.meta.url), 'utf8');
  const plan = readFileSync(new URL('../lib/plan-idea-economics.mjs', import.meta.url), 'utf8');
  assert.match(estimator, /allocatePfoWorkBudget/);
  assert.match(estimator, /pfoBreakdown/);
  assert.match(estimator, /pfoPoints/);
  assert.match(plan, /planning_only_not_charged/);
  assert.match(plan, /status: 'planning_only_not_charged'/);
  assert.doesNotMatch(plan, /get_pi_economy_wallet_summary|process_marketplace_rental|update\(/);
});
