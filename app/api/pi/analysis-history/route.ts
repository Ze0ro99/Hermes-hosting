import { NextRequest, NextResponse } from 'next/server';
import { PI_APP_SESSION_COOKIE, openPiAppStudioSession } from '@/lib/pi-appstudio-session.mjs';
import { getPiMonthlyEntitlement } from '@/lib/pi-monthly-entitlement.mjs';
import { listPiAnalysisHistory } from '@/lib/pi-private-analysis-history.mjs';

const PI_AUTH_URL = 'https://api.minepi.com/v2/me';
const PI_OAUTH_SESSION_COOKIE = 'foresight_pi_oauth_session';

async function verifyPiSessionToken(token: string): Promise<string | null> {
  try {
    const response = await fetch(PI_AUTH_URL, {
      headers: { Authorization: 'Bearer ' + token, Accept: 'application/json' },
      cache: 'no-store',
      signal: AbortSignal.timeout(5000),
    });
    if (!response.ok) return null;
    const identity = await response.json() as { uid?: unknown };
    return typeof identity.uid === 'string' && identity.uid.length > 0 && identity.uid.length <= 160
      ? identity.uid
      : null;
  } catch {
    return null;
  }
}

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const maxDuration = 20;

export async function GET(req: NextRequest) {
  const sessionSecret = process.env.PI_APP_SESSION_SECRET || '';
  if (sessionSecret.length < 32) {
    return NextResponse.json({ ok: false, error: 'Pi session verification is not configured.' }, {
      status: 503,
      headers: { 'Cache-Control': 'no-store' },
    });
  }

  const sessionCookie = req.cookies.get(PI_APP_SESSION_COOKIE)?.value
    || req.cookies.get(PI_OAUTH_SESSION_COOKIE)?.value
    || '';
  const session = openPiAppStudioSession(sessionCookie, sessionSecret);
  if (!session) {
    return NextResponse.json({ ok: false, error: 'Sign in with Pi Browser to view your private analysis history.' }, {
      status: 401,
      headers: { 'Cache-Control': 'no-store' },
    });
  }

  const verifiedUid = await verifyPiSessionToken(session.sessionToken);
  if (!verifiedUid || verifiedUid !== session.uid) {
    return NextResponse.json({ ok: false, error: 'Pi could not verify this session. Sign in again and retry.' }, {
      status: 401,
      headers: { 'Cache-Control': 'no-store' },
    });
  }

  const entitlement = await getPiMonthlyEntitlement(session.uid);
  if (entitlement.status === 'ledger_unavailable') {
    return NextResponse.json({ ok: false, error: 'The secure subscription ledger is unavailable.' }, {
      status: 503,
      headers: { 'Cache-Control': 'no-store' },
    });
  }
  if (!entitlement.active) {
    return NextResponse.json({ ok: false, error: 'An active Pro subscription is required to view private analysis history.' }, {
      status: 402,
      headers: { 'Cache-Control': 'no-store' },
    });
  }

  const rawLimit = req.nextUrl.searchParams.get('limit');
  const limit = rawLimit === null ? 20 : Number(rawLimit);
  if (!Number.isInteger(limit) || limit < 1 || limit > 50) {
    return NextResponse.json({ ok: false, error: 'History limit must be between 1 and 50.' }, {
      status: 400,
      headers: { 'Cache-Control': 'no-store' },
    });
  }

  const result = await listPiAnalysisHistory({ uid: session.uid, limit });
  if (!result.ok) {
    return NextResponse.json({ ok: false, error: 'Private analysis history is temporarily unavailable.' }, {
      status: 503,
      headers: { 'Cache-Control': 'no-store' },
    });
  }

  return NextResponse.json({
    ok: true,
    access: 'active_pi_entitlement',
    retentionDays: 30,
    snapshots: result.snapshots,
  }, { headers: { 'Cache-Control': 'no-store' } });
}
