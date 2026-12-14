export const MAX_ECONOMICS_INPUT = 1_000_000_000;

function finiteNonNegative(value) {
  return typeof value === 'number' && Number.isFinite(value) && value >= 0 && value <= MAX_ECONOMICS_INPUT;
}

/**
 * Estimate a plan from user-supplied assumptions only.
 * No live pricing, market forecast, or guaranteed-return claim is made.
 */
export function estimatePlanEconomics({
  currency = 'USD',
  initialInvestment = 0,
  monthlyFixedCost = 0,
  unitPrice = 0,
  variableCostPerUnit = 0,
  expectedMonthlyUnits = 0,
} = {}) {
  if (!['USD', 'PFO'].includes(currency)) return { ok: false, error: 'Unsupported currency.' };
  const inputs = { initialInvestment, monthlyFixedCost, unitPrice, variableCostPerUnit, expectedMonthlyUnits };
  if (!Object.values(inputs).every(finiteNonNegative)) return { ok: false, error: 'Enter finite non-negative values within the supported range.' };
  if (unitPrice < variableCostPerUnit) return { ok: false, error: 'Unit price must be at least the variable cost per unit.' };

  const contributionPerUnit = unitPrice - variableCostPerUnit;
  const breakEvenMonthlyUnits = contributionPerUnit > 0 ? Math.ceil(monthlyFixedCost / contributionPerUnit) : null;
  const breakEvenWithInvestmentRecoveryUnits = contributionPerUnit > 0
    ? Math.ceil((monthlyFixedCost + initialInvestment / 12) / contributionPerUnit)
    : null;
  const scenarios = [0.5, 1, 1.5].map((factor) => {
    const units = Math.round(expectedMonthlyUnits * factor);
    const revenue = units * unitPrice;
    const variableCosts = units * variableCostPerUnit;
    const monthlyNet = revenue - variableCosts - monthlyFixedCost;
    return {
      factor,
      units,
      revenue,
      variableCosts,
      monthlyNet,
      marginPercent: revenue > 0 ? (monthlyNet / revenue) * 100 : null,
      twelveMonthNetAfterInvestment: monthlyNet * 12 - initialInvestment,
      paybackMonths: monthlyNet > 0 && initialInvestment > 0 ? initialInvestment / monthlyNet : initialInvestment === 0 ? 0 : null,
    };
  });
  const base = scenarios[1];
  return {
    ok: true,
    currency,
    inputs,
    contributionPerUnit,
    breakEvenMonthlyUnits,
    breakEvenWithInvestmentRecoveryUnits,
    base,
    scenarios,
    assumptionsOnly: true,
    disclaimer: 'Scenario math from user-entered assumptions only; not a market forecast or guaranteed return.',
  };
}
