import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildPiProtocolCompatibility,
  normalizePiMainnetLedgerProtocol,
} from '../lib/pi-protocol-readiness.mjs';

const makeLedger = (version) => ({
  _embedded: {
    records: [{
      sequence: '123456',
      hash: 'a'.repeat(64),
      protocol_version: version,
      base_fee_in_stroops: '100',
      closed_at: '2026-12-06T16:00:00Z',
    }],
  },
});

test('normalizes the latest Horizon ledger and protocol version', () => {
  const result = normalizePiMainnetLedgerProtocol(makeLedger(28));
  assert.equal(result.protocolVersion, 28);
  assert.equal(result.sequence, '123456');
  assert.equal(result.baseFeeStroops, '100');
  assert.equal(result.closedAt, '2026-12-06T16:00:00Z');
});

test('accepts a numeric protocol version serialized as a string', () => {
  const result = normalizePiMainnetLedgerProtocol(makeLedger('30'));
  assert.equal(result.protocolVersion, 30);
});

test('rejects empty, malformed, and unsafe protocol responses', () => {
  assert.equal(normalizePiMainnetLedgerProtocol(null), null);
  assert.equal(normalizePiMainnetLedgerProtocol({ _embedded: { records: [] } }), null);
  assert.equal(normalizePiMainnetLedgerProtocol(makeLedger('30.1')), null);
  assert.equal(normalizePiMainnetLedgerProtocol(makeLedger('9999')), null);
  assert.equal(normalizePiMainnetLedgerProtocol(makeLedger('not-a-version')), null);
});

test('protocol 28 observation does not claim protocol 29 or 30', () => {
  const result = buildPiProtocolCompatibility(28);
  assert.deepEqual(result.versionMilestones, { v28: true, v29: false, v30: false });
  assert.equal(result.capabilityVerification, 'not_claimed');
  assert.equal(result.applicationIntegration.stellarJavaScriptSdkInstalled, false);
  assert.equal(result.applicationIntegration.sorobanTransactionBuilding, false);
});

test('protocol 30 observation reports the version without enabling contract or payment actions', () => {
  const result = buildPiProtocolCompatibility(30);
  assert.deepEqual(result.versionMilestones, { v28: true, v29: true, v30: true });
  assert.equal(result.applicationIntegration.smartContractDeployment, false);
  assert.equal(result.applicationIntegration.walletSigning, false);
  assert.equal(result.applicationIntegration.a2uTransfers, false);
  assert.equal(result.applicationIntegration.x402Settlement, false);
  assert.match(result.note, /does not independently prove/);
});

test('refuses to build a compatibility report from an invalid version', () => {
  assert.throws(() => buildPiProtocolCompatibility(0), TypeError);
  assert.throws(() => buildPiProtocolCompatibility(30.5), TypeError);
});

test('service status panel renders the live Pi protocol signal without coupling health availability', async () => {
  const { readFile } = await import('node:fs/promises');
  const component = await readFile(new URL('../components/ServiceStatusPanel.tsx', import.meta.url), 'utf8');
  const translations = await readFile(new URL('../lib/portal-i18n.ts', import.meta.url), 'utf8');

  assert.match(component, /fetch\('\/api\/pi\/network-readiness'/);
  assert.match(component, /Promise\.allSettled/);
  assert.match(component, /pi-protocol-status-heading/);
  assert.match(component, /protocolCopy\.version/);
  assert.match(component, /protocolCopy\.ledger/);
  assert.match(component, /protocolCopy\.note/);
  assert.match(translations, /export const PI_PROTOCOL_COPY/);
  for (const locale of ['en:', 'ar:', 'fr:', 'id:', 'vi:']) {
    assert.ok(translations.includes(locale), `Missing protocol copy locale: ${locale}`);
  }
});
