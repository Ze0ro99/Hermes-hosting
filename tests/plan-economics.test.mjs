import test from 'node:test';
import assert from 'node:assert/strict';
import { estimatePlanEconomics } from '../lib/plan-economics.mjs';

test('computes base revenue, costs, profit, margin, and payback from entered assumptions', () => {
  const result = estimatePlanEconomics({currency:'USD',initialInvestment:1200,monthlyFixedCost:300,unitPrice:20,variableCostPerUnit:8,expectedMonthlyUnits:50});
  assert.equal(result.ok,true);
  assert.equal(result.base.revenue,1000);
  assert.equal(result.base.variableCosts,400);
  assert.equal(result.base.monthlyNet,300);
  assert.equal(result.base.marginPercent,30);
  assert.equal(result.base.paybackMonths,4);
  assert.equal(result.breakEvenMonthlyUnits,25);
  assert.equal(result.breakEvenWithInvestmentRecoveryUnits,34);
});

test('returns 50/100/150 percent volume scenarios', () => {
  const result = estimatePlanEconomics({currency:'PFO',unitPrice:10,variableCostPerUnit:2,monthlyFixedCost:100,expectedMonthlyUnits:20});
  assert.deepEqual(result.scenarios.map((s)=>s.units),[10,20,30]);
  assert.deepEqual(result.scenarios.map((s)=>s.monthlyNet),[-20,60,140]);
  assert.equal(result.currency,'PFO');
  assert.equal(result.assumptionsOnly,true);
});

test('rejects invalid currency, negative, non-finite, and oversized inputs', () => {
  assert.equal(estimatePlanEconomics({currency:'EUR'}).ok,false);
  assert.equal(estimatePlanEconomics({unitPrice:-1}).ok,false);
  assert.equal(estimatePlanEconomics({unitPrice:Infinity}).ok,false);
  assert.equal(estimatePlanEconomics({initialInvestment:1_000_000_001}).ok,false);
});

test('rejects unit prices below variable costs and safely marks no contribution', () => {
  assert.equal(estimatePlanEconomics({unitPrice:2,variableCostPerUnit:3}).ok,false);
  const result=estimatePlanEconomics({initialInvestment:50,unitPrice:5,variableCostPerUnit:5,monthlyFixedCost:20,expectedMonthlyUnits:3});
  assert.equal(result.breakEvenMonthlyUnits,null);
  assert.equal(result.base.monthlyNet,-20);
  assert.equal(result.base.paybackMonths,null);
});
