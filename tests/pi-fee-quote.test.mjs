import test from 'node:test';
import assert from 'node:assert/strict';
import {
  calculatePlatformFeeQuote,
  calculateSubscriptionFeePreview,
  normalizePlatformFeeBps,
} from '../lib/pi-fee-quote.mjs';

test('platform fee is calculated in integer stroops from the entered amount', () => {
  const quote = calculatePlatformFeeQuote('1', 100);
  assert.equal(quote.amountPi, '1');
  assert.equal(quote.feeBps, 100);
  assert.equal(quote.platformFeePi, '0.01');
  assert.equal(quote.netAmountPi, '0.99');
  assert.equal(quote.feeNeverExceedsAmount, true);
  assert.equal(quote.recipientAlwaysReceivesAtLeastOneStroop, true);
  assert.equal(quote.quoteOnly, true);
});

test('platform fee leaves at least one stroop for the recipient, even at a 100 percent configured rate', () => {
  const quote = calculatePlatformFeeQuote('0.0000001', 10000);
  assert.equal(quote.platformFeeStroops, '0');
  assert.equal(quote.netAmountStroops, '1');
  assert.equal(quote.feeNeverExceedsAmount, true);
  assert.equal(quote.recipientAlwaysReceivesAtLeastOneStroop, true);
});

test('invalid or absent fee configuration safely defaults to zero', () => {
  assert.deepEqual(normalizePlatformFeeBps('not-a-rate'), { feeBps: 0, configured: false, rateWasCapped: false });
  const quote = calculatePlatformFeeQuote('0.25');
  assert.equal(quote.platformFeePi, '0');
  assert.equal(quote.netAmountPi, '0.25');
});

test('fee rates above 100 percent are clamped and cannot consume the full payment', () => {
  const normalized = normalizePlatformFeeBps('15000');
  assert.equal(normalized.feeBps, 10000);
  assert.equal(normalized.rateWasCapped, true);
  const quote = calculatePlatformFeeQuote('0.5', '15000');
  assert.equal(quote.platformFeeStroops, '4999999');
  assert.equal(quote.netAmountStroops, '1');
  assert.equal(quote.feeNeverExceedsAmount, true);
});

test('subscription preview calculates each cycle fee separately using integer arithmetic', () => {
  const quote = calculateSubscriptionFeePreview('1', '3', 100);
  assert.equal(quote.periods, 3);
  assert.equal(quote.perPeriod.platformFeePi, '0.01');
  assert.equal(quote.totalAmountPi, '3');
  assert.equal(quote.totalPlatformFeePi, '0.03');
  assert.equal(quote.totalNetAmountPi, '2.97');
  assert.equal(quote.billingEnabled, false);
  assert.equal(quote.mainnetSubscriptionContractAvailable, false);
});

test('subscription preview rejects invalid or excessive periods and overflow', () => {
  assert.equal(calculateSubscriptionFeePreview('1', '0', 100), null);
  assert.equal(calculateSubscriptionFeePreview('1', '121', 100), null);
  assert.equal(calculateSubscriptionFeePreview('1.00000001', '2', 100), null);
  assert.equal(calculateSubscriptionFeePreview('not-pi', '2', 100), null);
});
