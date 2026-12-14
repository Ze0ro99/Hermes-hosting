import test from 'node:test';
import assert from 'node:assert/strict';
import { buildPiNativePaymentNetwork } from '../lib/pi-transaction-flow.mjs';

const payment = (id, from, to, amount, hash, createdAt = '2026-12-07T23:50:00.000Z') => ({
  id,
  operation_type: 'payment',
  asset_type: 'native',
  transaction_successful: true,
  from_account: from,
  to_account: to,
  amount,
  transaction_hash: hash,
  ledger_sequence: 30150840,
  created_at: createdAt,
});

test('Pi flow network includes only successful native payment operations with two real account endpoints', () => {
  const rows = [
    payment('1', 'G-SENDER-ONE', 'G-RECEIVER-ONE', '1.25', 'tx-1'),
    payment('2', 'G-SENDER-ONE', 'G-RECEIVER-TWO', '0.5', 'tx-2'),
    { ...payment('3', 'G-SENDER-ONE', 'G-RECEIVER-THREE', '99', 'tx-3'), asset_type: 'credit_alphanum4' },
    { ...payment('4', 'G-SENDER-ONE', 'G-RECEIVER-THREE', '99', 'tx-4'), transaction_successful: false },
    { ...payment('5', null, 'G-RECEIVER-THREE', '99', 'tx-5') },
    { ...payment('6', 'G-SENDER-ONE', 'G-SENDER-ONE', '99', 'tx-6') },
  ];
  const graph = buildPiNativePaymentNetwork(rows);

  assert.equal(graph.successfulNativePaymentOperations, 2);
  assert.equal(graph.uniqueTransactions, 2);
  assert.equal(graph.nativePaymentVolumePi, 1.75);
  assert.equal(graph.displayedAccounts, 3);
  assert.equal(graph.displayedPairs, 2);
  assert.equal(graph.unlinkedPaymentOperations, 2);
  assert.ok(graph.edges.every((edge) => edge.operationCount > 0 && edge.transactionCount > 0));
});

test('repeated real sender-recipient routes are aggregated without losing unique transaction count', () => {
  const rows = [
    payment('1', 'G-SENDER', 'G-RECEIVER', '0.25', 'tx-a'),
    payment('2', 'G-SENDER', 'G-RECEIVER', '0.5', 'tx-b'),
    payment('3', 'G-SENDER', 'G-RECEIVER', '0.75', 'tx-b'),
  ];
  const graph = buildPiNativePaymentNetwork(rows);

  assert.equal(graph.edges.length, 1);
  assert.equal(graph.edges[0].operationCount, 3);
  assert.equal(graph.edges[0].transactionCount, 2);
  assert.equal(graph.edges[0].nativePiVolume, 1.5);
  assert.equal(graph.accounts.find((item) => item.address === 'G-SENDER').sentOperations, 3);
  assert.equal(graph.accounts.find((item) => item.address === 'G-RECEIVER').receivedOperations, 3);
});

test('graph bounds the account and route surface and does not invent links', () => {
  const rows = [];
  for (let index = 0; index < 80; index += 1) {
    rows.push(payment(
      String(index),
      'G-SENDER-' + index,
      'G-RECEIVER-' + index,
      '0.1',
      'tx-' + index,
      new Date(1796687000000 + index * 1000).toISOString(),
    ));
  }
  const graph = buildPiNativePaymentNetwork(rows, { maxAccounts: 12, maxEdges: 8 });

  assert.ok(graph.accounts.length <= 12);
  assert.ok(graph.edges.length <= 8);
  assert.ok(graph.edges.every((edge) =>
    graph.accounts.some((account) => account.address === edge.from) &&
    graph.accounts.some((account) => account.address === edge.to)
  ));
  assert.equal(graph.successfulNativePaymentOperations, 80);
});

test('invalid, missing and non-finite amounts do not affect the native Pi volume', () => {
  const rows = [
    payment('1', 'G-SENDER', 'G-RECEIVER', '1.125', 'tx-1'),
    payment('2', 'G-SENDER', 'G-RECEIVER', 'not-a-number', 'tx-2'),
    payment('3', 'G-SENDER', 'G-RECEIVER', null, 'tx-3'),
  ];
  const graph = buildPiNativePaymentNetwork(rows);
  assert.equal(graph.nativePaymentVolumePi, 1.125);
  assert.equal(graph.amountRecords, 1);
  assert.equal(graph.edges[0].amountRecords, 1);
});


test('gold thread metadata is attached only to explicit verified receipt hashes', () => {
  const rows = [
    payment('1', 'G-SENDER', 'G-RECEIVER', '0.0001', 'tx-verified'),
    payment('2', 'G-SENDER', 'G-RECEIVER', '4.5', 'tx-ordinary'),
    payment('3', 'G-OTHER', 'G-RECEIVER', '0.0001', 'tx-verified'),
  ];
  const graph = buildPiNativePaymentNetwork(rows, {
    verifiedAppReceiptHashes: new Set(['TX-VERIFIED']),
  });

  assert.equal(graph.verifiedAppReceiptOperations, 2);
  assert.equal(graph.verifiedAppReceiptVolumePi, 0.0002);
  assert.equal(graph.edges.length, 2);
  const sharedRoute = graph.edges.find((edge) => edge.from === 'G-SENDER');
  assert.equal(sharedRoute.operationCount, 2);
  assert.equal(sharedRoute.verifiedAppOperationCount, 1);
  assert.equal(sharedRoute.verifiedAppTransactionCount, 1);
  assert.equal(sharedRoute.verifiedAppNativePiVolume, 0.0001);
  const otherRoute = graph.edges.find((edge) => edge.from === 'G-OTHER');
  assert.equal(otherRoute.verifiedAppOperationCount, 1);
});
