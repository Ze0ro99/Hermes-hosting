import assert from 'node:assert/strict';
import test from 'node:test';
import { getPiGatewayReadiness } from '../lib/pi-readiness.mjs';

const mainnet = {
  PI_NETWORK: 'Pi Network',
  PI_MAINNET_APP_ENABLED: 'true',
  PI_SANDBOX_MODE: 'false',
  NEXT_PUBLIC_PI_SANDBOX_MODE: 'false',
  PI_APP_SESSION_SECRET: 'a-secure-random-session-secret-with-more-than-32-characters',
  PI_APP_VALIDATION_KEY: 'registered-mainnet-app-validation-key',
};

test('registered Mainnet app is identity-ready when explicit production settings and session encryption exist', () => {
  const result = getPiGatewayReadiness(mainnet);
  assert.equal(result.mainnetIdentityReady, true);
  assert.equal(result.network, 'Pi Network');
  assert.equal(result.sandboxMode, false);
  assert.equal(result.clientSandboxMode, false);
  assert.equal(result.status, 'mainnet_identity_ready');
  assert.deepEqual(result.missingRequirements, []);
});

test('all financial capabilities remain disabled even when Mainnet identity is ready', () => {
  const result = getPiGatewayReadiness({
    ...mainnet,
    PI_API_KEY: 'server-key',
    PI_APP_WALLET_ADDRESS: 'G' + 'A'.repeat(55),
    PI_PAYMENTS_ENABLED: 'true',
    PI_PAYMENT_INTENT_LEDGER_READY: 'true',
    PI_MAINNET_PAYMENTS_APPROVED: 'true',
    PI_ENTITLEMENT_LEDGER_ENABLED: 'true',
  });
  assert.equal(result.mainnetIdentityReady, true);
  assert.equal(result.paymentEnabled, false);
  assert.equal(result.paymentsEnabled, false);
  assert.equal(result.releaseFlagsEnabled, false);
  assert.equal(result.paymentFlagEnabled, false);
  assert.equal(result.paymentIntentLedgerReady, false);
  assert.equal(result.piApiKeyConfigured, true);
  assert.equal(result.piAppWalletAddressConfigured, true);
});

test('payment readiness requires explicit payment enablement, Pi approval and both ledger feature gates', () => {
  const result = getPiGatewayReadiness({
    ...mainnet,
    PI_MAINNET_PAYMENTS_ENABLED: 'true',
    PI_MAINNET_PAYMENTS_APPROVED: 'false',
    PI_PAYMENT_INTENT_LEDGER_READY: 'false',
    PI_ENTITLEMENT_LEDGER_ENABLED: 'false',
    PI_API_KEY: 'server-key',
    PI_APP_WALLET_ADDRESS: 'G' + 'A'.repeat(55),
  });
  assert.equal(result.paymentEnabled, false);
  assert.equal(result.paymentFlagEnabled, true);
  assert.equal(result.mainnetPaymentsApproved, false);
  assert.equal(result.paymentIntentLedgerFlagReady, false);
  assert.equal(result.entitlementLedgerEnabled, false);
  assert.ok(result.paymentRequirements.some((item) => item.includes('PI_MAINNET_PAYMENTS_APPROVED')));
  assert.ok(result.paymentRequirements.includes('PI_PAYMENT_INTENT_LEDGER_READY=true'));
  assert.ok(result.paymentRequirements.includes('PI_ENTITLEMENT_LEDGER_ENABLED=true'));
});

test('the PINETWORK_API_KEY alias is recognized as a server-only Pi Platform key', () => {
  const result = getPiGatewayReadiness({ ...mainnet, PINETWORK_API_KEY: 'mainnet-server-key' });
  assert.equal(result.piApiKeyConfigured, true);
  assert.equal(result.mainnetIdentityReady, true);
  assert.equal(result.paymentEnabled, false);
});

test('Testnet network cannot satisfy Mainnet readiness', () => {
  const result = getPiGatewayReadiness({ ...mainnet, PI_NETWORK: 'Pi Testnet' });
  assert.equal(result.mainnetIdentityReady, false);
  assert.equal(result.network, 'unconfigured_or_unsupported');
  assert.ok(result.missingRequirements.includes('PI_NETWORK=Pi Network'));
});

test('Sandbox mode is rejected for the Mainnet deployment', () => {
  const result = getPiGatewayReadiness({
    ...mainnet,
    PI_SANDBOX_MODE: 'true',
    NEXT_PUBLIC_PI_SANDBOX_MODE: 'true',
  });
  assert.equal(result.mainnetIdentityReady, false);
  assert.ok(result.missingRequirements.includes('PI_SANDBOX_MODE=false and NEXT_PUBLIC_PI_SANDBOX_MODE=false'));
});

test('mismatched SDK Sandbox settings are rejected', () => {
  const result = getPiGatewayReadiness({ ...mainnet, NEXT_PUBLIC_PI_SANDBOX_MODE: 'true' });
  assert.equal(result.mainnetIdentityReady, false);
  assert.ok(result.missingRequirements.includes('Pi SDK Sandbox settings must match'));
});

test('a missing or short session encryption secret blocks identity readiness', () => {
  for (const secret of ['', 'too-short']) {
    const result = getPiGatewayReadiness({ ...mainnet, PI_APP_SESSION_SECRET: secret });
    assert.equal(result.mainnetIdentityReady, false);
    assert.ok(result.missingRequirements.includes('PI_APP_SESSION_SECRET (32+ characters)'));
  }
});
