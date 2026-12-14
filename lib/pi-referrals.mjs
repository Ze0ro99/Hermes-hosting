import {
  getSupabaseServerHeaders,
  getSupabaseServerKey,
  getSupabaseServerKeyKind,
  getSupabaseServerUrl,
} from './supabase-server-headers.mjs';

function privateSupabaseConfig() {
  const base = getSupabaseServerUrl();
  const key = getSupabaseServerKey();
  const kind = getSupabaseServerKeyKind(key);
  if (!base || !key || (kind !== 'secret_key' && kind !== 'legacy_service_role_jwt')) {
    throw new Error('The private referral service is unavailable.');
  }
  return {
    base: base.replace(/\/$/, ''),
    headers: { ...getSupabaseServerHeaders(key), 'Content-Type': 'application/json', Accept: 'application/json' },
  };
}

async function callReferralRpc(name, args, fetchImpl = fetch) {
  const { base, headers } = privateSupabaseConfig();
  let response;
  try {
    response = await fetchImpl(`${base}/rest/v1/rpc/${name}`, {
      method: 'POST',
      headers,
      body: JSON.stringify(args),
      cache: 'no-store',
      signal: AbortSignal.timeout(8000),
    });
  } catch {
    throw new Error('The private referral service could not be reached.');
  }
  if (!response.ok) throw new Error('The private referral service rejected the request.');
  const payload = await response.json().catch(() => null);
  if (!payload || typeof payload !== 'object' || Array.isArray(payload)) {
    throw new Error('The private referral service returned an invalid response.');
  }
  return payload;
}

export function isValidPiReferralCode(value) {
  return typeof value === 'string' && /^[A-F0-9]{16}$/i.test(value.trim());
}

/** @param {{ uid: string, referralCode?: string | null }} params */
export async function registerPiReferralUser({ uid, referralCode = null }, fetchImpl = fetch) {
  if (typeof uid !== 'string' || uid.trim().length < 3 || uid.length > 160) {
    throw new Error('A verified Pi identity is required.');
  }
  const code = typeof referralCode === 'string' && referralCode.trim()
    ? referralCode.trim().toUpperCase()
    : null;
  if (code !== null && !isValidPiReferralCode(code)) {
    return { ok: false, referral_status: 'invalid_code' };
  }
  return callReferralRpc('register_pi_referral_user', {
    p_pi_uid: uid,
    p_referral_code: code,
  }, fetchImpl);
}

export async function getPiReferralDashboard(uid, fetchImpl = fetch) {
  if (typeof uid !== 'string' || uid.trim().length < 3 || uid.length > 160) {
    throw new Error('A verified Pi identity is required.');
  }
  return callReferralRpc('get_pi_referral_dashboard', {
    p_pi_uid: uid,
  }, fetchImpl);
}
