import test from 'node:test';
import assert from 'node:assert/strict';
import { getPiMonthlyEntitlement, getStoredPremiumEntitlement, isActiveHermesSubscriptionEntitlement, isActivePiMonthlyEntitlement, isSubscriptionEnforcementEnabled, HERMES_SUBSCRIPTION_SOURCE, PI_MONTHLY_PLAN_KEY } from '../lib/pi-monthly-entitlement.mjs';

const now = Date.parse('2026-12-04T00:00:00.000Z');

test('only a monthly-30d active row with a future expiry grants premium access', () => {
  assert.equal(isActivePiMonthlyEntitlement({
    plan_key: PI_MONTHLY_PLAN_KEY,
    status: 'active',
    expires_at: '2027-01-03T00:00:00.000Z',
  }, now), true);
});

test('expired, inactive, wrong-plan and malformed rows never grant premium access', () => {
  assert.equal(isActivePiMonthlyEntitlement({
    plan_key: PI_MONTHLY_PLAN_KEY,
    status: 'active',
    expires_at: '2026-12-03T23:59:59.000Z',
  }, now), false);
  assert.equal(isActivePiMonthlyEntitlement({
    plan_key: PI_MONTHLY_PLAN_KEY,
    status: 'expired',
    expires_at: '2027-01-03T00:00:00.000Z',
  }, now), false);
  assert.equal(isActivePiMonthlyEntitlement({
    plan_key: 'other-plan',
    status: 'active',
    expires_at: '2027-01-03T00:00:00.000Z',
  }, now), false);
  assert.equal(isActivePiMonthlyEntitlement({
    plan_key: PI_MONTHLY_PLAN_KEY,
    status: 'active',
    expires_at: 'not-a-date',
  }, now), false);
  assert.equal(isActivePiMonthlyEntitlement(null, now), false);
});

test('premium APIs use the server-side entitlement lookup instead of client flags', async () => {
  const { readFile } = await import('node:fs/promises');
  const routes = [
    '../app/api/analyze-event/route.ts',
    '../app/api/links/ideas/route.ts',
    '../app/api/agents/workbench/route.ts',
  ];
  for (const route of routes) {
    const source = await readFile(new URL(route, import.meta.url), 'utf8');
    assert.match(source, /getPiMonthlyEntitlement/);
    assert.match(source, /SUBSCRIPTION_REQUIRED/);
  }
});

test('subscription gates preserve existing access while Mainnet checkout rollout is disabled', async () => {
  const env = { PI_MAINNET_PAYMENTS_ENABLED: 'false' };
  assert.equal(isSubscriptionEnforcementEnabled(env), false);
  const result = await getPiMonthlyEntitlement(
    'pi-user-123',
    async () => { throw new Error('Supabase should not be called before rollout is enabled.'); },
    now,
    env,
  );
  assert.deepEqual(result, { status: 'rollout_disabled', active: true, entitlement: null });
});

test('subscription enforcement activates only behind the explicit Mainnet payment flag', () => {
  assert.equal(isSubscriptionEnforcementEnabled({ PI_MAINNET_PAYMENTS_ENABLED: 'true' }), true);
  assert.equal(isSubscriptionEnforcementEnabled({}), false);
  assert.equal(isSubscriptionEnforcementEnabled({ PI_MAINNET_PAYMENTS_ENABLED: '1' }), false);
});


test('only an active Hermes earned entitlement with a future expiry grants Premium', () => {
  assert.equal(isActiveHermesSubscriptionEntitlement({
    source: HERMES_SUBSCRIPTION_SOURCE,
    status: 'active',
    expires_at: '2027-03-04T00:00:00.000Z',
  }, now), true);
  assert.equal(isActiveHermesSubscriptionEntitlement({
    source: HERMES_SUBSCRIPTION_SOURCE,
    status: 'active',
    expires_at: '2026-12-03T00:00:00.000Z',
  }, now), false);
  assert.equal(isActiveHermesSubscriptionEntitlement({
    source: 'untrusted_source',
    status: 'active',
    expires_at: '2027-03-04T00:00:00.000Z',
  }, now), false);
  assert.equal(isActiveHermesSubscriptionEntitlement({
    source: HERMES_SUBSCRIPTION_SOURCE,
    status: 'expired',
    expires_at: '2027-03-04T00:00:00.000Z',
  }, now), false);
});

async function withPrivateSupabaseCredentials(callback) {
  const previousUrl = process.env.SUPABASE_URL;
  const previousKey = process.env.SUPABASE_SECRET_KEY;
  process.env.SUPABASE_URL = 'https://supabase.example.test';
  process.env.SUPABASE_SECRET_KEY = 'sb_secret_test_opaque';
  try {
    return await callback();
  } finally {
    if (previousUrl === undefined) delete process.env.SUPABASE_URL;
    else process.env.SUPABASE_URL = previousUrl;
    if (previousKey === undefined) delete process.env.SUPABASE_SECRET_KEY;
    else process.env.SUPABASE_SECRET_KEY = previousKey;
  }
}

