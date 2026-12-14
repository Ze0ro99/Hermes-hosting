import test from 'node:test';
import assert from 'node:assert/strict';
import { computePlanEconomics } from '../lib/workspace-economics.mjs';

test('calculates total cost, revenue, profit, margin and break-even',()=>{
 const r=computePlanEconomics({units:10,revenuePerUnitPfos:200,fixedCostPfos:500,variableCostPerUnitPfos:50});
 assert.equal(r.revenuePfos,2000); assert.equal(r.totalCostPfos,1000); assert.equal(r.projectedProfitPfos,1000);
 assert.equal(r.breakEvenUnits,4); assert.equal(r.grossMarginPct,50); assert.equal(r.returnOnCostPct,100);
});
test('keeps loss estimates explicit when unit contribution is negative',()=>{
 const r=computePlanEconomics({units:3,revenuePerUnitPfos:10,fixedCostPfos:20,variableCostPerUnitPfos:15});
 assert.equal(r.projectedProfitPfos,-35); assert.equal(r.breakEvenUnits,null); assert.equal(r.assessment,'negative');
});
test('does not invent margin or return when denominators are zero',()=>{
 const r=computePlanEconomics({units:2});
 assert.equal(r.grossMarginPct,null); assert.equal(r.returnOnCostPct,null); assert.equal(r.breakEvenUnits,0);
});
test('rejects unsafe input and arithmetic overflow',()=>{
 assert.throws(()=>computePlanEconomics({units:0}),/units/);
 assert.throws(()=>computePlanEconomics({fixedCostPfos:-1}),/fixedCostPfos/);
 assert.throws(()=>computePlanEconomics({revenuePerUnitPfos:1.5}),/revenuePerUnitPfos/);
 assert.throws(()=>computePlanEconomics({units:1000000,revenuePerUnitPfos:Number.MAX_SAFE_INTEGER}),/safe integer range/);
});
