import assert from 'node:assert/strict';
import test from 'node:test';
import { getPiVerificationNote } from '../lib/pi-verification-status.mjs';

test('keeps payment checkout disabled when Mainnet payment prerequisites are not ready', () => {
  const note = getPiVerificationNote({
    paymentsEnabled: false,
    paymentEvidenceChecked: false,
    paymentEvidenceVerified: false,
  });
  assert.match(note, /Mainnet payment checkout remains disabled/);
  assert.doesNotMatch(note, /completed payment/i);
});

test('reports completed Mainnet U2A evidence as a prior transaction, not current user identity', () => {
  const note = getPiVerificationNote({
    paymentsEnabled: true,
    paymentEvidenceChecked: true,
    paymentEvidenceVerified: true,
  });
  assert.match(note, /Pi Platform-completed payment/);
  assert.match(note, /read back from Mainnet/);
  assert.match(note, /does not verify the current visitor's Pi Browser session/);
  assert.match(note, /manual renewal/);
  assert.match(note, /automatic recurring billing remains unavailable/);
  assert.doesNotMatch(note, /still requires a successful live Pi Browser transaction test/);
});

test('requires a live Pi Browser transaction test when no verified payment record exists', () => {
  const note = getPiVerificationNote({
    paymentsEnabled: true,
    paymentEvidenceChecked: true,
    paymentEvidenceVerified: false,
  });
  assert.match(note, /no completed, read-back-verified Mainnet U2A payment record/);
  assert.match(note, /successful live Pi Browser transaction test is still required/);
});

test('does not claim that no payment exists when the evidence ledger cannot be checked', () => {
  const note = getPiVerificationNote({
    paymentsEnabled: true,
    paymentEvidenceChecked: false,
    paymentEvidenceVerified: false,
  });
  assert.match(note, /private payment ledger could not be checked/);
  assert.match(note, /Configuration alone is not proof/);
  assert.doesNotMatch(note, /no completed, read-back-verified Mainnet U2A payment record is available yet/);
});
