import test from 'node:test';
import assert from 'node:assert/strict';
import {
  calculateNetworkFeeImpact,
  normalizeMainnetHorizonFeeStats,
  parseHorizonStroops,
} from '../lib/pi-horizon-fees.mjs';

test('Horizon fee normalization accepts decimal-free strings and safe JSON integers', () => {
  assert.equal(parseHorizonStroops('100000'), 100000n);
  assert.equal(parseHorizonStroops(100000), 100000n);
  assert.equal(parseHorizonStroops('1.5'), null);
  assert.equal(parseHorizonStroops(-1), null);
  assert.equal(parseHorizonStroops(Number.MAX_SAFE_INTEGER + 1), null);
  assert.equal(parseHorizonStroops('99999999999999999999'), null);
});

test('network fee estimate uses the conservative available p95 or falls back to p50/base fee', () => {
  const p95 = normalizeMainnetHorizonFeeStats({
    last_ledger: '12345',
    last_ledger_base_fee: '100000',
    fee_charged: { p50: '100000', p95: 150000 },
  });
  assert.equal(p95.estimatedFeeStroops, '150000');
  assert.equal(p95.estimateBasis, 'p95');
  assert.equal(p95.lastLedger, '12345');

  const p50 = normalizeMainnetHorizonFeeStats({
    last_ledger_base_fee: 100000,
    fee_charged: { p50: 125000, p95: 'invalid' },
  });
  assert.equal(p50.estimatedFeeStroops, '125000');
  assert.equal(p50.estimateBasis, 'p50');

  const base = normalizeMainnetHorizonFeeStats({
    last_ledger_base_fee: '100000',
    fee_charged: {},
  });
  assert.equal(base.estimatedFeeStroops, '100000');
  assert.equal(base.estimateBasis, 'base_fee');
});

test('network fee impact keeps protocol fees separate from platform fees and totals periods', () => {
  const quote = calculateNetworkFeeImpact('1', '3', {
    last_ledger_base_fee: '100000',
    fee_charged: { p50: '100000', p95: '150000' },
  }, 100);
  assert.equal(quote.platformQuote.platformFeePi, '0.01');
  assert.equal(quote.networkFeePerPaymentPi, '0.015');
  assert.equal(quote.totalNetworkFeePi, '0.045');
  assert.equal(quote.totalAmountPi, '3');
  assert.equal(quote.totalUserOutlayPi, '3.045');
  assert.equal(quote.paymentViable, true);
  assert.equal(quote.quoteOnly, true);
  assert.equal(quote.billingEnabled, false);
});

test('network fee higher than the payment marks the amount non-viable without capping the protocol fee', () => {
  const quote = calculateNetworkFeeImpact('0.001', '1', {
    last_ledger_base_fee: '100000',
    fee_charged: { p95: '100000' },
  }, 0);
  assert.equal(quote.networkFeeExceedsPaymentAmount, true);
  assert.equal(quote.paymentViable, false);
  assert.equal(quote.networkFeePerPaymentPi, '0.01');
  assert.equal(quote.platformQuote.platformFeePi, '0');
});

test('invalid fee stats, periods, and overflowing outlays fail closed', () => {
  assert.equal(normalizeMainnetHorizonFeeStats({ fee_charged: { p95: '100000' } }), null);
  assert.equal(calculateNetworkFeeImpact('1', '121', { last_ledger_base_fee: '100000' }), null);
  assert.equal(calculateNetworkFeeImpact('922337203685.4775807', '2', { last_ledger_base_fee: '100000' }), null);
});
