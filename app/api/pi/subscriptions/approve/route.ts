import { NextRequest, NextResponse } from 'next/server';
import { exchangePiAccessToken } from '@/lib/pi-appstudio-auth.mjs';
import { getPiGatewayReadiness } from '@/lib/pi-readiness.mjs';
import {
  getPiPaymentConfiguration,
  isPiSubscriptionLedgerReady,
  PiPaymentError,
  piPlatformRequest,
  readPiPayment,
  recordPiSubscriptionPaymentIntent,
  readPiSubscriptionPaymentIntent,
  recordPiSubscriptionNetworkFeeSnapshot,
  validateMonthlyPayment,
} from '@/lib/pi-mainnet-payments.mjs';
import { readBoundedJsonObject } from '@/lib/bounded-json.mjs';
import { fetchMainnetHorizonFeeStats } from '@/lib/pi-horizon-fees.mjs';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

function reply(body: unknown, status = 200) {
  return NextResponse.json(body, { status, headers: { 'Cache-Control': 'no-store, private' } });
}

async function captureNetworkFeeEstimate(uid: string, paymentId: string) {
  try {
    const feeStats = await fetchMainnetHorizonFeeStats();
    if (!feeStats) return { status: 'unavailable' as const, estimate: null };

    const recorded = await recordPiSubscriptionNetworkFeeSnapshot({
      uid,
      paymentId,
      feeStats,
    });
    return {
      status: recorded.status,
      estimate: recorded.snapshot ? {
        estimatePi: recorded.snapshot.estimatePi,
        baseFeePi: recorded.snapshot.baseFeePi,
        estimateBasis: recorded.snapshot.estimateBasis,
        lastLedger: recorded.snapshot.lastLedger,
        quotedAt: recorded.snapshot.quotedAt,
      } : null,
    };
  } catch {
    // The Horizon quote is an audit aid, never a prerequisite for U2A approval.
    return { status: 'unavailable' as const, estimate: null };
  }
}

export async function POST(request: NextRequest) {
  const token = request.headers.get('authorization')?.match(/^Bearer\s+(\S{20,8192})$/i)?.[1];
  if (!token) return reply({ ok: false, error: 'Sign in with Pi and grant the payments permission first.' }, 401);

  const parsed = await readBoundedJsonObject(request, 2048);
  if (!parsed.ok) return reply({ ok: false, error: parsed.error }, parsed.status);
  const paymentId = typeof parsed.value.paymentId === 'string' ? parsed.value.paymentId.trim() : '';
  if (!/^[A-Za-z0-9_-]{8,160}$/.test(paymentId)) {
    return reply({ ok: false, error: 'A valid Pi payment identifier is required.' }, 400);
  }

  try {
    const readiness = getPiGatewayReadiness();
    const config = getPiPaymentConfiguration();
    if (!readiness.paymentsEnabled || !config.configured) {
      return reply({ ok: false, error: 'Mainnet payments are not enabled for this app yet. Complete the Pi App Wallet and Incoming Multisig setup first.' }, 503);
    }

    if (!(await isPiSubscriptionLedgerReady())) {
      return reply({ ok: false, error: 'The monthly subscription ledger migration is not applied or is unavailable. No Pi payment has been approved.' }, 503);
    }

    const identity = await exchangePiAccessToken(token);
    if (!identity.scopes.includes('payments')) {
      return reply({ ok: false, error: 'The Pi payments permission was not granted. Authenticate again and approve the payments scope.' }, 403);
    }
    const storedIntent = await readPiSubscriptionPaymentIntent({
      uid: identity.user.uid,
      paymentId,
    });
    const expectedWalletAddress = storedIntent?.receivingWalletAddress ?? config.walletAddress;
    const payment = await readPiPayment(paymentId, config);
    const validation = validateMonthlyPayment(payment, identity.user.uid, expectedWalletAddress);
    if (!validation.ok) return reply({ ok: false, error: validation.error }, 422);
    if (payment.status?.developer_completed === true) {
      return reply({ ok: false, error: 'This payment is already completed. Refresh your subscription status instead of approving it again.' }, 409);
    }
    if (payment.status?.developer_approved === true) {
      const intent = await recordPiSubscriptionPaymentIntent({
        uid: identity.user.uid,
        paymentId,
        status: 'approved',
        walletAddress: expectedWalletAddress,
        metadata: payment.metadata,
      });
      const networkFeeEstimate = await captureNetworkFeeEstimate(identity.user.uid, paymentId);
      return reply({ ok: true, approved: true, paymentId, idempotent: true, intent, networkFeeEstimate });
    }

    const approved = await piPlatformRequest(
      `/payments/${encodeURIComponent(paymentId)}/approve`,
      { apiKey: config.apiKey, method: 'POST' },
    );
    if (approved.status?.developer_approved !== true) {
      throw new PiPaymentError('Pi did not confirm server-side payment approval.', 502);
    }
    const intent = await recordPiSubscriptionPaymentIntent({
      uid: identity.user.uid,
      paymentId,
      status: 'approved',
      walletAddress: expectedWalletAddress,
      metadata: payment.metadata,
    });
    const networkFeeEstimate = await captureNetworkFeeEstimate(identity.user.uid, paymentId);
    return reply({ ok: true, approved: true, paymentId, intent, networkFeeEstimate });
  } catch (error) {
    const status = error instanceof PiPaymentError
      ? error.status
      : error instanceof Error && 'status' in error && typeof error.status === 'number' ? error.status : 502;
    return reply({ ok: false, error: error instanceof Error ? error.message : 'Payment approval failed.' }, status);
  }
}
