const BPS_DENOMINATOR = 10_000n;
const PFO_SUBUNITS_PER_UNIT = 10_000n;
const TREASURY_BUCKETS = ['ops_subsidy_pool','locked_liquidity_vault','community_rewards_pool','development_treasury_pool'];
function assertNonNegativeInteger(value, name) {
  if (typeof value !== 'bigint' || value < 0n) throw new RangeError(name + ' must be a non-negative bigint');
}
function splitFourEqual(amount) {
  assertNonNegativeInteger(amount, 'amount');
  const base = amount / 4n, remainder = amount % 4n;
  return {
    ops_subsidy_pool: base + (remainder > 0n ? 1n : 0n),
    locked_liquidity_vault: base + (remainder > 1n ? 1n : 0n),
    community_rewards_pool: base + (remainder > 2n ? 1n : 0n),
    development_treasury_pool: base,
  };
}
export function calculateMicroActionQuote(action, costPfos) {
  if (typeof action !== 'string' || !action.trim() || action.length > 80) throw new RangeError('action must be 1-80 characters');
  assertNonNegativeInteger(costPfos, 'costPfos');
  return { action, costPfos, treasury: splitFourEqual(costPfos) };
}
/** Internal PFOs-only preview. It does not debit, credit, mint, or transfer anything. */
export function calculateRentalSettlement(rentalPricePfos, creatorShareBps) {
  assertNonNegativeInteger(rentalPricePfos, 'rentalPricePfos');
  if (typeof creatorShareBps !== 'bigint' || creatorShareBps < 0n || creatorShareBps > BPS_DENOMINATOR) throw new RangeError('creatorShareBps must be between 0 and 10000');
  const creatorPfosEntitlement = rentalPricePfos * creatorShareBps / BPS_DENOMINATOR;
  const platformFeePfos = rentalPricePfos - creatorPfosEntitlement;
  return { rentalPricePfos, totalPfosCharged: rentalPricePfos, pfosBurned: rentalPricePfos, creatorShareBps, creatorPfosEntitlement, platformFeePfos, treasury: splitFourEqual(platformFeePfos), pfoUnitsIssued: 0n };
}
export function pfoUnitToPfos(value) { assertNonNegativeInteger(value, 'pfoUnits'); return value * PFO_SUBUNITS_PER_UNIT; }
export function formatIntegerUnits(value, decimals) {
  if (!Number.isInteger(decimals) || decimals < 0 || decimals > 18) throw new RangeError('decimals must be 0-18');
  const sign = value < 0n ? '-' : '', absolute = value < 0n ? -value : value, scale = 10n ** BigInt(decimals);
  const whole = absolute / scale, fraction = (absolute % scale).toString().padStart(decimals,'0').replace(/0+$/,'');
  return fraction ? sign + whole + '.' + fraction : sign + whole;
}
