import test from 'node:test';
import assert from 'node:assert/strict';
import { allocatePfoWorkBudget, calculatePlanEconomics, recommendPlanAgents } from '../lib/plan-idea-economics.mjs';

test('calculates horizon costs and risk-adjusted expected net', () => {
  const result = calculatePlanEconomics({
    oneTimeCost: 500, monthlyOperatingCost: 35, expectedMonthlyRevenue: 120,
    horizonMonths: 12, confidencePct: 65, pfoBudgetPoints: 250, currency: 'JOD',
  });
  assert.equal(result.totalCost, 920);
  assert.equal(result.grossRevenue, 1440);
  assert.equal(result.riskAdjustedRevenue, 936);
  assert.equal(result.expectedNet, 16);
  assert.ok(Math.abs(result.breakEvenMonthlyRevenue - 117.94871794871796) < 1e-9);
  assert.equal(result.pfoBudgetPoints, 250);
  assert.equal(result.pfoBudgetStatus, 'planning_only_not_charged');
});

test('bounds horizon, confidence, and non-negative values', () => {
  const result = calculatePlanEconomics({ oneTimeCost: -10, monthlyOperatingCost: 20, expectedMonthlyRevenue: 100, horizonMonths: 500, confidencePct: 150 });
  assert.equal(result.oneTimeCost, 0);
  assert.equal(result.horizonMonths, 120);
  assert.equal(result.confidencePct, 100);
});

test('reports break-even as unavailable when confidence is zero', () => {
  const result = calculatePlanEconomics({ oneTimeCost: 100, confidencePct: 0 });
  assert.equal(result.breakEvenMonthlyRevenue, null);
  assert.equal(result.expectedNet, -100);
});

test('keeps PFO budget separate from financial cost calculations', () => {
  const a = calculatePlanEconomics({ oneTimeCost: 100, pfoBudgetPoints: 0 });
  const b = calculatePlanEconomics({ oneTimeCost: 100, pfoBudgetPoints: 5000 });
  assert.equal(a.totalCost, b.totalCost);
  assert.equal(a.expectedNet, b.expectedNet);
  assert.equal(b.pfoBudgetStatus, 'planning_only_not_charged');
});

test('recommends cost optimization for negative plans and pilot validation otherwise', () => {
  const loss = calculatePlanEconomics({ oneTimeCost: 1000, monthlyOperatingCost: 100, expectedMonthlyRevenue: 10, horizonMonths: 6 });
  const profit = calculatePlanEconomics({ oneTimeCost: 100, monthlyOperatingCost: 10, expectedMonthlyRevenue: 100, horizonMonths: 6 });
  assert.ok(recommendPlanAgents(loss).some((item) => item.title === 'Scope Optimization Agent'));
  assert.ok(recommendPlanAgents(profit).some((item) => item.title === 'Pilot Validation Agent'));
});

test('does not suggest pilot or optimization before assumptions are entered', () => {
  const empty = calculatePlanEconomics();
  const suggestions = recommendPlanAgents(empty);
  assert.equal(suggestions.length, 2);
  assert.ok(suggestions.every((item) => item.status === 'draft_only'));
});

test('allocates an integer PFO planning budget across delivery stages without losing points', () => {
  const result = allocatePfoWorkBudget(101);
  assert.equal(result.budgetPoints, 101);
  assert.equal(result.status, 'planning_only_not_charged');
  assert.deepEqual(result.allocations.map((item) => item.key), [
    'discovery', 'implementation', 'security', 'validation', 'handover',
  ]);
  assert.deepEqual(result.allocations.map((item) => item.pfoPoints), [20, 36, 20, 15, 10]);
  assert.equal(result.allocations.reduce((sum, item) => sum + item.pfoPoints, 0), 101);
  assert.deepEqual(result.allocations.map((item) => item.sharePct), [20, 35, 20, 15, 10]);
});

test('PFO budget allocation handles zero, fractional and unsafe values safely', () => {
  assert.equal(allocatePfoWorkBudget(0).allocations.every((item) => item.pfoPoints === 0), true);
  assert.equal(allocatePfoWorkBudget(12.6).budgetPoints, 13);
  assert.equal(allocatePfoWorkBudget(Number.MAX_SAFE_INTEGER + 1).budgetPoints, 0);
  assert.equal(allocatePfoWorkBudget(-20).budgetPoints, 0);
});

test('largest-remainder allocation remains exact at the maximum safe integer budget', () => {
  const budget = Number.MAX_SAFE_INTEGER;
  const result = allocatePfoWorkBudget(budget);
  assert.equal(result.allocations.reduce((sum, item) => sum + item.pfoPoints, 0), budget);
  assert.ok(result.allocations.every((item) => Number.isSafeInteger(item.pfoPoints)));
  assert.deepEqual(result.allocations.map((item) => item.pfoPoints), [
    1801439850948198,
    3152519739159347,
    1801439850948198,
    1351079888211149,
    900719925474099,
  ]);
});

test('PFO delivery budget remains a local planning estimate only', async () => {
  const component = await import('node:fs/promises').then(({ readFile }) =>
    readFile(new URL('../components/PlanEconomicsEstimator.tsx', import.meta.url), 'utf8')
  );
  assert.match(component, /allocatePfoWorkBudget/);
  assert.match(component, /pfoBreakdown/);
  assert.match(component, /pfoPoints/);
  assert.match(component, /No wallet balance is read|لا تتم قراءة رصيد المحفظة/);
});
