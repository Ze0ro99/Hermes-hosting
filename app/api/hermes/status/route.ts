import { NextRequest, NextResponse } from 'next/server';
import { openPiAppStudioSession, PI_APP_SESSION_COOKIE } from '@/lib/pi-appstudio-session.mjs';
import { exchangePiAccessToken } from '@/lib/pi-appstudio-auth.mjs';
import {
  getSupabaseServerHeaders,
  getSupabaseServerKey,
  getSupabaseServerKeyKind,
  getSupabaseServerUrl,
} from '@/lib/supabase-server-headers.mjs';
import { deriveHermesDeviceLiveness } from '@/lib/obsidian/hermes-liveness.mjs';

export const dynamic = 'force-dynamic';

function reply(body: unknown, status = 200) {
  return NextResponse.json(body, {
    status,
    headers: { 'Cache-Control': 'no-store, private', Vary: 'Cookie' },
  });
}

/** Owner-scoped read-only view; private Hermes rows never leave the server. */
export async function GET(request: NextRequest) {
  const sessionSecret = process.env.PI_APP_SESSION_SECRET;
  const cookieValue = request.cookies.get(PI_APP_SESSION_COOKIE)?.value;
  if (!sessionSecret || !cookieValue) {
    return reply({ authenticated: false, status: 'signed_out', paired: false }, 401);
  }
  const session = openPiAppStudioSession(cookieValue, sessionSecret);
  if (!session) return reply({ authenticated: false, status: 'signed_out', paired: false }, 401);

  let identity: Awaited<ReturnType<typeof exchangePiAccessToken>>;
  try {
    identity = await exchangePiAccessToken(session.sessionToken);
  } catch {
    return reply({ authenticated: false, status: 'identity_unavailable', paired: false }, 503);
  }
  if (identity.user.uid !== session.uid) {
    return reply({ authenticated: false, status: 'identity_mismatch', paired: false }, 401);
  }

  const base = getSupabaseServerUrl();
  const key = getSupabaseServerKey();
  const keyKind = getSupabaseServerKeyKind(key);
  if (
    !base ||
    !/^https:\/\/[a-z0-9-]+\.supabase\.co\/?$/i.test(base) ||
    !key ||
    (keyKind !== 'secret_key' && keyKind !== 'legacy_service_role_jwt')
  ) {
    return reply({ authenticated: true, status: 'unavailable', paired: false }, 503);
  }

  const query = new URLSearchParams({
    select: 'status,last_seen_at',
    owner_pi_uid: 'eq.' + identity.user.uid,
    status: 'eq.active',
    order: 'last_seen_at.desc',
    limit: '5',
  });
  try {
    const response = await fetch(base.replace(/\/$/, '') + '/rest/v1/hermes_runtime_devices?' + query.toString(), {
      method: 'GET',
      headers: { ...getSupabaseServerHeaders(key), Accept: 'application/json' },
      cache: 'no-store',
      signal: AbortSignal.timeout(6000),
    });
    if (!response.ok) return reply({ authenticated: true, status: 'unavailable', paired: false }, 503);
    const rows: unknown = await response.json();
    if (!Array.isArray(rows)) return reply({ authenticated: true, status: 'unavailable', paired: false }, 503);
    return reply({
      authenticated: true,
      ...deriveHermesDeviceLiveness(rows),
      heartbeatIntervalSeconds: 300,
      livenessWindowSeconds: 660,
      remoteExecution: false,
    });
  } catch {
    return reply({ authenticated: true, status: 'unavailable', paired: false }, 503);
  }
}
