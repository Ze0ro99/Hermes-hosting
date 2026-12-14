import { BPS_DENOMINATOR, TREASURY_BUCKETS, type TreasuryBucket, assertNonNegativeInteger } from './constants';

export type MicroActionQuote = { action: string; costPfos: bigint; treasury: Record<TreasuryBucket, bigint>; };
export type RentalSettlementQuote = {
  rentalPricePfos: bigint; totalPfosCharged: bigint; pfosBurned: bigint; creatorShareBps: bigint;
  creatorPfosEntitlement: bigint; platformFeePfos: bigint;
  treasury: Record<TreasuryBucket, bigint>; pfoUnitsIssued: bigint;
};
function splitFourEqual(amount: bigint): Record<TreasuryBucket, bigint> {
  assertNonNegativeInteger(amount, 'amount');
  const count = BigInt(TREASURY_BUCKETS.length), base = amount / count, remainder = amount % count;
  const allocation = {} as Record<TreasuryBucket, bigint>;
  TREASURY_BUCKETS.forEach((bucket,index)=>{ allocation[bucket]=base+(BigInt(index)<remainder?1n:0n); });
  return allocation;
}
export function calculateMicroActionQuote(action: string, costPfos: bigint): MicroActionQuote {
  if (typeof action !== 'string' || !action.trim() || action.length > 80) throw new RangeError('action must be 1-80 characters');
  assertNonNegativeInteger(costPfos,'costPfos');
  return { action,costPfos,treasury:splitFourEqual(costPfos) };
}
/** PFO/PFOs internal-unit preview only; no payment, balance mutation or token action. */
export function calculateRentalSettlement(rentalPricePfos: bigint, creatorShareBps: bigint): RentalSettlementQuote {
  assertNonNegativeInteger(rentalPricePfos,'rentalPricePfos');
  if (creatorShareBps<0n || creatorShareBps>BPS_DENOMINATOR) throw new RangeError('creatorShareBps must be between 0 and 10000');
  const creatorPfosEntitlement=rentalPricePfos*creatorShareBps/BPS_DENOMINATOR;
  const platformFeePfos=rentalPricePfos-creatorPfosEntitlement;
  return { rentalPricePfos,totalPfosCharged:rentalPricePfos,pfosBurned:rentalPricePfos,creatorShareBps,creatorPfosEntitlement,platformFeePfos,treasury:splitFourEqual(platformFeePfos),pfoUnitsIssued:0n };
}
export function formatIntegerUnits(value: bigint, decimals: number): string {
  if (!Number.isInteger(decimals)||decimals<0||decimals>18) throw new RangeError('decimals must be 0-18');
  const sign=value<0n?'-':'',absolute=value<0n?-value:value,scale=10n**BigInt(decimals);
  const whole=absolute/scale,fraction=(absolute%scale).toString().padStart(decimals,'0').replace(/0+$/,'');
  return fraction?sign+whole+'.'+fraction:sign+whole;
}
