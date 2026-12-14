import { formatStroopsAsPi } from './pi-amounts.mjs';
import { calculatePlatformFeeQuote } from './pi-fee-quote.mjs';

const MAX_STROOPS = 9_223_372_036_854_775_807n;
const MAX_PERIODS = 120;

export function parseHorizonStroops(value) {
  let raw = null;
  if (typeof value === 'string' && /^\d{1,19}$/.test(value.trim())) raw = value.trim();
  if (typeof value === 'number' && Number.isSafeInteger(value) && value >= 0) raw = String(value);
  if (raw === null) return null;
  try {
    const amount = BigInt(raw);
    return amount >= 0n && amount <= MAX_STROOPS ? amount : null;
  } catch {
    return null;
  }
}

export function normalizeMainnetHorizonFeeStats(payload) {
  if (!payload || typeof payload !== 'object' || Array.isArray(payload)) return null;
  const baseFee = parseHorizonStroops(payload.last_ledger_base_fee);
  const charged = payload.fee_charged && typeof payload.fee_charged === 'object' && !Array.isArray(payload.fee_charged)
    ? payload.fee_charged
    : {};
  const p50 = parseHorizonStroops(charged.p50);
  const p95 = parseHorizonStroops(charged.p95);
  if (baseFee === null) return null;

  const selected = p95 !== null ? p95 : p50 !== null ? p50 : baseFee;
  const estimate = selected > baseFee ? selected : baseFee;
  return {
    lastLedger: typeof payload.last_ledger === 'string' || typeof payload.last_ledger === 'number'
      ? String(payload.last_ledger).slice(0, 40)
      : null,
    baseFeeStroops: baseFee.toString(),
    p50FeeStroops: p50?.toString() ?? null,
    p95FeeStroops: p95?.toString() ?? null,
    estimatedFeeStroops: estimate.toString(),
    estimateBasis: p95 !== null ? 'p95' : p50 !== null ? 'p50' : 'base_fee',
  };
}

export function calculateNetworkFeeImpact(amountPi, periodsInput, feeStatsInput, feeBpsInput = 0) {
  const platformQuote = calculatePlatformFeeQuote(amountPi, feeBpsInput);
  const feeStats = normalizeMainnetHorizonFeeStats(feeStatsInput);
  const rawPeriods = typeof periodsInput === 'number' || typeof periodsInput === 'string' ? String(periodsInput).trim() : '';
  if (!platformQuote || !feeStats || !/^[1-9]\d{0,2}$/.test(rawPeriods)) return null;
  const periods = Number(rawPeriods);
  if (!Number.isSafeInteger(periods) || periods > MAX_PERIODS) return null;

  const amount = BigInt(platformQuote.amountStroops);
  const perPaymentNetworkFee = BigInt(feeStats.estimatedFeeStroops);
  const totalAmount = amount * BigInt(periods);
  const totalNetworkFee = perPaymentNetworkFee * BigInt(periods);
  const totalUserOutlay = totalAmount + totalNetworkFee;
  if (totalAmount > MAX_STROOPS || totalNetworkFee > MAX_STROOPS || totalUserOutlay > MAX_STROOPS) return null;

  return {
    periods,
    platformQuote,
    feeStats,
    assumedOperationsPerPayment: 1,
    networkFeePerPaymentStroops: perPaymentNetworkFee.toString(),
    networkFeePerPaymentPi: formatStroopsAsPi(perPaymentNetworkFee.toString()),
    totalNetworkFeeStroops: totalNetworkFee.toString(),
    totalNetworkFeePi: formatStroopsAsPi(totalNetworkFee.toString()),
    totalAmountStroops: totalAmount.toString(),
    totalAmountPi: formatStroopsAsPi(totalAmount.toString()),
    totalUserOutlayStroops: totalUserOutlay.toString(),
    totalUserOutlayPi: formatStroopsAsPi(totalUserOutlay.toString()),
    networkFeeExceedsPaymentAmount: perPaymentNetworkFee >= amount,
    paymentViable: perPaymentNetworkFee < amount,
    quoteOnly: true,
    billingEnabled: false,
    note: 'Network fee is a separate protocol charge. Estimate uses the latest Horizon p95 fee when available, otherwise p50 or the ledger base fee, and assumes one operation per payment. It does not estimate Soroban resource or storage costs; contract calls require a live simulation.',
  };
}


export async function fetchMainnetHorizonFeeStats() {
  try {
    const response = await fetch('https://api.mainnet.minepi.com/fee_stats', {
      headers: { Accept: 'application/json' },
      cache: 'force-cache',
      next: { revalidate: 30 },
      signal: AbortSignal.timeout(5000),
    });
    if (!response.ok) return null;
    const payload = await response.json();
    return normalizeMainnetHorizonFeeStats(payload) ? payload : null;
  } catch {
    return null;
  }
}
