const MAX_SYNC_AGE_MS = 180_000;
const MAX_SAMPLE_GAP_MS = 180_000;

function timestamp(value) {
  if (typeof value !== 'string') return null;
  const parsed = Date.parse(value);
  return Number.isFinite(parsed) ? parsed : null;
}

function integer(value) {
  if (value === null || value === undefined || value === '') return null;
  const parsed = typeof value === 'number' ? value : Number(value);
  return Number.isSafeInteger(parsed) && parsed >= 0 ? parsed : null;
}

export function normalizePiMainnetHeartbeat(payload, nowMs = Date.now()) {
  const overview = payload?.data?.overview?.[0] ?? null;
  const sequence = integer(overview?.latest_ledger_sequence);
  const sampledAtMs = timestamp(payload?.fetchedAtUtc);
  const syncedAtMs = timestamp(overview?.indexer_last_synced_at);
  const closedAtMs = timestamp(overview?.latest_ledger_closed_at);
  if (sequence === null || sampledAtMs === null || syncedAtMs === null || closedAtMs === null) {
    return {
      status: 'unavailable',
      ledgerSequence: null,
      lastLedgerClosedAt: null,
      indexerSyncedAt: null,
      sampledAtUtc: null,
      activityCount15m: null,
      pulseHz: null,
      pulseMode: 'awaiting-verified-ledger-samples',
    };
  }

  const indexerRows = Array.isArray(payload?.data?.indexer) ? payload.data.indexer : [];
  const indexerHealthy = indexerRows.length > 0 && indexerRows.every((row) => row?.sync_status === 'healthy');
  const healthyResources = integer(overview?.healthy_resources);
  const totalResources = integer(overview?.total_resources);
  const resourceCoverageHealthy = healthyResources !== null
    && totalResources !== null
    && totalResources > 0
    && healthyResources === totalResources;
  const syncAgeMs = nowMs - syncedAtMs;
  const fresh = syncAgeMs >= -60_000 && syncAgeMs <= MAX_SYNC_AGE_MS;
  const status = payload?.status === 'connected' && indexerHealthy && resourceCoverageHealthy && fresh
    ? 'live'
    : 'stale';

  const window15m = Array.isArray(payload?.data?.windows)
    ? payload.data.windows.find((window) => window?.window_key === '15m')
    : null;

  return {
    status,
    ledgerSequence: sequence,
    lastLedgerClosedAt: new Date(closedAtMs).toISOString(),
    indexerSyncedAt: new Date(syncedAtMs).toISOString(),
    sampledAtUtc: new Date(sampledAtMs).toISOString(),
    activityCount15m: integer(window15m?.operation_count),
    pulseHz: null,
    pulseMode: 'awaiting-verified-ledger-samples',
  };
}

export function derivePiLedgerPulse(previous, current) {
  if (!previous || previous.status !== 'live' || !current || current.status !== 'live') return null;
  const previousSampleMs = timestamp(previous.sampledAtUtc);
  const currentSampleMs = timestamp(current.sampledAtUtc);
  const previousSequence = integer(previous.ledgerSequence);
  const currentSequence = integer(current.ledgerSequence);
  if (previousSampleMs === null || currentSampleMs === null || previousSequence === null || currentSequence === null) return null;

  const elapsedMs = currentSampleMs - previousSampleMs;
  const ledgerDelta = currentSequence - previousSequence;
  if (elapsedMs < 1_000 || elapsedMs > MAX_SAMPLE_GAP_MS || ledgerDelta <= 0) return null;

  const intervalMs = elapsedMs / ledgerDelta;
  if (!Number.isFinite(intervalMs) || intervalMs < 500 || intervalMs > 60_000) return null;
  return {
    ledgerIntervalMs: Math.round(intervalMs),
    pulseHz: Math.max(0.02, Math.min(2, 1_000 / intervalMs)),
    pulseMode: 'pi-mainnet-measured',
  };
}


/**
 * Coalesces concurrent refreshes so one slow network sample cannot race a newer sample.
 * The next refresh is allowed as soon as the active task settles.
 * @param {() => Promise<unknown>} task
 */
export function createSingleFlightTask(task) {
  let inFlight = null;
  return () => {
    if (inFlight) return inFlight;
    inFlight = Promise.resolve()
      .then(task)
      .finally(() => {
        inFlight = null;
      });
    return inFlight;
  };
}
