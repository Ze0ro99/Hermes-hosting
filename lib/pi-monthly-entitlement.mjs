import { getSupabaseServerHeaders, getSupabaseServerKey, getSupabaseServerKeyKind, getSupabaseServerUrl } from './supabase-server-headers.mjs';

export const PI_MONTHLY_PLAN_KEY = 'monthly-30d';
export const HERMES_SUBSCRIPTION_SOURCE = 'hermes_verified_runtime';

export function isSubscriptionEnforcementEnabled(env = process.env) {
  return env.PI_MAINNET_PAYMENTS_ENABLED === 'true';
}

function hasFutureExpiry(row, now = Date.now()) {
  if (!row || typeof row !== 'object' || row.status !== 'active') return false;
  if (typeof row.expires_at !== 'string') return false;
  const expiresAt = Date.parse(row.expires_at);
  return Number.isFinite(expiresAt) && expiresAt > now;
}

export function isActivePiMonthlyEntitlement(row, now = Date.now()) {
  return Boolean(
    row &&
    typeof row === 'object' &&
    row.plan_key === PI_MONTHLY_PLAN_KEY &&
    hasFutureExpiry(row, now)
  );
}

export function isActiveHermesSubscriptionEntitlement(row, now = Date.now()) {
  return Boolean(
    row &&
    typeof row === 'object' &&
    row.source === HERMES_SUBSCRIPTION_SOURCE &&
    hasFutureExpiry(row, now)
  );
}

/**
 * Resolve paid Pi or earned Hermes Premium access from private server-side
 * ledgers. A valid entitlement in either ledger grants the same app features.
 * If neither ledger confirms access and either lookup fails, fail closed.
 */
export async function getStoredPremiumEntitlement(uid, fetchImpl = fetch, now = Date.now()) {
  if (typeof uid !== 'string' || uid.trim().length < 1 || uid.length > 256) {
    return { status: 'invalid_identity', active: false, entitlement: null };
  }

  const base = getSupabaseServerUrl();
  const key = getSupabaseServerKey();
  const keyKind = getSupabaseServerKeyKind(key);
  if (!base || !key || (keyKind !== 'secret_key' && keyKind !== 'legacy_service_role_jwt')) {
    return { status: 'ledger_unavailable', active: false, entitlement: null };
  }

  const headers = { ...getSupabaseServerHeaders(key), Accept: 'application/json' };
  const paidQuery = new URLSearchParams({
    select: 'plan_key,status,started_at,expires_at,last_payment_id,entitlement_source',
    owner_pi_uid: `eq.${uid}`,
    status: 'eq.active',
    order: 'expires_at.desc',
    limit: '1',
  });
  const hermesQuery = new URLSearchParams({
    select: 'source,status,starts_at,expires_at',
    owner_pi_uid: `eq.${uid}`,
    source: `eq.${HERMES_SUBSCRIPTION_SOURCE}`,
    status: 'eq.active',
    order: 'expires_at.desc',
    limit: '1',
  });

  async function readRows(table, query) {
    try {
      const response = await fetchImpl(`${base.replace(/\/$/, '')}/rest/v1/${table}?${query.toString()}`, {
        method: 'GET',
        headers,
        cache: 'no-store',
        signal: AbortSignal.timeout(6000),
      });
      if (!response.ok) return { ok: false, row: null };
      const rows = await response.json();
      if (!Array.isArray(rows)) return { ok: false, row: null };
      return { ok: true, row: rows[0] ?? null };
    } catch {
      return { ok: false, row: null };
    }
  }

  const [paidResult, hermesResult] = await Promise.all([
    readRows('pi_subscription_entitlements', paidQuery),
    readRows('hermes_subscription_entitlements', hermesQuery),
  ]);

  const candidates = [];
  if (paidResult.ok && isActivePiMonthlyEntitlement(paidResult.row, now)) {
    candidates.push({
      ...paidResult.row,
      source: paidResult.row.entitlement_source === 'mixed' ||
        (paidResult.row.entitlement_source === 'referral' && Boolean(paidResult.row.last_payment_id))
        ? 'combined_paid_and_referral'
        : paidResult.row.entitlement_source === 'referral'
          ? 'referral_reward'
          : 'pi_paid',
    });
  }
  if (hermesResult.ok && isActiveHermesSubscriptionEntitlement(hermesResult.row, now)) {
    candidates.push({
      plan_key: PI_MONTHLY_PLAN_KEY,
      status: 'active',
      started_at: hermesResult.row.starts_at ?? null,
      expires_at: hermesResult.row.expires_at,
      last_payment_id: null,
      source: HERMES_SUBSCRIPTION_SOURCE,
    });
  }

  if (candidates.length) {
    candidates.sort((a, b) => Date.parse(b.expires_at) - Date.parse(a.expires_at));
    return { status: 'active', active: true, entitlement: candidates[0] };
  }

  if (!paidResult.ok || !hermesResult.ok) {
    return { status: 'ledger_unavailable', active: false, entitlement: null };
  }

  const row = paidResult.row || hermesResult.row;
  return {
    status: row ? 'expired' : 'not_subscribed',
    active: false,
    entitlement: null,
  };
}

/** Resolve premium access for server-side feature gates; never trust a client flag. */
export async function getPiMonthlyEntitlement(uid, fetchImpl = fetch, now = Date.now(), env = process.env) {
  if (typeof uid !== 'string' || uid.trim().length < 1 || uid.length > 256) {
    return { status: 'invalid_identity', active: false, entitlement: null };
  }

  // Preserve the existing pre-checkout rollout behavior. Once enforcement is
  // enabled, either a completed Pi pass or an earned Hermes pass is accepted.
  if (!isSubscriptionEnforcementEnabled(env)) {
    return { status: 'rollout_disabled', active: true, entitlement: null };
  }

  return getStoredPremiumEntitlement(uid, fetchImpl, now);
}
