/**
 * Deterministic PFO planning calculator. Uses only assumptions provided by the caller.
 * It never reads a wallet, quotes Pi, or initiates a transaction.
 */
function nonNegativeSafeInteger(value, field) {
  if (!Number.isSafeInteger(value) || value < 0) throw new TypeError(field + ' must be a non-negative safe integer.');
}
export function computePlanEconomics({units=1,revenuePerUnitPfos=0,fixedCostPfos=0,variableCostPerUnitPfos=0}={}) {
  if (!Number.isSafeInteger(units) || units < 1 || units > 1000000) throw new TypeError('units must be an integer between 1 and 1000000.');
  nonNegativeSafeInteger(revenuePerUnitPfos,'revenuePerUnitPfos');
  nonNegativeSafeInteger(fixedCostPfos,'fixedCostPfos');
  nonNegativeSafeInteger(variableCostPerUnitPfos,'variableCostPerUnitPfos');
  const revenuePfos=units*revenuePerUnitPfos;
  const variableCostTotalPfos=units*variableCostPerUnitPfos;
  const totalCostPfos=fixedCostPfos+variableCostTotalPfos;
  if (![revenuePfos,variableCostTotalPfos,totalCostPfos].every(Number.isSafeInteger)) throw new RangeError('The plan estimate exceeds the supported safe integer range.');
  const projectedProfitPfos=revenuePfos-totalCostPfos;
  const contributionPerUnitPfos=revenuePerUnitPfos-variableCostPerUnitPfos;
  const breakEvenUnits=contributionPerUnitPfos>0?Math.ceil(fixedCostPfos/contributionPerUnitPfos):(fixedCostPfos===0&&contributionPerUnitPfos===0?0:null);
  return Object.freeze({
    units,revenuePfos,fixedCostPfos,variableCostTotalPfos,totalCostPfos,projectedProfitPfos,contributionPerUnitPfos,breakEvenUnits,
    grossMarginPct:revenuePfos>0?(projectedProfitPfos/revenuePfos)*100:null,
    returnOnCostPct:totalCostPfos>0?(projectedProfitPfos/totalCostPfos)*100:null,
    assessment:projectedProfitPfos>0?'positive':projectedProfitPfos<0?'negative':'break_even',
    basis:'user_supplied_pfo_assumptions'
  });
}
