import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  PI_MONTHLY_PASS,
  amountToStroops,
  getPiPaymentConfiguration,
  getCompletedMainnetPaymentEvidence,
  getMainnetReleaseReadinessSnapshot,
  readPiSubscriptionPaymentIntent,
  validateMonthlyPayment,
} from '../lib/pi-mainnet-payments.mjs';

const validPayment = {
  identifier: 'payment-12345678',
  user_uid: 'pi-user-123',
  amount: 0.0001,
  memo: PI_MONTHLY_PASS.memo,
  metadata: { ...PI_MONTHLY_PASS.metadata },
  to_address: 'G' + 'A'.repeat(55),
  direction: 'user_to_app',
  network: 'Pi Network',
  status: { developer_approved: false, developer_completed: false, cancelled: false, user_cancelled: false },
  transaction: null,
};

const approvedPaymentEnv = {
  PI_MAINNET_PAYMENTS_ENABLED: 'true',
  PI_MAINNET_PAYMENTS_APPROVED: 'true',
  PI_PAYMENT_INTENT_LEDGER_READY: 'true',
  PI_ENTITLEMENT_LEDGER_ENABLED: 'true',
  PI_API_KEY: 'server-key',
  PI_APP_WALLET_ADDRESS: 'G' + 'A'.repeat(55),
};

test('0.0001 Pi is exactly 1,000 stroops for the 30-day Premium plan', () => {
  assert.equal(amountToStroops(0.0001), 1000n);
  assert.equal(PI_MONTHLY_PASS.amountStroops, 1000n);
});

test('0.00001 Pi is a network-fee-sized amount, not the subscription price', () => {
  assert.equal(amountToStroops(0.00001), 100n);
  assert.equal(validateMonthlyPayment({ ...validPayment, amount: 0.00001 }, 'pi-user-123', validPayment.to_address).ok, false);
});

test('rejects values that cannot be represented as whole stroops', () => {
  assert.equal(amountToStroops(0.00010001), null);
  assert.equal(amountToStroops(Number.NaN), null);
  assert.equal(amountToStroops(-0.0001), null);
});

test('checkout charges the subscription price and keeps the network-fee quote outside Pi.createPayment', () => {
  const panel = readFileSync(new URL('../components/PiMonthlySubscriptionPanel.tsx', import.meta.url), 'utf8');
  assert.match(panel, /const PLAN_AMOUNT_PI = '0\.0001'/);
  const paymentStart = panel.indexOf('window.Pi!.createPayment({');
  const callbackStart = panel.indexOf('}, {', paymentStart);
  assert.ok(paymentStart >= 0 && callbackStart > paymentStart);
  const paymentData = panel.slice(paymentStart, callbackStart);
  assert.match(paymentData, /amount:\s*PLAN_AMOUNT/);
  assert.doesNotMatch(paymentData, /fee|networkFee/i);
  assert.match(panel, /networkFeeQuote\.estimatePi/);
  assert.match(panel, /networkFeeQuote\.totalUserOutlayPi/);
  assert.match(panel, /networkFeeQuote\.paymentViable === false/);
  const copy = readFileSync(new URL('../lib/portal-widget-i18n.ts', import.meta.url), 'utf8');
  assert.match(copy, /networkFeeTotalLabel/);
  assert.match(copy, /networkFeeWarning/);
});

test('requires an explicit Mainnet approval, both ledger gates, server key, and app wallet', () => {
  assert.equal(getPiPaymentConfiguration(approvedPaymentEnv).configured, true);
  assert.equal(getPiPaymentConfiguration({ ...approvedPaymentEnv, PI_MAINNET_PAYMENTS_ENABLED: 'false' }).configured, false);
  assert.equal(getPiPaymentConfiguration({ ...approvedPaymentEnv, PI_MAINNET_PAYMENTS_APPROVED: 'false' }).configured, false);
  assert.equal(getPiPaymentConfiguration({ ...approvedPaymentEnv, PI_PAYMENT_INTENT_LEDGER_READY: 'false' }).configured, false);
  assert.equal(getPiPaymentConfiguration({ ...approvedPaymentEnv, PI_ENTITLEMENT_LEDGER_ENABLED: 'false' }).configured, false);
  assert.equal(getPiPaymentConfiguration({ ...approvedPaymentEnv, PI_APP_WALLET_ADDRESS: '' }).configured, false);
  assert.equal(getPiPaymentConfiguration({ ...approvedPaymentEnv, PI_API_KEY: '' }).configured, false);
});

