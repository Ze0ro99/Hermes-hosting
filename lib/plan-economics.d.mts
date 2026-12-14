export type PlanEconomicsScenario = {
  factor: number;
  units: number;
  revenue: number;
  variableCosts: number;
  monthlyNet: number;
  marginPercent: number | null;
  twelveMonthNetAfterInvestment: number;
  paybackMonths: number | null;
};
export type PlanEconomicsInput = {
  currency?: 'USD' | 'PFO';
  initialInvestment?: number;
  monthlyFixedCost?: number;
  unitPrice?: number;
  variableCostPerUnit?: number;
  expectedMonthlyUnits?: number;
};
export type PlanEconomicsResult =
  | { ok: false; error: string }
  | {
      ok: true;
      currency: 'USD' | 'PFO';
      inputs: Required<PlanEconomicsInput>;
      contributionPerUnit: number;
      breakEvenMonthlyUnits: number | null;
      breakEvenWithInvestmentRecoveryUnits: number | null;
      base: PlanEconomicsScenario;
      scenarios: PlanEconomicsScenario[];
      assumptionsOnly: true;
      disclaimer: string;
    };
export function estimatePlanEconomics(input?: PlanEconomicsInput): PlanEconomicsResult;
