export const PI_MAINNET_DATA_CACHE_TTL_SECONDS = 20;
export const PI_MAINNET_DATA_STALE_AFTER_SECONDS = 120;
export const PI_MAINNET_DATA_STALE_WHILE_REVALIDATE_SECONDS = 40;

const REQUIRED_RESOURCES = ["transactions", "operations"];

function toTimestamp(value) {
  if (typeof value !== "string" || !value.trim()) return null;
  const timestamp = Date.parse(value);
  return Number.isFinite(timestamp) ? timestamp : null;
}

export function buildPiMainnetDataFreshness(indexerRows, nowMs = Date.now()) {
  const rows = Array.isArray(indexerRows) ? indexerRows : [];
  const byResource = new Map(
    rows
      .filter((row) => row && typeof row === "object" && !Array.isArray(row))
      .map((row) => [row.resource, row]),
  );
  const required = REQUIRED_RESOURCES.map((resource) => byResource.get(resource) ?? null);
  const timestamps = required.map((row) => row ? toTimestamp(row.last_synced_at) : null);
  const allPresent = required.every(Boolean);
  const allTimestampsValid = timestamps.every((value) => value !== null);
  const allHealthy = required.every((row) => row?.sync_status === "healthy");
  const sourceLastSyncedMs = allTimestampsValid ? Math.min(...timestamps) : null;
  const rawAgeSeconds = sourceLastSyncedMs === null
    ? null
    : Math.floor((nowMs - sourceLastSyncedMs) / 1000);
  const allTimestampsWithinClockSkew = timestamps.every(
    (value) => value !== null && value <= nowMs + 30_000,
  );
  const clockSkewValid = rawAgeSeconds !== null && rawAgeSeconds >= -30 && allTimestampsWithinClockSkew;
  const ageSeconds = rawAgeSeconds === null ? null : Math.max(0, rawAgeSeconds);

  let status = "unknown";
  if (allPresent && allTimestampsValid) {
    if (!allHealthy) status = "partial";
    else if (!clockSkewValid) status = "unknown";
    else if (ageSeconds > PI_MAINNET_DATA_STALE_AFTER_SECONDS) status = "stale";
    else status = "fresh";
  }

  return {
    status,
    sourceLastSyncedAtUtc: sourceLastSyncedMs === null ? null : new Date(sourceLastSyncedMs).toISOString(),
    sourceAgeSeconds: clockSkewValid ? ageSeconds : null,
    requiredResources: REQUIRED_RESOURCES,
    cacheMaxAgeSeconds: PI_MAINNET_DATA_CACHE_TTL_SECONDS,
    staleWhileRevalidateSeconds: PI_MAINNET_DATA_STALE_WHILE_REVALIDATE_SECONDS,
    staleAfterSeconds: PI_MAINNET_DATA_STALE_AFTER_SECONDS,
  };
}