test('accepts only the exact correct Pi Mainnet U2A monthly payment', () => {
  assert.deepEqual(validateMonthlyPayment(validPayment, 'pi-user-123', validPayment.to_address), { ok: true, error: null });
  assert.equal(validateMonthlyPayment({ ...validPayment, network: 'Pi Testnet' }, 'pi-user-123').ok, false);
  assert.equal(validateMonthlyPayment({ ...validPayment, direction: 'app_to_user' }, 'pi-user-123').ok, false);
  assert.equal(validateMonthlyPayment({ ...validPayment, user_uid: 'other-user' }, 'pi-user-123').ok, false);
  assert.equal(validateMonthlyPayment({ ...validPayment, amount: 0.001 }, 'pi-user-123').ok, false);
  assert.equal(validateMonthlyPayment({ ...validPayment, metadata: { ...validPayment.metadata, durationDays: 365 } }, 'pi-user-123').ok, false);
  assert.equal(validateMonthlyPayment({ ...validPayment, to_address: 'G' + 'B'.repeat(55) }, 'pi-user-123', validPayment.to_address).ok, false);
  assert.equal(validateMonthlyPayment({ ...validPayment, to_address: undefined }, 'pi-user-123', validPayment.to_address).ok, false);
  assert.equal(validateMonthlyPayment({ ...validPayment, status: { ...validPayment.status, cancelled: true } }, 'pi-user-123', validPayment.to_address).ok, false);
});

test('approval and completion callbacks persist a private payment intent before any entitlement grant', () => {
  const approve = readFileSync(new URL('../app/api/pi/subscriptions/approve/route.ts', import.meta.url), 'utf8');
  const complete = readFileSync(new URL('../app/api/pi/subscriptions/complete/route.ts', import.meta.url), 'utf8');
  const migration = readFileSync(new URL('../supabase/migrations/20261206190000_pi_subscription_payment_intents.sql', import.meta.url), 'utf8');

  assert.match(approve, /recordPiSubscriptionPaymentIntent/);
  assert.match(approve, /status: 'approved'/);
  assert.match(approve, /readPiSubscriptionPaymentIntent/);
  assert.match(approve, /expectedWalletAddress/);
  assert.match(complete, /recordPiSubscriptionPaymentIntent/);
  assert.match(complete, /status: 'completed'/);
  assert.match(complete, /readPiSubscriptionPaymentIntent/);
  assert.match(complete, /storedIntent\.receivingWalletAddress/);
  assert.ok(complete.indexOf('const paymentIntent = await recordPiSubscriptionPaymentIntent') < complete.indexOf('const entitlement = await grantMonthlySubscription'));
  assert.match(migration, /create table if not exists public\.pi_subscription_payment_intents/i);
  assert.match(migration, /alter table public\.pi_subscription_payment_intents enable row level security/i);
  assert.match(migration, /revoke all on public\.pi_subscription_payment_intents from public, anon, authenticated/i);
  assert.match(migration, /grant execute on function public\.record_pi_subscription_payment_intent[\s\S]*to service_role/i);
  assert.match(migration, /txid text unique/i);
});


