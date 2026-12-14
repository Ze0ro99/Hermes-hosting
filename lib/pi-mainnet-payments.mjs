import { PI_PLATFORM_API_BASE } from './pi-appstudio-auth.mjs';
import { formatStroopsAsPi } from './pi-amounts.mjs';
import { normalizeMainnetHorizonFeeStats } from './pi-horizon-fees.mjs';

export const PI_MONTHLY_PASS = Object.freeze({
  planKey: 'monthly-30d',
  amountPi: 0.0001,
  amountStroops: 1000n,
  durationDays: 30,
  memo: 'Foresight Paths Premium — 30 days',
  metadata: Object.freeze({
    app: 'foresight-paths-mainnet',
    planKey: 'monthly-30d',
    durationDays: 30,
    schemaVersion: 1,
  }),
});

/**
 * Build a server-side audit snapshot of the public Pi Mainnet Horizon fee
 * estimate. This is not a fee debit, an SDK override, or a guarantee of the
 * final amount shown by the Pioneer wallet.
 */
export function buildPiSubscriptionNetworkFeeSnapshot(feeStats, quotedAt = new Date()) {
  const normalized = normalizeMainnetHorizonFeeStats(feeStats);
  if (!normalized) return null;

  const quotedDate = quotedAt instanceof Date
    ? quotedAt
    : typeof quotedAt === 'string'
      ? new Date(quotedAt)
      : null;
  if (!(quotedDate instanceof Date) || !Number.isFinite(quotedDate.getTime())) return null;

  return {
    baseFeeStroops: normalized.baseFeeStroops,
    p50FeeStroops: normalized.p50FeeStroops,
    p95FeeStroops: normalized.p95FeeStroops,
    estimatedFeeStroops: normalized.estimatedFeeStroops,
    estimateBasis: normalized.estimateBasis,
    lastLedger: normalized.lastLedger,
    quotedAt: quotedDate.toISOString(),
    estimatePi: formatStroopsAsPi(normalized.estimatedFeeStroops),
    baseFeePi: formatStroopsAsPi(normalized.baseFeeStroops),
  };
}

/**
 * Persist the first live Horizon fee estimate associated with an already
 * approved U2A payment intent. This operation is deliberately fail-soft:
 * quote persistence must never block Pi's approval/completion handshake.
 */
