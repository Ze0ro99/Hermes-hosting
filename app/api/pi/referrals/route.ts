import { NextRequest, NextResponse } from 'next/server';
import { openPiAppStudioSession, PI_APP_SESSION_COOKIE } from '@/lib/pi-appstudio-session.mjs';
import { exchangePiAccessToken } from '@/lib/pi-appstudio-auth.mjs';
import { registerPiReferralUser, getPiReferralDashboard, isValidPiReferralCode } from '@/lib/pi-referrals.mjs';
import { readBoundedJsonObject } from '@/lib/bounded-json.mjs';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const PI_OAUTH_SESSION_COOKIE = 'foresight_pi_oauth_session';

function reply(body: unknown, status = 200) {
  return NextResponse.json(body, { status, headers: { 'Cache-Control': 'no-store, private' } });
}

async function verifiedPiUid(request: NextRequest) {
  const secret = process.env.PI_APP_SESSION_SECRET;
  if (!secret || secret.length < 32) return null;

  const encryptedSessions = [
    request.cookies.get(PI_APP_SESSION_COOKIE)?.value,
    request.cookies.get(PI_OAUTH_SESSION_COOKIE)?.value,
  ];

  for (const encrypted of encryptedSessions) {
    if (!encrypted) continue;
    const session = openPiAppStudioSession(encrypted, secret);
    if (!session) continue;

    try {
      const identity = await exchangePiAccessToken(session.sessionToken);
      if (identity.user.uid === session.uid) return identity.user.uid;
    } catch {
      // A stale cookie must not block a second, independently valid Pi session.
    }
  }

  return null;
}

/** Private referral dashboard for the currently verified Pioneer only. */
export async function GET(request: NextRequest) {
  try {
    const uid = await verifiedPiUid(request);
    if (!uid) return reply({ authenticated: false, error: 'Sign in with Pi to view referral rewards.' }, 401);
    const dashboard = await getPiReferralDashboard(uid);
    if (typeof dashboard.referralCode !== 'string') {
      return reply({ authenticated: true, enrolled: false, error: 'Referral enrollment is not available yet.' }, 409);
    }
    return reply({ authenticated: true, enrolled: true, ...dashboard });
  } catch {
    return reply({ authenticated: false, error: 'Referral information is temporarily unavailable.' }, 503);
  }
}

/** Enrollment is allowed only after a fresh server-side Pi Platform identity check. */
export async function POST(request: NextRequest) {
  if (request.headers.get('origin') !== request.nextUrl.origin) {
    return reply({ ok: false, error: 'Same-origin enrollment is required.' }, 403);
  }

  const parsed = await readBoundedJsonObject(request, 1024);
  if (!parsed.ok) return reply({ ok: false, error: parsed.error }, parsed.status);

  const rawCode = parsed.value.referralCode;
  if (rawCode !== undefined && rawCode !== null && rawCode !== '') {
    if (typeof rawCode !== 'string' || !isValidPiReferralCode(rawCode)) {
      return reply({ ok: false, referralStatus: 'invalid_code', error: 'The referral code is invalid.' }, 400);
    }
  }

  try {
    const uid = await verifiedPiUid(request);
    if (!uid) return reply({ ok: false, error: 'A verified Pi sign-in session is required.' }, 401);

    const registration = await registerPiReferralUser({
      uid,
      referralCode: typeof rawCode === 'string' ? rawCode : null,
    });
    return reply({
      ok: registration.ok === true,
      referralStatus: registration.referral_status ?? 'unavailable',
      referralCode: registration.referral_code ?? null,
      qualifiedReferrals: registration.qualified_referrals ?? 0,
      rewardsGrantedNow: registration.awards_granted_now ?? 0,
    });
  } catch {
    return reply({ ok: false, error: 'Referral enrollment could not be saved. Please retry.' }, 503);
  }
}