test('approved Mainnet payments keep their original receiving wallet across a wallet rotation', async () => {
  const env = {
    SUPABASE_URL: 'https://example-project.supabase.co',
    SUPABASE_SECRET_KEY: 'sb_secret_test_key',
  };
  const originalRecipient = 'G' + 'B'.repeat(55);
  let requestedUrl = '';
  const intent = await readPiSubscriptionPaymentIntent({
    uid: 'pi-user-123',
    paymentId: 'payment-12345678',
    env,
    fetchImpl: async (url, options) => {
      requestedUrl = String(url);
      assert.equal(options.method, 'GET');
      assert.equal(options.cache, 'no-store');
      assert.equal(options.headers.apikey, env.SUPABASE_SECRET_KEY);
      return new Response(JSON.stringify([{
        payment_id: 'payment-12345678',
        owner_pi_uid: 'pi-user-123',
        plan_key: 'monthly-30d',
        amount_stroops: 1000,
        receiving_wallet_address: originalRecipient,
        payment_metadata: { ...PI_MONTHLY_PASS.metadata },
        status: 'approved',
      }]), { status: 200, headers: { 'Content-Type': 'application/json' } });
    },
  });

  const currentWallet = 'G' + 'A'.repeat(55);
  assert.notEqual(originalRecipient, currentWallet);
  assert.equal(intent.receivingWalletAddress, originalRecipient);
  assert.equal(intent.status, 'approved');
  assert.match(requestedUrl, /pi_subscription_payment_intents/);
  assert.match(requestedUrl, /payment_id=eq\.payment-12345678/);
  assert.match(requestedUrl, /owner_pi_uid=eq\.pi-user-123/);
  const previouslyApprovedPayment = { ...validPayment, to_address: originalRecipient };
  assert.deepEqual(validateMonthlyPayment(previouslyApprovedPayment, 'pi-user-123', currentWallet), {
    ok: false,
    error: 'The payment was sent to a wallet that is not configured for this app.',
  });
  assert.deepEqual(validateMonthlyPayment(previouslyApprovedPayment, 'pi-user-123', intent.receivingWalletAddress), {
    ok: true,
    error: null,
  });
});

test('missing original approval intent is never replaced by the current app wallet', async () => {
  const env = {
    SUPABASE_URL: 'https://example-project.supabase.co',
    SUPABASE_SECRET_KEY: 'sb_secret_test_key',
  };
  const intent = await readPiSubscriptionPaymentIntent({
    uid: 'pi-user-123',
    paymentId: 'payment-12345678',
    env,
    fetchImpl: async () => new Response('[]', { status: 200 }),
  });
  assert.equal(intent, null);
});

const evidenceEnv = {
  SUPABASE_URL: 'https://example-project.supabase.co',
  SUPABASE_SECRET_KEY: 'sb_secret_test_key',
};

test('public readiness can verify a completed payment without reading private identifiers', async () => {
  let requestedUrl = '';
  const evidence = await getCompletedMainnetPaymentEvidence(evidenceEnv, async (url, options) => {
    requestedUrl = String(url);
    assert.equal(options.method, 'GET');
    assert.equal(options.cache, 'no-store');
    assert.equal(options.headers.apikey, evidenceEnv.SUPABASE_SECRET_KEY);
    return new Response(JSON.stringify([
      { completed_at: '2026-12-06T02:08:16.000Z' },
    ]), {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    });
  });

  assert.equal(evidence.checked, true);
  assert.equal(evidence.verified, true);
  assert.equal(evidence.completedAt, '2026-12-06T02:08:16.000Z');
  assert.match(requestedUrl, /select=completed_at/);
  assert.doesNotMatch(requestedUrl, /owner_pi_uid|payment_id|txid/);
  assert.deepEqual(Object.keys(evidence).sort(), ['checked', 'completedAt', 'verified']);
});

test('payment evidence fails closed when no elevated server credential exists', async () => {
  let called = false;
  const evidence = await getCompletedMainnetPaymentEvidence({
    SUPABASE_URL: 'https://example-project.supabase.co',
    NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: 'sb_publishable_test',
  }, async () => {
    called = true;
    throw new Error('must not call');
  });
  assert.equal(called, false);
  assert.deepEqual(evidence, { checked: false, verified: false, completedAt: null });
});

test('payment evidence fails closed for an unavailable or empty ledger', async () => {
  const unavailable = await getCompletedMainnetPaymentEvidence(evidenceEnv, async () =>
    new Response('{}', { status: 503 }),
  );
  const empty = await getCompletedMainnetPaymentEvidence(evidenceEnv, async () =>
    new Response('[]', { status: 200 }),
  );
  const malformed = await getCompletedMainnetPaymentEvidence(evidenceEnv, async () =>
    new Response(JSON.stringify([{ completed_at: 'not-a-date' }]), { status: 200 }),
  );
  assert.equal(unavailable.verified, false);
  assert.equal(empty.verified, false);
  assert.equal(malformed.verified, false);
});

