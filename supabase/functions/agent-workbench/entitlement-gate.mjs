const PI_MONTHLY_PLAN_KEY = "monthly-30d";
const HERMES_SUBSCRIPTION_SOURCE = "hermes_verified_runtime";

function hasFutureExpiry(row, nowMs) {
  if (!row || typeof row !== "object" || row.status !== "active" || typeof row.expires_at !== "string") {
    return false;
  }
  const expiry = Date.parse(row.expires_at);
  return Number.isFinite(expiry) && expiry > nowMs;
}

/**
 * Resolve premium access from the private paid-Pi and verified-Hermes ledgers.
 * An unavailable ledger fails closed unless the other ledger proves a current
 * entitlement. Client flags and Pi UID values supplied in the body are ignored.
 */
export function resolvePremiumEntitlement({ paidResult, hermesResult }, nowMs = Date.now()) {
  const paid = paidResult?.row;
  if (
    paidResult?.ok === true &&
    paid?.plan_key === PI_MONTHLY_PLAN_KEY &&
    hasFutureExpiry(paid, nowMs)
  ) {
    return {
      status: "active",
      active: true,
      source: "pi_paid",
      expiresAt: paid.expires_at,
    };
  }

  const hermes = hermesResult?.row;
  if (
    hermesResult?.ok === true &&
    hermes?.source === HERMES_SUBSCRIPTION_SOURCE &&
    hasFutureExpiry(hermes, nowMs)
  ) {
    return {
      status: "active",
      active: true,
      source: HERMES_SUBSCRIPTION_SOURCE,
      expiresAt: hermes.expires_at,
    };
  }

  if (paidResult?.ok !== true || hermesResult?.ok !== true) {
    return { status: "ledger_unavailable", active: false, source: null, expiresAt: null };
  }

  return { status: "not_subscribed", active: false, source: null, expiresAt: null };
}
