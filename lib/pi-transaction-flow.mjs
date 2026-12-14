/**
 * Build a bounded graph from indexed, successful Pi Mainnet native payment operations.
 * This is a view over public Horizon records, not a validator or a transaction executor.
 *
 * @param {Array<Record<string, unknown>>} rows
 * @param {{maxAccounts?: number, maxEdges?: number, verifiedAppReceiptHashes?: Set<string>}} [options]
 */
export function buildPiNativePaymentNetwork(rows, options = {}) {
  const maxAccounts = Math.max(2, Math.min(48, Math.floor(options.maxAccounts ?? 28)));
  const maxEdges = Math.max(1, Math.min(80, Math.floor(options.maxEdges ?? 44)));
  const verifiedAppReceiptHashes = options.verifiedAppReceiptHashes instanceof Set
    ? new Set([...options.verifiedAppReceiptHashes].filter((hash) => typeof hash === 'string').map((hash) => hash.toLowerCase()))
    : new Set();
  const input = Array.isArray(rows) ? rows : [];
  const groups = new Map();
  const accounts = new Map();
  const transactionHashes = new Set();
  let nativePaymentVolumePi = 0;
  let amountRecords = 0;
  let unlinkedPaymentOperations = 0;
  let verifiedAppReceiptOperations = 0;
  let verifiedAppReceiptVolumePi = 0;

  const parseAmount = (value) => {
    if (value === null || value === undefined || value === '') return null;
    const amount = Number(value);
    return Number.isFinite(amount) && amount >= 0 ? amount : null;
  };
  const timestamp = (value) => {
    const parsed = typeof value === 'string' ? Date.parse(value) : NaN;
    return Number.isFinite(parsed) ? parsed : 0;
  };

  for (const row of input) {
    if (!row || row.operation_type !== 'payment' ||
        row.asset_type !== 'native' || row.transaction_successful !== true) continue;

    const from = typeof row.from_account === 'string' ? row.from_account.trim() : '';
    const to = typeof row.to_account === 'string' ? row.to_account.trim() : '';
    if (!from || !to || from === to || from.length > 160 || to.length > 160) {
      unlinkedPaymentOperations += 1;
      continue;
    }

    const amount = parseAmount(row.amount);
    if (amount !== null) {
      nativePaymentVolumePi += amount;
      amountRecords += 1;
    }

    const hash = typeof row.transaction_hash === 'string' ? row.transaction_hash.toLowerCase() : '';
    if (hash) transactionHashes.add(hash);
    const isVerifiedAppReceipt = Boolean(hash) && verifiedAppReceiptHashes.has(hash);
    if (isVerifiedAppReceipt) {
      verifiedAppReceiptOperations += 1;
      if (amount !== null) verifiedAppReceiptVolumePi += amount;
    }

    for (const [address, direction] of [[from, 'sent'], [to, 'received']]) {
      const account = accounts.get(address) ?? {
        address,
        sentOperations: 0,
        receivedOperations: 0,
        sentPi: 0,
        receivedPi: 0,
        lastActivityAt: null,
        lastActivityMs: 0,
      };
      if (direction === 'sent') {
        account.sentOperations += 1;
        if (amount !== null) account.sentPi += amount;
      } else {
        account.receivedOperations += 1;
        if (amount !== null) account.receivedPi += amount;
      }
      const at = timestamp(row.created_at);
      if (at >= account.lastActivityMs) {
        account.lastActivityMs = at;
        account.lastActivityAt = typeof row.created_at === 'string' ? row.created_at : null;
      }
      accounts.set(address, account);
    }

    const key = from + '\u0000' + to;
    const edge = groups.get(key) ?? {
      id: 'payment-' + from + '-' + to,
      from,
      to,
      operationCount: 0,
      verifiedAppOperationCount: 0,
      verifiedAppTransactionHashes: new Set(),
      verifiedAppNativePiVolume: 0,
      transactionHashes: new Set(),
      nativePiVolume: 0,
      amountRecords: 0,
      latestTransactionHash: null,
      latestLedger: null,
      latestCreatedAt: null,
      latestActivityMs: 0,
    };
    edge.operationCount += 1;
    if (hash) edge.transactionHashes.add(hash);
    if (isVerifiedAppReceipt) {
      edge.verifiedAppOperationCount += 1;
      if (hash) edge.verifiedAppTransactionHashes.add(hash);
      if (amount !== null) edge.verifiedAppNativePiVolume += amount;
    }
    if (amount !== null) {
      edge.nativePiVolume += amount;
      edge.amountRecords += 1;
    }
    const at = timestamp(row.created_at);
    if (at >= edge.latestActivityMs) {
      edge.latestActivityMs = at;
      edge.latestTransactionHash = hash || null;
      edge.latestLedger = row.ledger_sequence ?? null;
      edge.latestCreatedAt = typeof row.created_at === 'string' ? row.created_at : null;
    }
    groups.set(key, edge);
  }

  const selectedAccounts = [...accounts.values()]
    .sort((a, b) =>
      (b.sentOperations + b.receivedOperations) - (a.sentOperations + a.receivedOperations)
      || a.address.localeCompare(b.address),
    )
    .slice(0, maxAccounts);
  const selectedIds = new Set(selectedAccounts.map((account) => account.address));

  const selectedEdges = [...groups.values()]
    .filter((edge) => selectedIds.has(edge.from) && selectedIds.has(edge.to))
    .sort((a, b) =>
      b.operationCount - a.operationCount
      || b.latestActivityMs - a.latestActivityMs
      || a.from.localeCompare(b.from)
      || a.to.localeCompare(b.to),
    )
    .slice(0, maxEdges)
    .map((edge) => ({
      id: edge.id,
      from: edge.from,
      to: edge.to,
      operationCount: edge.operationCount,
      transactionCount: edge.transactionHashes.size,
      verifiedAppOperationCount: edge.verifiedAppOperationCount,
      verifiedAppTransactionCount: edge.verifiedAppTransactionHashes.size,
      verifiedAppNativePiVolume: Number(edge.verifiedAppNativePiVolume.toFixed(7)),
      nativePiVolume: Number(edge.nativePiVolume.toFixed(7)),
      amountRecords: edge.amountRecords,
      latestTransactionHash: edge.latestTransactionHash,
      latestLedger: edge.latestLedger,
      latestCreatedAt: edge.latestCreatedAt,
    }));

  return {
    sampledRows: input.length,
    successfulNativePaymentOperations: [...groups.values()].reduce((sum, edge) => sum + edge.operationCount, 0),
    uniqueTransactions: transactionHashes.size,
    verifiedAppReceiptOperations,
    verifiedAppReceiptVolumePi: Number(verifiedAppReceiptVolumePi.toFixed(7)),
    nativePaymentVolumePi: Number(nativePaymentVolumePi.toFixed(7)),
    amountRecords,
    unlinkedPaymentOperations,
    displayedAccounts: selectedAccounts.length,
    displayedPairs: selectedEdges.length,
    accounts: selectedAccounts.map((account) => ({
      id: account.address,
      address: account.address,
      sentOperations: account.sentOperations,
      receivedOperations: account.receivedOperations,
      sentPi: Number(account.sentPi.toFixed(7)),
      receivedPi: Number(account.receivedPi.toFixed(7)),
      lastActivityAt: account.lastActivityAt,
    })),
    edges: selectedEdges,
  };
}