export async function recordPiSubscriptionNetworkFeeSnapshot({
  uid,
  paymentId,
  feeStats,
  quotedAt = new Date(),
}) {
  if (typeof uid !== 'string' || uid.trim().length < 1 || uid.length > 160 ||
      typeof paymentId !== 'string' || !/^[A-Za-z0-9_-]{8,160}$/.test(paymentId)) {
    return { status: 'not_recorded', snapshot: null };
  }

  const snapshot = buildPiSubscriptionNetworkFeeSnapshot(feeStats, quotedAt);
  if (!snapshot) return { status: 'unavailable', snapshot: null };

  try {
    const {
      getSupabaseServerHeaders,
      getSupabaseServerKey,
      getSupabaseServerKeyKind,
      getSupabaseServerUrl,
    } = await import('./supabase-server-headers.mjs');
    const base = getSupabaseServerUrl();
    const key = getSupabaseServerKey();
    const keyKind = getSupabaseServerKeyKind(key);
    if (!base || !key || (keyKind !== 'secret_key' && keyKind !== 'legacy_service_role_jwt')) {
      return { status: 'not_recorded', snapshot: null };
    }

    const response = await fetch(`${base.replace(/\/$/, '')}/rest/v1/rpc/record_pi_subscription_network_fee_estimate`, {
      method: 'POST',
      headers: {
        ...getSupabaseServerHeaders(key),
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
      body: JSON.stringify({
        p_pi_uid: uid,
        p_payment_id: paymentId,
        p_base_fee_stroops: snapshot.baseFeeStroops,
        p_p50_fee_stroops: snapshot.p50FeeStroops,
        p_p95_fee_stroops: snapshot.p95FeeStroops,
        p_estimated_fee_stroops: snapshot.estimatedFeeStroops,
        p_estimate_basis: snapshot.estimateBasis,
        p_last_ledger: snapshot.lastLedger,
      }),
      cache: 'no-store',
      signal: AbortSignal.timeout(5000),
    });
    if (!response.ok) return { status: 'not_recorded', snapshot: null };

    const payload = await response.json().catch(() => null);
    const row = Array.isArray(payload) ? payload[0] : payload;
    if (!row || row.ok !== true || row.payment_id !== paymentId ||
        !['recorded', 'already_recorded'].includes(row.status)) {
      return { status: 'not_recorded', snapshot: null };
    }
    return {
      status: row.status,
      snapshot: {
        ...snapshot,
        idempotent: row.idempotent === true,
      },
    };
  } catch {
    return { status: 'not_recorded', snapshot: null };
  }
}

export class PiPaymentError extends Error {
  constructor(message, status = 502) {
    super(message);
    this.name = 'PiPaymentError';
    this.status = status;
  }
}

export function getPiPaymentConfiguration(env = process.env) {
  const apiKey = typeof env.PI_API_KEY === 'string' && env.PI_API_KEY.trim()
    ? env.PI_API_KEY.trim()
    : typeof env.PINETWORK_API_KEY === 'string' ? env.PINETWORK_API_KEY.trim() : '';
  const walletAddress = typeof env.PI_APP_WALLET_ADDRESS === 'string'
    ? env.PI_APP_WALLET_ADDRESS.trim()
    : '';
  const enabled = env.PI_MAINNET_PAYMENTS_ENABLED === 'true';
  const mainnetApproved = env.PI_MAINNET_PAYMENTS_APPROVED === 'true';
  const paymentIntentLedgerReady = env.PI_PAYMENT_INTENT_LEDGER_READY === 'true';
  const entitlementLedgerEnabled = env.PI_ENTITLEMENT_LEDGER_ENABLED === 'true';
  const walletAddressValid = /^G[A-Z2-7]{55}$/.test(walletAddress);

  return {
    enabled,
    mainnetApproved,
    paymentIntentLedgerReady,
    entitlementLedgerEnabled,
    apiKey,
    walletAddress,
    configured: Boolean(
      enabled &&
      mainnetApproved &&
      paymentIntentLedgerReady &&
      entitlementLedgerEnabled &&
      apiKey.length > 0 &&
      walletAddressValid,
    ),
  };
}

export function amountToStroops(amount) {
  if (typeof amount !== 'number' || !Number.isFinite(amount) || amount < 0) return null;
  // Avoid binary floating-point edge cases (e.g. 0.00001 * 1e7 can be
  // represented just below 100) while still rejecting non-stroop precision.
  const scaled = Math.round(amount * 10_000_000);
  if (!Number.isSafeInteger(scaled)) return null;
  const roundTrip = scaled / 10_000_000;
  const tolerance = Number.EPSILON * Math.max(1, Math.abs(amount));
  if (Math.abs(roundTrip - amount) > tolerance) return null;
  return BigInt(scaled);
}

export function validateMonthlyPayment(payment, expectedUid, expectedWalletAddress = '') {
  if (!payment || typeof payment !== 'object') return { ok: false, error: 'Pi returned an invalid payment record.' };
  if (typeof payment.identifier !== 'string' || !payment.identifier) return { ok: false, error: 'Pi payment identifier is missing.' };
  if (payment.user_uid !== expectedUid) return { ok: false, error: 'This payment belongs to a different Pi account.' };
  if (payment.direction !== 'user_to_app') return { ok: false, error: 'Only user-to-app payments are accepted for this plan.' };
  if (payment.network !== 'Pi Network') return { ok: false, error: 'The payment was not made on Pi Mainnet.' };
  const paidStroops = amountToStroops(payment.amount);
  if (paidStroops !== PI_MONTHLY_PASS.amountStroops) {
    return { ok: false, error: 'The payment amount does not match the 0.0001 Pi monthly plan.' };
  }
  if (payment.memo !== PI_MONTHLY_PASS.memo) return { ok: false, error: 'The payment memo does not match this subscription plan.' };
  const metadata = payment.metadata && typeof payment.metadata === 'object' ? payment.metadata : {};
  if (
    metadata.app !== PI_MONTHLY_PASS.metadata.app ||
    metadata.planKey !== PI_MONTHLY_PASS.planKey ||
    Number(metadata.durationDays) !== PI_MONTHLY_PASS.durationDays ||
    Number(metadata.schemaVersion) !== PI_MONTHLY_PASS.metadata.schemaVersion
  ) return { ok: false, error: 'The payment metadata does not match this subscription plan.' };
  if (payment.status?.cancelled === true || payment.status?.user_cancelled === true || payment.status?.developer_cancelled === true) {
    return { ok: false, error: 'The payment was cancelled.' };
  }
  if (expectedWalletAddress && payment.to_address !== expectedWalletAddress) {
    return { ok: false, error: 'The payment was sent to a wallet that is not configured for this app.' };
  }
  return { ok: true, error: null };
}

/**
 * @param {string} path
 * @param {{ apiKey: string, method?: string, body?: Record<string, unknown>, fetchImpl?: typeof fetch }} options
 */
export async function piPlatformRequest(path, { apiKey, method = 'GET', body, fetchImpl = fetch } = {}) {
  if (typeof apiKey !== 'string' || !apiKey.trim()) throw new PiPaymentError('Pi payment processing is not configured.', 503);
  let response;
  try {
    response = await fetchImpl(`${PI_PLATFORM_API_BASE}${path}`, {
      method,
      headers: {
        Authorization: `Key ${apiKey}`,
        Accept: 'application/json',
        ...(body === undefined ? {} : { 'Content-Type': 'application/json' }),
      },
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
      cache: 'no-store',
      signal: AbortSignal.timeout(12_000),
    });
  } catch {
    throw new PiPaymentError('Pi payment service could not be reached. Please retry.', 503);
  }
  const payload = await response.json().catch(() => null);
  if (!response.ok) {
    const status = response.status >= 400 && response.status < 500 ? 422 : 503;
    throw new PiPaymentError('Pi payment service rejected or could not process this request.', status);
  }
  if (!payload || typeof payload !== 'object') throw new PiPaymentError('Pi returned an invalid payment response.', 502);
  return payload;
}

export async function readPiPayment(paymentId, config) {
  return piPlatformRequest(`/payments/${encodeURIComponent(paymentId)}`, { apiKey: config.apiKey });
}

/**
 * Consolidated, non-sensitive Mainnet release-readiness snapshot.
 * One service_role-only RPC replaces multiple concurrent PostgREST probes.
 * Payment identifiers, transaction IDs, Pioneer UIDs, balances, and creator
 * records are never requested or returned by this helper.
 */
export async function getMainnetReleaseReadinessSnapshot(env = process.env, fetchImpl = fetch) {
  const unavailable = () => ({
    subscriptionLedgerReady: false,
    creatorRightsRegistryReady: false,
    paymentEvidence: { checked: false, verified: false, completedAt: null },
  });

  try {
    const {
      getSupabaseServerHeaders,
      getSupabaseServerKey,
      getSupabaseServerKeyKind,
      getSupabaseServerUrl,
    } = await import('./supabase-server-headers.mjs');
    const base = getSupabaseServerUrl(env);
    const key = getSupabaseServerKey(env);
    const keyKind = getSupabaseServerKeyKind(key);
    if (!base || !key || (keyKind !== 'secret_key' && keyKind !== 'legacy_service_role_jwt')) {
      return unavailable();
    }

    const response = await fetchImpl(
      base.replace(/\/$/, '') + '/rest/v1/rpc/pi_mainnet_release_readiness_snapshot',
      {
        method: 'POST',
        headers: {
          ...getSupabaseServerHeaders(key),
          'Content-Type': 'application/json',
          Accept: 'application/json',
        },
        body: '{}',
        cache: 'no-store',
        signal: AbortSignal.timeout(7000),
      },
    );
    if (!response.ok) return unavailable();

    const payload = await response.json().catch(() => null);
    const row = Array.isArray(payload) ? payload[0] : payload;
    if (!row || typeof row !== 'object' || Array.isArray(row)) return unavailable();

    const completedAt =
      typeof row.first_completed_payment_at === 'string' &&
      Number.isFinite(Date.parse(row.first_completed_payment_at))
        ? row.first_completed_payment_at
        : null;
    const checked = row.payment_evidence_checked === true;

    return {
      subscriptionLedgerReady: row.subscription_ledger_ready === true,
      creatorRightsRegistryReady: row.creator_rights_registry_ready === true,
      paymentEvidence: {
        checked,
        verified: checked && row.payment_evidence_verified === true && completedAt !== null,
        completedAt,
      },
    };
  } catch {
    return unavailable();
  }
}

export async function isPiSubscriptionLedgerReady() {
  const { getSupabaseServerHeaders, getSupabaseServerKey, getSupabaseServerKeyKind, getSupabaseServerUrl } =
    await import('./supabase-server-headers.mjs');
  const base = getSupabaseServerUrl();
  const key = getSupabaseServerKey();
  const keyKind = getSupabaseServerKeyKind(key);
  if (!base || !key || (keyKind !== 'secret_key' && keyKind !== 'legacy_service_role_jwt')) return false;
  const normalizedBase = base.endsWith('/') ? base.slice(0, -1) : base;
  try {
    const response = await fetch(`${normalizedBase}/rest/v1/rpc/pi_subscription_ledger_ready`, {
      method: 'POST',
      headers: {
        ...getSupabaseServerHeaders(key),
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
      body: '{}',
      cache: 'no-store',
      signal: AbortSignal.timeout(5000),
    });
    if (!response.ok) return false;
    const result = await response.json().catch(() => false);
    return result === true || (Array.isArray(result) && result[0] === true);
  } catch {
    return false;
  }
}

/**
 * Read the immutable recipient recorded when this payment was approved.
 * This preserves already-approved U2A payments across a future app-wallet
 * rotation without allowing a client to choose or override the recipient.
 */
export async function readPiSubscriptionPaymentIntent({ uid, paymentId, env = process.env, fetchImpl = fetch }) {
  if (typeof uid !== 'string' || uid.trim().length < 3 || uid.length > 160 ||
      typeof paymentId !== 'string' || !/^[A-Za-z0-9_-]{8,160}$/.test(paymentId)) {
    throw new PiPaymentError('A valid owner and payment identifier are required to reconcile this payment.', 400);
  }

  const { getSupabaseServerHeaders, getSupabaseServerKey, getSupabaseServerKeyKind, getSupabaseServerUrl } =
    await import('./supabase-server-headers.mjs');
  const base = getSupabaseServerUrl(env);
  const key = getSupabaseServerKey(env);
  const keyKind = getSupabaseServerKeyKind(key);
  if (!base || !key || (keyKind !== 'secret_key' && keyKind !== 'legacy_service_role_jwt')) {
    throw new PiPaymentError('The private payment intent ledger is not available. Payment reconciliation is blocked.', 503);
  }

  const query = new URLSearchParams({
    select: 'payment_id,owner_pi_uid,plan_key,amount_stroops,receiving_wallet_address,payment_metadata,status',
    payment_id: 'eq.' + paymentId,
    owner_pi_uid: 'eq.' + uid,
    limit: '1',
  });
  let response;
  try {
    response = await fetchImpl(base.replace(/\/$/, '') + '/rest/v1/pi_subscription_payment_intents?' + query.toString(), {
      method: 'GET',
      headers: { ...getSupabaseServerHeaders(key), Accept: 'application/json' },
      cache: 'no-store',
      signal: AbortSignal.timeout(5000),
    });
  } catch {
    throw new PiPaymentError('The approved payment record could not be read. Retry reconciliation; no new payment is needed.', 503);
  }
  if (!response.ok) {
    throw new PiPaymentError('The private payment intent ledger rejected the reconciliation lookup.', 503);
  }
  const rows = await response.json().catch(() => null);
  if (!Array.isArray(rows)) {
    throw new PiPaymentError('The private payment intent ledger returned an invalid reconciliation response.', 503);
  }
  if (rows.length === 0) return null;
  if (rows.length !== 1) {
    throw new PiPaymentError('The payment intent lookup returned an ambiguous result.', 409);
  }
  const row = rows[0];
  const metadata = row?.payment_metadata;
  if (!row || row.payment_id !== paymentId || row.owner_pi_uid !== uid ||
      row.plan_key !== PI_MONTHLY_PASS.planKey || Number(row.amount_stroops) !== Number(PI_MONTHLY_PASS.amountStroops) ||
      typeof row.receiving_wallet_address !== 'string' || !/^G[A-Z2-7]{55}$/.test(row.receiving_wallet_address) ||
      !metadata || typeof metadata !== 'object' || Array.isArray(metadata) ||
      metadata.app !== PI_MONTHLY_PASS.metadata.app || metadata.planKey !== PI_MONTHLY_PASS.planKey ||
      Number(metadata.durationDays) !== PI_MONTHLY_PASS.durationDays ||
      Number(metadata.schemaVersion) !== PI_MONTHLY_PASS.metadata.schemaVersion ||
      !['approved', 'completed'].includes(row.status)) {
    throw new PiPaymentError('The stored payment intent does not match the approved Mainnet plan.', 409);
  }
  return {
    paymentId: row.payment_id,
    ownerPiUid: row.owner_pi_uid,
    planKey: row.plan_key,
    amountStroops: Number(row.amount_stroops),
    receivingWalletAddress: row.receiving_wallet_address,
    metadata,
    status: row.status,
  };
}

export async function recordPiSubscriptionPaymentIntent({
  uid,
  paymentId,
  status,
  txid = null,
  walletAddress,
  metadata = PI_MONTHLY_PASS.metadata,
}) {
  if (!['approved', 'completed'].includes(status)) {
    throw new PiPaymentError('Invalid payment intent status.', 400);
  }
  if (status === 'completed' && (typeof txid !== 'string' || !/^[A-Za-z0-9a-fA-F]{32,160}$/.test(txid))) {
    throw new PiPaymentError('A verified transaction ID is required to mark the payment completed.', 400);
  }
  if (status === 'approved' && txid !== null) {
    throw new PiPaymentError('An approved payment cannot yet have a completion transaction ID.', 400);
  }

  const { getSupabaseServerHeaders, getSupabaseServerKey, getSupabaseServerKeyKind, getSupabaseServerUrl } =
    await import('./supabase-server-headers.mjs');
  const base = getSupabaseServerUrl();
  const key = getSupabaseServerKey();
  const keyKind = getSupabaseServerKeyKind(key);
  if (!base || !key || (keyKind !== 'secret_key' && keyKind !== 'legacy_service_role_jwt')) {
    throw new PiPaymentError('The private payment intent ledger is not available. No subscription has been granted.', 503);
  }

  let response;
  try {
    response = await fetch(`${base.replace(/\/$/, '')}/rest/v1/rpc/record_pi_subscription_payment_intent`, {
      method: 'POST',
      headers: {
        ...getSupabaseServerHeaders(key),
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
      body: JSON.stringify({
        p_pi_uid: uid,
        p_payment_id: paymentId,
        p_status: status,
        p_txid: txid,
        p_wallet_address: walletAddress,
        p_metadata: metadata,
      }),
      cache: 'no-store',
      signal: AbortSignal.timeout(8000),
    });
  } catch {
    throw new PiPaymentError('The private payment intent ledger could not be reached. Retry to reconcile this payment.', 503);
  }
  if (!response.ok) {
    throw new PiPaymentError('The private payment intent ledger rejected this payment record. No entitlement was granted.', 503);
  }
  const payload = await response.json().catch(() => null);
  const row = Array.isArray(payload) ? payload[0] : payload;
  if (!row || row.ok !== true || row.payment_id !== paymentId || row.status !== status) {
    throw new PiPaymentError('The payment intent ledger returned an invalid reconciliation record.', 503);
  }
  return { status: row.status, idempotent: row.idempotent === true, paymentId: row.payment_id };
}

export async function grantMonthlySubscription({ uid, paymentId, txid, network = 'Pi Network' }) {
  const { getSupabaseServerHeaders, getSupabaseServerKey, getSupabaseServerKeyKind, getSupabaseServerUrl } =
    await import('./supabase-server-headers.mjs');
  const base = getSupabaseServerUrl();
  const key = getSupabaseServerKey();
  const keyKind = getSupabaseServerKeyKind(key);
  if (!base || !key || (keyKind !== 'secret_key' && keyKind !== 'legacy_service_role_jwt')) {
    throw new PiPaymentError('The secure subscription ledger is not available. Payment confirmation is retained; retry the entitlement check.', 503);
  }
  let response;
  try {
    response = await fetch(`${base.replace(/\/$/, '')}/rest/v1/rpc/grant_pi_monthly_subscription`, {
      method: 'POST',
      headers: {
        ...getSupabaseServerHeaders(key),
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
      body: JSON.stringify({
        p_pi_uid: uid,
        p_payment_id: paymentId,
        p_txid: txid,
        p_network: network,
        p_amount_stroops: Number(PI_MONTHLY_PASS.amountStroops),
        p_plan_key: PI_MONTHLY_PASS.planKey,
      }),
      cache: 'no-store',
      signal: AbortSignal.timeout(8000),
    });
  } catch {
    throw new PiPaymentError('Payment was confirmed, but the subscription ledger could not be reached. Retry to finish activation.', 503);
  }
  if (!response.ok) {
    throw new PiPaymentError('Payment was confirmed, but subscription activation is pending ledger reconciliation.', 503);
  }
  const payload = await response.json().catch(() => null);
  const row = Array.isArray(payload) ? payload[0] : payload;
  if (!row || typeof row.status !== 'string' || typeof row.expires_at !== 'string') {
    throw new PiPaymentError('Payment was confirmed, but the subscription ledger returned an invalid activation record.', 503);
  }
  return {
    status: row.status,
    startedAt: row.started_at,
    expiresAt: row.expires_at,
    wasGranted: row.was_granted === true,
    planKey: PI_MONTHLY_PASS.planKey,
    durationDays: PI_MONTHLY_PASS.durationDays,
  };
}


/**
 * Read aggregate evidence that at least one Mainnet monthly-pass payment was
 * verified by the Pi Platform and recorded after server-side completion.
 * Only the completion timestamp is returned; user and transaction identifiers
 * remain private and are never exposed through the public readiness endpoint.
 */
export async function getCompletedMainnetPaymentEvidence(env = process.env, fetchImpl = fetch) {
  const {
    getSupabaseServerHeaders,
    getSupabaseServerKey,
    getSupabaseServerKeyKind,
    getSupabaseServerUrl,
  } = await import('./supabase-server-headers.mjs');
  const base = getSupabaseServerUrl(env);
  const key = getSupabaseServerKey(env);
  const keyKind = getSupabaseServerKeyKind(key);
  if (!base || !key || (keyKind !== 'secret_key' && keyKind !== 'legacy_service_role_jwt')) {
    return { checked: false, verified: false, completedAt: null };
  }

  const normalizedBase = base.endsWith('/') ? base.slice(0, -1) : base;

  try {
    const response = await fetchImpl(
      normalizedBase +
        '/rest/v1/pi_subscription_payments?select=completed_at&order=completed_at.asc&limit=1',
      {
        method: 'GET',
        headers: {
          ...getSupabaseServerHeaders(key),
          Accept: 'application/json',
        },
        cache: 'no-store',
        signal: AbortSignal.timeout(5000),
      },
    );
    if (!response.ok) return { checked: false, verified: false, completedAt: null };
    const payload = await response.json().catch(() => null);
    const row = Array.isArray(payload) ? payload[0] : null;
    const completedAt =
      typeof row?.completed_at === 'string' && Number.isFinite(Date.parse(row.completed_at))
        ? row.completed_at
        : null;
    return { checked: true, verified: completedAt !== null, completedAt };
  } catch {
    return { checked: false, verified: false, completedAt: null };
  }
}