test('Mainnet release readiness uses one service_role RPC and returns only aggregate evidence', async () => {
  let calls = 0;
  let requestedUrl = '';
  const snapshot = await getMainnetReleaseReadinessSnapshot(evidenceEnv, async (url, options) => {
    calls += 1;
    requestedUrl = String(url);
    assert.equal(options.method, 'POST');
    assert.equal(options.cache, 'no-store');
    assert.equal(options.headers.apikey, evidenceEnv.SUPABASE_SECRET_KEY);
    assert.equal(options.headers['Content-Type'], 'application/json');
    assert.equal(options.body, '{}');
    return new Response(JSON.stringify({
      subscription_ledger_ready: true,
      creator_rights_registry_ready: true,
      payment_evidence_checked: true,
      payment_evidence_verified: true,
      first_completed_payment_at: '2026-12-06T02:08:16.000Z',
    }), { status: 200, headers: { 'Content-Type': 'application/json' } });
  });

  assert.equal(calls, 1);
  assert.match(requestedUrl, /rpc\/pi_mainnet_release_readiness_snapshot$/);
  assert.deepEqual(snapshot, {
    subscriptionLedgerReady: true,
    creatorRightsRegistryReady: true,
    paymentEvidence: {
      checked: true,
      verified: true,
      completedAt: '2026-12-06T02:08:16.000Z',
    },
  });
  assert.doesNotMatch(JSON.stringify(snapshot), /payment_id|txid|owner_pi_uid|wallet|balance/i);
});

test('Mainnet release readiness fails closed for timeout, malformed data, or publishable-only credentials', async () => {
  const failed = await getMainnetReleaseReadinessSnapshot(evidenceEnv, async () =>
    new Response('unavailable', { status: 503 }),
  );
  assert.deepEqual(failed, {
    subscriptionLedgerReady: false,
    creatorRightsRegistryReady: false,
    paymentEvidence: { checked: false, verified: false, completedAt: null },
  });

  const malformed = await getMainnetReleaseReadinessSnapshot(evidenceEnv, async () =>
    new Response(JSON.stringify({
      subscription_ledger_ready: true,
      creator_rights_registry_ready: true,
      payment_evidence_checked: true,
      payment_evidence_verified: true,
      first_completed_payment_at: 'not-a-date',
    }), { status: 200 }),
  );
  assert.equal(malformed.subscriptionLedgerReady, true);
  assert.equal(malformed.creatorRightsRegistryReady, true);
  assert.deepEqual(malformed.paymentEvidence, { checked: true, verified: false, completedAt: null });

  let called = false;
  const publicKeyOnly = await getMainnetReleaseReadinessSnapshot({
    SUPABASE_URL: evidenceEnv.SUPABASE_URL,
    NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: 'sb_publishable_test',
  }, async () => { called = true; throw new Error('must not call'); });
  assert.equal(called, false);
  assert.deepEqual(publicKeyOnly, {
    subscriptionLedgerReady: false,
    creatorRightsRegistryReady: false,
    paymentEvidence: { checked: false, verified: false, completedAt: null },
  });
});

test('Mainnet readiness RPC migration keeps execution private to service_role', () => {
  const migration = readFileSync(
    new URL('../supabase/migrations/20261210002000_mainnet_release_readiness_snapshot.sql', import.meta.url),
    'utf8',
  );
  assert.match(migration, /create or replace function public\.pi_mainnet_release_readiness_snapshot\(\)/i);
  assert.match(migration, /security definer/i);
  assert.match(migration, /set search_path = ''/i);
  assert.match(migration, /revoke all on function public\.pi_mainnet_release_readiness_snapshot\(\)[\s\S]*from public, anon, authenticated/i);
  assert.match(migration, /grant execute on function public\.pi_mainnet_release_readiness_snapshot\(\)[\s\S]*to service_role/i);
  assert.match(migration, /notify pgrst, 'reload schema'/i);
  assert.match(migration, /has_table_privilege\('service_role', c\.oid, 'SELECT'\)/i);
  assert.match(migration, /has_table_privilege\([\s\S]*public\.pi_subscription_payments[\s\S]*'SELECT'/i);
  assert.match(migration, /payment_evidence_verified/);
  assert.match(migration, /first_completed_payment_at/);
});
