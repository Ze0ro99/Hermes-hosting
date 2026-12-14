function nonNegative(value) {
  const parsed = typeof value === 'number' ? value : Number(value);
  return Number.isFinite(parsed) ? Math.max(0, parsed) : 0;
}

/**
 * Assumption-based project estimate. Currency is a label only; no FX or PFO
 * conversion is performed and no balance is charged or reserved.
 * @param {{oneTimeCost?: number, monthlyOperatingCost?: number, expectedMonthlyRevenue?: number, horizonMonths?: number, confidencePct?: number, pfoBudgetPoints?: number, currency?: string}} [input]
 */
export function calculatePlanEconomics({
  oneTimeCost = 0,
  monthlyOperatingCost = 0,
  expectedMonthlyRevenue = 0,
  horizonMonths = 12,
  confidencePct = 70,
  pfoBudgetPoints = 0,
  currency = 'USD',
} = {}) {
  const setup = nonNegative(oneTimeCost);
  const monthlyCost = nonNegative(monthlyOperatingCost);
  const monthlyRevenue = nonNegative(expectedMonthlyRevenue);
  const months = Math.min(120, Math.max(1, Math.round(nonNegative(horizonMonths) || 1)));
  const confidence = Math.min(100, nonNegative(confidencePct));
  const pfoPoints = Math.round(nonNegative(pfoBudgetPoints));
  const totalCost = setup + monthlyCost * months;
  const grossRevenue = monthlyRevenue * months;
  const riskAdjustedRevenue = grossRevenue * (confidence / 100);
  const expectedNet = riskAdjustedRevenue - totalCost;
  const breakEvenMonthlyRevenue = confidence > 0 ? totalCost / (months * (confidence / 100)) : null;
  const roiPct = totalCost > 0 ? (expectedNet / totalCost) * 100 : null;

  return {
    currency: String(currency || 'unit').trim().slice(0, 12) || 'unit',
    horizonMonths: months,
    confidencePct: confidence,
    oneTimeCost: setup,
    monthlyOperatingCost: monthlyCost,
    expectedMonthlyRevenue: monthlyRevenue,
    totalCost,
    grossRevenue,
    riskAdjustedRevenue,
    expectedNet,
    breakEvenMonthlyRevenue,
    roiPct,
    pfoBudgetPoints: pfoPoints,
    pfoBudgetStatus: 'planning_only_not_charged',
    basis: 'user_supplied_assumptions_no_external_price_or_fx_data',
  };
}


const PFO_WORKSTREAMS = Object.freeze([
  { key: 'discovery', weight: 20 },
  { key: 'implementation', weight: 35 },
  { key: 'security', weight: 20 },
  { key: 'validation', weight: 15 },
  { key: 'handover', weight: 10 },
]);

/**
 * Split an integer PFO planning budget using largest-remainder allocation.
 * This is an estimate only: it never reads a wallet or triggers settlement.
 * @param {number} pfoBudgetPoints
 */
export function allocatePfoWorkBudget(pfoBudgetPoints) {
  const rounded = Math.round(nonNegative(pfoBudgetPoints));
  const budgetPoints = Number.isSafeInteger(rounded) ? rounded : 0;
  const budget = BigInt(budgetPoints);
  const base = PFO_WORKSTREAMS.map((workstream, index) => {
    const numerator = budget * BigInt(workstream.weight);
    return {
      ...workstream,
      index,
      pfoPoints: numerator / 100n,
      remainder: numerator % 100n,
    };
  });
  const allocated = base.reduce((sum, item) => sum + item.pfoPoints, 0n);
  const remaining = budget - allocated;
  const remainderOrder = [...base].sort((a, b) =>
    a.remainder === b.remainder ? a.index - b.index : a.remainder > b.remainder ? -1 : 1
  );
  for (let index = 0n; index < remaining; index += 1n) {
    remainderOrder[Number(index % BigInt(remainderOrder.length))].pfoPoints += 1n;
  }
  return {
    budgetPoints,
    status: 'planning_only_not_charged',
    allocations: base.map(({ key, weight, pfoPoints }) => ({
      key,
      sharePct: weight,
      pfoPoints: Number(pfoPoints),
    })),
  };
}

export function recommendPlanAgents(estimate) {
  const recommendations = [
    {
      title: 'Project Planner Agent',
      reason: 'Break the selected idea into milestones, dependencies, and owner-approved acceptance criteria.',
      status: 'draft_only',
    },
    {
      title: 'Cost and Variance Monitor Agent',
      reason: 'Track actual spend against the user-entered one-time and monthly cost assumptions.',
      status: 'draft_only',
    },
  ];
  if (estimate.totalCost === 0 && estimate.grossRevenue === 0) return recommendations;
  if (estimate.expectedNet < 0) {
    recommendations.push({
      title: 'Scope Optimization Agent',
      reason: 'The risk-adjusted estimate is negative; compare smaller milestones and lower recurring cost before committing.',
      status: 'draft_only',
    });
  } else {
    recommendations.push({
      title: 'Pilot Validation Agent',
      reason: 'Validate demand and the revenue assumption with a small, measurable pilot before expanding scope.',
      status: 'draft_only',
    });
  }
  return recommendations;
}
