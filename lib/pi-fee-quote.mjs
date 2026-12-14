import { formatStroopsAsPi } from './pi-amounts.mjs';

const MAX_FEE_BPS = 10_000;
const STROOPS_PER_PI = 10_000_000n;
const MAX_STROOPS = 9_223_372_036_854_775_807n;
const MAX_PREVIEW_PERIODS = 120;

export function parsePiAmountToStroops(amountPi) {
  const raw = typeof amountPi === 'string' || typeof amountPi === 'number' ? String(amountPi).trim() : '';
  if (!/^(?:0|[1-9]\d*)(?:\.\d{1,7})?$/.test(raw)) return null;
  const [whole, fraction = ''] = raw.split('.');
  const amount = BigInt(whole) * STROOPS_PER_PI + BigInt((fraction + '0000000').slice(0, 7));
  if (amount <= 0n || amount > MAX_STROOPS) return null;
  return amount;
}

export function normalizePlatformFeeBps(value) {
  const raw = typeof value === 'number' ? String(value) : typeof value === 'string' ? value.trim() : '0';
  if (!/^\d{1,8}$/.test(raw)) return { feeBps: 0, configured: false, rateWasCapped: false };
  const parsed = Number(raw);
  if (!Number.isSafeInteger(parsed) || parsed < 0) return { feeBps: 0, configured: false, rateWasCapped: false };
  return {
    feeBps: Math.min(MAX_FEE_BPS, parsed),
    configured: true,
    rateWasCapped: parsed > MAX_FEE_BPS,
  };
}

export function calculatePlatformFeeQuote(amountPi, feeBpsInput = 0) {
  const amount = parsePiAmountToStroops(amountPi);
  if (amount === null) return null;
  const normalized = normalizePlatformFeeBps(feeBpsInput);
  const calculatedFee = (amount * BigInt(normalized.feeBps)) / 10_000n;
  // Always leave at least one stroop for the recipient. Tiny payments therefore
  // produce a zero platform fee instead of being consumed entirely by fees.
  const maximumFee = amount > 0n ? amount - 1n : 0n;
  const fee = calculatedFee > maximumFee ? maximumFee : calculatedFee;
  const net = amount - fee;
  return {
    amountStroops: amount.toString(),
    platformFeeStroops: fee.toString(),
    netAmountStroops: net.toString(),
    amountPi: formatStroopsAsPi(amount.toString()),
    platformFeePi: formatStroopsAsPi(fee.toString()),
    netAmountPi: formatStroopsAsPi(net.toString()),
    feeBps: normalized.feeBps,
    feeRatePercent: (normalized.feeBps / 100).toFixed(2),
    configured: normalized.configured,
    rateWasCapped: normalized.rateWasCapped,
    feeNeverExceedsAmount: fee < amount,
    recipientAlwaysReceivesAtLeastOneStroop: net >= 1n,
    quoteOnly: true,
  };
}

export function calculateSubscriptionFeePreview(pricePi, periodsInput, feeBpsInput = 0) {
  const perPeriod = calculatePlatformFeeQuote(pricePi, feeBpsInput);
  const rawPeriods = typeof periodsInput === 'number' ? String(periodsInput) : typeof periodsInput === 'string' ? periodsInput.trim() : '';
  if (!perPeriod || !/^[1-9]\d{0,2}$/.test(rawPeriods)) return null;
  const periods = Number(rawPeriods);
  if (!Number.isSafeInteger(periods) || periods > MAX_PREVIEW_PERIODS) return null;

  const totalAmount = BigInt(perPeriod.amountStroops) * BigInt(periods);
  const totalFee = BigInt(perPeriod.platformFeeStroops) * BigInt(periods);
  const totalNet = totalAmount - totalFee;
  if (totalAmount > MAX_STROOPS || totalFee > MAX_STROOPS || totalNet > MAX_STROOPS) return null;

  return {
    periods,
    perPeriod,
    totalAmountStroops: totalAmount.toString(),
    totalPlatformFeeStroops: totalFee.toString(),
    totalNetAmountStroops: totalNet.toString(),
    totalAmountPi: formatStroopsAsPi(totalAmount.toString()),
    totalPlatformFeePi: formatStroopsAsPi(totalFee.toString()),
    totalNetAmountPi: formatStroopsAsPi(totalNet.toString()),
    feeBps: perPeriod.feeBps,
    quoteOnly: true,
    billingEnabled: false,
    mainnetSubscriptionContractAvailable: false,
  };
}