test('a verified Hermes three-month entitlement grants the same Premium access as a paid pass', async () => {
  await withPrivateSupabaseCredentials(async () => {
    const result = await getStoredPremiumEntitlement('pi-user-123', async (url) => {
      const parsed = new URL(url);
      if (parsed.pathname.endsWith('/pi_subscription_entitlements')) {
        return { ok: true, json: async () => [] };
      }
      if (parsed.pathname.endsWith('/hermes_subscription_entitlements')) {
        return {
          ok: true,
          json: async () => [{
            source: HERMES_SUBSCRIPTION_SOURCE,
            status: 'active',
            starts_at: '2026-12-01T00:00:00.000Z',
            expires_at: '2027-03-01T00:00:00.000Z',
          }],
        };
      }
      throw new Error('Unexpected entitlement table');
    }, now);
    assert.equal(result.status, 'active');
    assert.equal(result.active, true);
    assert.equal(result.entitlement.source, HERMES_SUBSCRIPTION_SOURCE);
    assert.equal(result.entitlement.plan_key, PI_MONTHLY_PLAN_KEY);
    assert.equal(result.entitlement.expires_at, '2027-03-01T00:00:00.000Z');
  });
});

test('paid monthly entitlement remains valid and is marked as the Pi payment source', async () => {
  await withPrivateSupabaseCredentials(async () => {
    const result = await getStoredPremiumEntitlement('pi-user-123', async (url) => {
      const parsed = new URL(url);
      if (parsed.pathname.endsWith('/pi_subscription_entitlements')) {
        return {
          ok: true,
          json: async () => [{
            plan_key: PI_MONTHLY_PLAN_KEY,
            status: 'active',
            started_at: '2026-12-01T00:00:00.000Z',
            expires_at: '2027-01-01T00:00:00.000Z',
            last_payment_id: 'payment-123',
          }],
        };
      }
      return { ok: true, json: async () => [] };
    }, now);
    assert.equal(result.status, 'active');
    assert.equal(result.active, true);
    assert.equal(result.entitlement.source, 'pi_paid');
    assert.equal(result.entitlement.last_payment_id, 'payment-123');
  });
});

test('expired Hermes rewards cannot grant Premium access', async () => {
  await withPrivateSupabaseCredentials(async () => {
    const result = await getStoredPremiumEntitlement('pi-user-123', async (url) => {
      const parsed = new URL(url);
      if (parsed.pathname.endsWith('/hermes_subscription_entitlements')) {
        return {
          ok: true,
          json: async () => [{
            source: HERMES_SUBSCRIPTION_SOURCE,
            status: 'active',
            starts_at: '2026-08-01T00:00:00.000Z',
            expires_at: '2026-11-01T00:00:00.000Z',
          }],
        };
      }
      return { ok: true, json: async () => [] };
    }, now);
    assert.equal(result.status, 'expired');
    assert.equal(result.active, false);
    assert.equal(result.entitlement, null);
  });
});

test('if one ledger errors but the other confirms an active entitlement, valid access is retained', async () => {
  await withPrivateSupabaseCredentials(async () => {
    const result = await getStoredPremiumEntitlement('pi-user-123', async (url) => {
      const parsed = new URL(url);
      if (parsed.pathname.endsWith('/pi_subscription_entitlements')) {
        throw new Error('Paid ledger unavailable');
      }
      return {
        ok: true,
        json: async () => [{
          source: HERMES_SUBSCRIPTION_SOURCE,
          status: 'active',
          starts_at: '2026-12-01T00:00:00.000Z',
          expires_at: '2027-03-01T00:00:00.000Z',
        }],
      };
    }, now);
    assert.equal(result.status, 'active');
    assert.equal(result.active, true);
    assert.equal(result.entitlement.source, HERMES_SUBSCRIPTION_SOURCE);
  });
});

test('without either active entitlement, a ledger error fails closed', async () => {
  await withPrivateSupabaseCredentials(async () => {
    const result = await getStoredPremiumEntitlement('pi-user-123', async (url) => {
      const parsed = new URL(url);
      if (parsed.pathname.endsWith('/pi_subscription_entitlements')) {
        return { ok: true, json: async () => [] };
      }
      return { ok: false, json: async () => [] };
    }, now);
    assert.equal(result.status, 'ledger_unavailable');
    assert.equal(result.active, false);
  });
});

test('subscription status endpoint reports the union of paid and earned entitlements', async () => {
  const { readFile } = await import('node:fs/promises');
  const source = await readFile(new URL('../app/api/pi/subscriptions/status/route.ts', import.meta.url), 'utf8');
  assert.match(source, /getStoredPremiumEntitlement/);
  assert.match(source, /source,/);
});
