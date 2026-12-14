export const HERMES_HEARTBEAT_INTERVAL_SECONDS = 300;
export const HERMES_LIVENESS_WINDOW_SECONDS = 11 * 60;

/**
 * Normalize private, owner-scoped Hermes device rows into a minimal liveness
 * summary. No device identifiers, labels, public keys, or receipts are returned.
 */
export function deriveHermesDeviceLiveness(rows, now = Date.now()) {
  if (!Array.isArray(rows)) {
    return { status: 'unavailable', paired: false, deviceCount: 0, lastSeenAt: null, heartbeatAgeSeconds: null };
  }
  const activeRows = rows.filter((row) => row && row.status === 'active');
  const timestamps = activeRows
    .map((row) => typeof row.last_seen_at === 'string' ? row.last_seen_at : null)
    .filter(Boolean)
    .map((value) => ({ value, time: Date.parse(value) }))
    .filter((item) => Number.isFinite(item.time))
    .sort((left, right) => right.time - left.time);
  const latest = timestamps[0] || null;
  const ageMs = latest ? now - latest.time : null;
  const clockValid = ageMs !== null && ageMs >= -60;
  const fresh = clockValid && ageMs <= HERMES_LIVENESS_WINDOW_SECONDS * 1000;
  return {
    status: fresh ? 'live' : activeRows.length ? 'stale' : 'unpaired',
    paired: fresh,
    deviceCount: activeRows.length,
    lastSeenAt: latest ? latest.value : null,
    heartbeatAgeSeconds: ageMs === null || ageMs < -60 ? null : Math.max(0, Math.floor(ageMs / 1000)),
  };
}
