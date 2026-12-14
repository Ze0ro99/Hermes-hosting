import { NextRequest, NextResponse } from 'next/server';
import { getPiGatewayReadiness } from '@/lib/pi-readiness.mjs';
import { getPiVerificationNote } from '@/lib/pi-verification-status.mjs';
import { readBoundedJsonObject } from '@/lib/bounded-json.mjs';
import { getMainnetReleaseReadinessSnapshot } from '@/lib/pi-mainnet-payments.mjs';

export const dynamic = 'force-dynamic';

const PI_ME_URL = 'https://api.minepi.com/v2/me';
const MAX_AUTH_BODY_BYTES = 2048;

function noStore(body: unknown, status = 200) {
  return NextResponse.json(body, { status, headers: { 'Cache-Control': 'no-store' } });
}

export async function GET() {
  const readiness = getPiGatewayReadiness();
  const backendReadiness = await getMainnetReleaseReadinessSnapshot();
  const paymentsEnabled = readiness.paymentsEnabled && backendReadiness.subscriptionLedgerReady;
  const paymentEvidence = paymentsEnabled
    ? backendReadiness.paymentEvidence
    : { checked: false, verified: false, completedAt: null };
  return noStore({
    service: 'Pi identity',
    network: 'Pi Network',
    status: readiness.mainnetIdentityReady ? 'configured' : 'setup_incomplete',
    identityReady: readiness.mainnetIdentityReady,
    paymentsEnabled,
    a2uEnabled: false,
    signingEnabled: false,
    transfersEnabled: false,
    x402SettlementEnabled: false,
    note: getPiVerificationNote({
      paymentsEnabled,
      paymentEvidenceChecked: paymentEvidence.checked,
      paymentEvidenceVerified: paymentEvidence.verified,
    }),
  });
}

/** Verify a Pioneer access token only. This route never approves payments or signs transactions. */
export async function POST(request: NextRequest) {
  const origin = request.headers.get('origin');
  if (origin && origin !== request.nextUrl.origin) {
    return noStore({ verified: false, error: 'Same-origin identity verification is required.' }, 403);
  }

  const parsed = await readBoundedJsonObject(request, MAX_AUTH_BODY_BYTES);
  if (!parsed.ok) return noStore({ verified: false, error: parsed.error }, parsed.status);
  if (parsed.value.action !== 'auth_me') {
    return noStore({
      verified: false,
      status: 'financial_operations_disabled',
      error: 'This endpoint is reserved for identity verification. Use the dedicated, server-verified monthly checkout endpoints for payments.',
    }, 403);
  }

  const token = request.headers.get('authorization')?.match(/^Bearer\s+(\S{20,4096})$/i)?.[1];
  if (!token) return noStore({ verified: false, error: 'A valid Pi access token is required.' }, 401);

  try {
    const response = await fetch(PI_ME_URL, {
      method: 'GET',
      headers: { Authorization: 'Bearer ' + token, Accept: 'application/json' },
      cache: 'no-store',
      signal: AbortSignal.timeout(5000),
    });
    if (!response.ok) {
      return noStore({ verified: false, error: response.status === 401 ? 'Pi session is invalid or expired.' : 'Pi identity service is temporarily unavailable.' }, response.status === 401 ? 401 : 503);
    }
    const identity = await response.json() as { uid?: unknown; username?: unknown };
    if (typeof identity.uid !== 'string' || identity.uid.length < 1 || identity.uid.length > 160 ||
        typeof identity.username !== 'string' || identity.username.length < 1 || identity.username.length > 100) {
      return noStore({ verified: false, error: 'Pi returned an invalid identity response.' }, 502);
    }
    return noStore({ verified: true, status: 'identity_verified', user: { uid: identity.uid, username: identity.username } });
  } catch {
    return noStore({ verified: false, error: 'Pi identity service could not be reached. Please retry.' }, 503);
  }
}
