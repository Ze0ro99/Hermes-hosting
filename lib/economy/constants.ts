/** PFO/PFOs are internal app-accounting units only, never Pi or blockchain tokens. */
export const PFO_SUBUNITS_PER_UNIT = 10_000n;
export const PFO_BURN_RATE_BPS = 0n;
export const TREASURY_SPLIT_BPS = [2_500n, 2_500n, 2_500n, 2_500n] as const;
export const CREATOR_DEFAULT_SHARE_BPS = 7_000n;
export const BPS_DENOMINATOR = 10_000n;

export const TREASURY_BUCKETS = [
  'ops_subsidy_pool',
  'locked_liquidity_vault',
  'community_rewards_pool',
  'development_treasury_pool',
] as const;
export type TreasuryBucket = (typeof TREASURY_BUCKETS)[number];

export function assertNonNegativeInteger(value: bigint, name: string): void {
  if (value < 0n) throw new RangeError(`${name} must be non-negative`);
}
