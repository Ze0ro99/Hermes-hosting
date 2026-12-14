import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { buildPiSubscriptionNetworkFeeSnapshot } from '../lib/pi-mainnet-payments.mjs';

test('approved U2A fee snapshots normalize Horizon values using the conservative p95 estimate', () => {
  const snapshot = buildPiSubscriptionNetworkFeeSnapshot({
    last_ledger: '30128971',
    last_ledger_base_fee: '100000',
    fee_charged: { p50: '100000', p95: '150000' },
  }, '2026-12-08T12:00:00.000Z');

  assert.deepEqual(snapshot, {
    baseFeeStroops: '100000',
    p50FeeStroops: '100000',
    p95FeeStroops: '150000',
    estimatedFeeStroops: '150000',
    estimateBasis: 'p95',
    lastLedger: '30128971',
    quotedAt: '2026-12-08T12:00:00.000Z',
    estimatePi: '0.015',
    baseFeePi: '0.01',
  });
});

test('fee snapshot falls back to p50 and then base fee without inventing a value', () => {
  const p50 = buildPiSubscriptionNetworkFeeSnapshot({
    last_ledger_base_fee: '100000',
    fee_charged: { p50: '125000', p95: 'invalid' },
  }, '2026-12-08T12:00:00.000Z');
  assert.equal(p50?.estimateBasis, 'p50');
  assert.equal(p50?.estimatedFeeStroops, '125000');

  const base = buildPiSubscriptionNetworkFeeSnapshot({
    last_ledger_base_fee: '100000',
    fee_charged: {},
  }, '2026-12-08T12:00:00.000Z');
  assert.equal(base?.estimateBasis, 'base_fee');
  assert.equal(base?.estimatedFeeStroops, '100000');
  assert.equal(buildPiSubscriptionNetworkFeeSnapshot({ fee_charged: { p95: '100000' } }), null);
  assert.equal(buildPiSubscriptionNetworkFeeSnapshot({ last_ledger_base_fee: '100000' }, 'not-a-date'), null);
});

test('approval route records the optional estimate only after an approved intent is persisted', () => {
  const route = readFileSync(new URL('../app/api/pi/subscriptions/approve/route.ts', import.meta.url), 'utf8');
  const library = readFileSync(new URL('../lib/pi-mainnet-payments.mjs', import.meta.url), 'utf8');

  assert.match(route, /fetchMainnetHorizonFeeStats/);
  assert.match(route, /recordPiSubscriptionNetworkFeeSnapshot/);
  assert.match(route, /status: 'unavailable'/);
  assert.match(library, /record_pi_subscription_network_fee_estimate/);
  assert.match(library, /network_fee_estimate/);
  const approvedIntentIndex = route.indexOf('const intent = await recordPiSubscriptionPaymentIntent');
  const feeSnapshotIndex = route.indexOf('const networkFeeEstimate = await captureNetworkFeeEstimate');
  assert.ok(approvedIntentIndex >= 0 && feeSnapshotIndex > approvedIntentIndex);
});

test('fee snapshot migration is server-role-only and never changes an existing payment amount', () => {
  const migration = readFileSync(
    new URL('../supabase/migrations/20261208130000_pi_subscription_fee_estimate_snapshot.sql', import.meta.url),
    'utf8',
  );

  assert.match(migration, /alter table public\.pi_subscription_payment_intents[\s\S]*network_fee_estimated_stroops bigint/i);
  assert.match(migration, /create or replace function public\.record_pi_subscription_network_fee_estimate/i);
  assert.match(migration, /where i\.payment_id = p_payment_id[\s\S]*i\.owner_pi_uid = p_pi_uid[\s\S]*for update/i);
  assert.match(migration, /The first quote is immutable for auditability/i);
  assert.match(migration, /v_status <> 'approved'/i);
  assert.match(migration, /network_fee_quoted_at is null/i);
  assert.match(migration, /revoke all on function public\.record_pi_subscription_network_fee_estimate[\s\S]*from public, anon, authenticated/i);
  assert.match(migration, /grant execute on function public\.record_pi_subscription_network_fee_estimate[\s\S]*to service_role/i);
  assert.doesNotMatch(migration, /update public\.pi_subscription_payments/i);
  assert.doesNotMatch(migration, /update public\.pi_subscription_entitlements/i);
  assert.doesNotMatch(migration, /set amount_stroops/i);
});
