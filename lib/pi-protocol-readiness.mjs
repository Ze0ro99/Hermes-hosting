import { parseHorizonStroops } from './pi-horizon-fees.mjs';

function readLedgerRecords(payload) {
  if (!payload || typeof payload !== 'object' || Array.isArray(payload)) return [];
  const embedded = payload._embedded;
  if (!embedded || typeof embedded !== 'object' || Array.isArray(embedded)) return [];
  return Array.isArray(embedded.records) ? embedded.records : [];
}

function boundedString(value, max = 80) {
  if (typeof value !== 'string' && typeof value !== 'number') return null;
  const text = String(value).trim();
  return text && text.length <= max ? text : null;
}

export function normalizePiMainnetLedgerProtocol(payload) {
  const records = readLedgerRecords(payload);
  const ledger = records[0];
  if (!ledger || typeof ledger !== 'object' || Array.isArray(ledger)) return null;

  const rawVersion = ledger.protocol_version;
  const protocolVersion = typeof rawVersion === 'number'
    ? rawVersion
    : typeof rawVersion === 'string' && /^\d{1,3}$/.test(rawVersion.trim())
      ? Number(rawVersion)
      : NaN;
  if (!Number.isSafeInteger(protocolVersion) || protocolVersion < 1 || protocolVersion > 999) return null;

  const baseFee = parseHorizonStroops(ledger.base_fee_in_stroops);
  const sequence = boundedString(ledger.sequence, 40);
  const hash = boundedString(ledger.hash, 80);

  return {
    protocolVersion,
    sequence,
    hash,
    baseFeeStroops: baseFee === null ? null : baseFee.toString(),
    closedAt: boundedString(ledger.closed_at, 40),
  };
}

export function buildPiProtocolCompatibility(protocolVersion) {
  if (!Number.isSafeInteger(protocolVersion) || protocolVersion < 1 || protocolVersion > 999) {
    throw new TypeError('A valid observed Pi Mainnet protocol version is required.');
  }

  return {
    observedProtocolVersion: protocolVersion,
    versionMilestones: {
      v28: protocolVersion >= 28,
      v29: protocolVersion >= 29,
      v30: protocolVersion >= 30,
    },
    applicationIntegration: {
      stellarJavaScriptSdkInstalled: false,
      rawLedgerXdrDecoding: false,
      sorobanTransactionBuilding: false,
      smartContractDeployment: false,
      walletSigning: false,
      a2uTransfers: false,
      x402Settlement: false,
    },
    capabilityVerification: 'not_claimed',
    note: 'The protocol number is read from the latest Pi Mainnet Horizon ledger. It does not independently prove that every upstream Stellar CAP is enabled in the Pi fork. This application does not currently build or sign Soroban transactions; keep protocol-specific features disabled until Pi compatibility, SDK/XDR support, tests, and required approvals are verified.',
  };
}
