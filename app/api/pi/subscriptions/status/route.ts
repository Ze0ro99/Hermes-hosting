import { NextRequest, NextResponse } from 'next/server';
import { openPiAppStudioSession, PI_APP_SESSION_COOKIE } from '@/lib/pi-appstudio-session.mjs';
import { exchangePiAccessToken } from '@/lib/pi-appstudio-auth.mjs';
import { getPiGatewayReadiness } from '@/lib/pi-readiness.mjs';
import { getPiPaymentConfiguration, isPiSubscriptionLedgerReady, PI_MONTHLY_PASS } from '@/lib/pi-mainnet-payments.mjs';
import { getStoredPremiumEntitlement } from '@/lib/pi-monthly-entitlement.mjs';

export const dynamic = 'force-dynamic';

function reply(body: unknown, status = 200) {
  return NextResponse.json(body, { status, headers: { 'Cache-Control': 'no-store, private' } });
}

export async function GET(request: NextRequest) {
  const secret = process.env.PI_APP_SESSION_SECRET;
  const cookie = request.cookies.get(PI_APP_SESSION_COOKIE)?.value;
  const session = secret && cookie ? openPiAppStudioSession(cookie, secret) : null;
  const paymentsReady = getPiGatewayReadiness().paymentsEnabled &&
    getPiPaymentConfiguration().configured &&
    await isPiSubscriptionLedgerReady();
  if (!session) {
    return reply({
      authenticated: false,
      active: false,
      status: 'signed_out',
      paymentsReady,
      plan: { amountPi: PI_MONTHLY_PASS.amountPi, durationDays: PI_MONTHLY_PASS.durationDays },
    }, 401);
  }

  try {
    const identity = await exchangePiAccessToken(session.sessionToken);
    if (identity.user.uid !== session.uid) {
      return reply({ authenticated: false, active: false, status: 'identity_mismatch' }, 401);
    }

    const resolved = await getStoredPremiumEntitlement(identity.user.uid);
    if (resolved.status === 'ledger_unavailable') {
      return reply({ authenticated: true, active: false, status: 'ledger_unavailable' }, 503);
    }
    if (resolved.status === 'invalid_identity') {
      return reply({ authenticated: false, active: false, status: 'identity_mismatch' }, 401);
    }

    const entitlement = resolved.entitlement;
    const active = resolved.active === true;
    const source = entitlement?.source ?? null;
    return reply({
      authenticated: true,
      active,
      status: resolved.status,
      source,
      planKey: entitlement?.plan_key ?? null,
      startedAt: entitlement?.started_at ?? null,
      expiresAt: entitlement?.expires_at ?? null,
      paymentsReady,
      plan: { amountPi: PI_MONTHLY_PASS.amountPi, durationDays: PI_MONTHLY_PASS.durationDays },
      features: active ? [
        'advanced_event_and_map_ai_analysis',
        'application_improvement_recommendations',
        'agent_workbench',
      ] : [],
    });
  } catch {
    return reply({ authenticated: false, active: false, status: 'identity_unavailable' }, 503);
  }
}
