import { NextRequest, NextResponse } from 'next/server';
import { calculateSubscriptionFeePreview } from '@/lib/pi-fee-quote.mjs';
import { calculateNetworkFeeImpact, fetchMainnetHorizonFeeStats } from '@/lib/pi-horizon-fees.mjs';
import { formatStroopsAsPi } from '@/lib/pi-amounts.mjs';
import { readBoundedJsonObject } from '@/lib/bounded-json.mjs';

export const dynamic = 'force-dynamic';

export async function POST(request: NextRequest) {
  const parsed = await readBoundedJsonObject(request, 1024);
  if (!parsed.ok) return NextResponse.json({ ok: false, error: parsed.error }, { status: parsed.status });
  const pricePi = typeof parsed.value.pricePi === 'string' ? parsed.value.pricePi : '';
  const periods = typeof parsed.value.periods === 'string' || typeof parsed.value.periods === 'number'
    ? parsed.value.periods
    : '1';
  const feeBps = Number(process.env.PLATFORM_FEE_BPS ?? '0');
  const quote = calculateSubscriptionFeePreview(pricePi, periods, feeBps);
  if (!quote) return NextResponse.json({ ok: false, error: 'Enter a valid positive Pi amount and between 1 and 120 illustrative billing periods.' }, { status: 400 });

  const horizon = await fetchMainnetHorizonFeeStats();
  const impact = horizon ? calculateNetworkFeeImpact(pricePi, periods, horizon, feeBps) : null;
  const networkFee = impact ? {
    status: 'available',
    estimatePerPaymentPi: impact.networkFeePerPaymentPi,
    baseFeePi: formatStroopsAsPi(impact.feeStats.baseFeeStroops),
    p50FeePi: impact.feeStats.p50FeeStroops ? formatStroopsAsPi(impact.feeStats.p50FeeStroops) : null,
    p95FeePi: impact.feeStats.p95FeeStroops ? formatStroopsAsPi(impact.feeStats.p95FeeStroops) : null,
    totalNetworkFeePi: impact.totalNetworkFeePi,
    totalUserOutlayPi: impact.totalUserOutlayPi,
    estimateBasis: impact.feeStats.estimateBasis,
    lastLedger: impact.feeStats.lastLedger,
    assumedOperationsPerPayment: impact.assumedOperationsPerPayment,
    assumedPayments: impact.periods,
    paymentViablePerPeriod: null,
    horizonEstimateExceedsAmount: impact.networkFeeExceedsPaymentAmount,
    note: 'Horizon fee estimate only, assuming one operation per illustrative period. Actual Soroban resource and storage costs are not included and require a live contract simulation. Mainnet recurring billing is not available yet.',
  } : {
    status: 'unavailable',
    estimatePerPaymentPi: null,
    totalNetworkFeePi: null,
    totalUserOutlayPi: null,
    paymentViablePerPeriod: false,
    networkFeeExceedsPaymentAmount: null,
    note: 'Pi Mainnet Horizon fee statistics are unavailable. No network-fee estimate can be shown; do not proceed with a payment until a fresh quote is available.',
  };

  return NextResponse.json({
    ok: true,
    quote,
    networkFee,
    note: 'Illustrative quote only. The current reviewed contract designs do not establish a platform-fee split, and Mainnet recurring billing is unavailable until Pi publishes and enables its Mainnet subscription contract. No payment, allowance, or entitlement is created.',
  }, { headers: { 'Cache-Control': 'no-store' } });
}
