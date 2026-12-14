import { NextRequest, NextResponse } from 'next/server';
import { calculatePlatformFeeQuote } from '@/lib/pi-fee-quote.mjs';
import { calculateNetworkFeeImpact, fetchMainnetHorizonFeeStats } from '@/lib/pi-horizon-fees.mjs';
import { formatStroopsAsPi } from '@/lib/pi-amounts.mjs';
import { readBoundedJsonObject } from '@/lib/bounded-json.mjs';

export const dynamic = 'force-dynamic';

export async function POST(request: NextRequest) {
  const parsed = await readBoundedJsonObject(request, 1024);
  if (!parsed.ok) return NextResponse.json({ ok: false, error: parsed.error }, { status: parsed.status });
  const amountPi = typeof parsed.value.amountPi === 'string' ? parsed.value.amountPi : '';
  const feeBps = Number(process.env.PLATFORM_FEE_BPS ?? '0');
  const quote = calculatePlatformFeeQuote(amountPi, feeBps);
  if (!quote) return NextResponse.json({ ok: false, error: 'Enter a positive Pi amount with up to 7 decimal places.' }, { status: 400 });

  const horizon = await fetchMainnetHorizonFeeStats();
  const impact = horizon ? calculateNetworkFeeImpact(amountPi, 1, horizon, feeBps) : null;
  const networkFee = impact ? {
    status: 'available',
    estimatePi: impact.networkFeePerPaymentPi,
    baseFeePi: formatStroopsAsPi(impact.feeStats.baseFeeStroops),
    p50FeePi: impact.feeStats.p50FeeStroops ? formatStroopsAsPi(impact.feeStats.p50FeeStroops) : null,
    p95FeePi: impact.feeStats.p95FeeStroops ? formatStroopsAsPi(impact.feeStats.p95FeeStroops) : null,
    totalNetworkFeePi: impact.totalNetworkFeePi,
    totalUserOutlayPi: impact.totalUserOutlayPi,
    estimateBasis: impact.feeStats.estimateBasis,
    lastLedger: impact.feeStats.lastLedger,
    assumedOperationsPerPayment: impact.assumedOperationsPerPayment,
    paymentViable: impact.paymentViable,
    networkFeeExceedsPaymentAmount: impact.networkFeeExceedsPaymentAmount,
    note: impact.note,
  } : {
    status: 'unavailable',
    estimatePi: null,
    totalNetworkFeePi: null,
    totalUserOutlayPi: null,
    paymentViable: false,
    networkFeeExceedsPaymentAmount: null,
    note: 'Pi Mainnet Horizon fee statistics are unavailable. No network-fee estimate can be shown; do not proceed with a payment until a fresh quote is available.',
  };

  return NextResponse.json({
    ok: true,
    quote,
    networkFee,
    note: 'Preview only. The platform service fee is amount-based and capped below the payment amount. Network fees are separate Pi protocol charges and are never silently deducted from the recipient amount. No Pi payment, transfer, or entitlement is created.',
  }, { headers: { 'Cache-Control': 'no-store' } });
}
