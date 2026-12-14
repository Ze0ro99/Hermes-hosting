const ALLOWED_SOURCE_KEYS = new Set(['usgs-earthquakes', 'nasa-eonet', 'gdacs-global-disasters']);
const DEFAULT_MAX_AGE_MS = 6 * 60 * 60 * 1000;
const DEFAULT_TIMEOUT_MS = 1500;
const MAX_ROWS = 50;

function asText(value, maxLength) {
  if (typeof value !== 'string') return '';
  return value.replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, maxLength);
}

function safeSourceUrl(value, sourceKey) {
  if (typeof value !== 'string' || value.length > 2048) return '';
  try {
    const url = new URL(value);
    if (url.protocol !== 'https:' || url.username || url.password) return '';
    const allowedHost = sourceKey === 'usgs-earthquakes'
      ? url.hostname === 'earthquake.usgs.gov'
      : sourceKey === 'nasa-eonet'
        ? url.hostname === 'eonet.gsfc.nasa.gov'
        : sourceKey === 'gdacs-global-disasters'
          ? url.hostname === 'www.gdacs.org'
          : false;
    return allowedHost ? url.toString() : '';
  } catch {
    return '';
  }
}

function boundedNumber(value, min, max) {
  const number = typeof value === 'number' ? value : Number(value);
  return Number.isFinite(number) && number >= min && number <= max ? number : null;
}

/**
 * Read only recently observed, source-attributed hazard rows for graceful
 * degradation when an upstream feed is unavailable. This cache is never
 * written back as a new observation and never treated as live telemetry.
 */
/**
 * @param {{
 *   baseUrl?: string,
 *   headers?: Record<string, string>,
 *   fetchImpl?: typeof fetch,
 *   now?: number,
 *   maxAgeMs?: number,
 *   timeoutMs?: number,
 * }} options
 */
export async function fetchCachedHazards({
  baseUrl,
  headers,
  fetchImpl = fetch,
  now = Date.now(),
  maxAgeMs = DEFAULT_MAX_AGE_MS,
  timeoutMs = DEFAULT_TIMEOUT_MS,
} = {}) {
  if (typeof baseUrl !== 'string' || !headers || typeof headers !== 'object') return [];
  if (!Number.isFinite(now) || !Number.isInteger(maxAgeMs) || maxAgeMs < 60_000 || maxAgeMs > DEFAULT_MAX_AGE_MS ||
      !Number.isInteger(timeoutMs) || timeoutMs < 250 || timeoutMs > 5000) return [];

  let base;
  try {
    base = new URL(baseUrl);
  } catch {
    return [];
  }
  if (base.protocol !== 'https:' || !/^[a-z0-9-]+\.supabase\.co$/i.test(base.hostname)) return [];

  const url = new URL('/rest/v1/rpc/get_recent_public_map_hazards', base);

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const response = await fetchImpl(url.toString(), {
      method: 'POST',
      headers: { ...headers, Accept: 'application/json', 'Content-Type': 'application/json' },
      body: '{}',
      cache: 'no-store',
      signal: controller.signal,
    });
    if (!response || !response.ok) return [];
    const rows = await response.json();
    if (!Array.isArray(rows)) return [];

    const normalized = [];
    for (const row of rows) {
      if (!row || typeof row !== 'object' || Array.isArray(row)) continue;
      const sourceKey = asText(row.source_key, 80);
      if (!ALLOWED_SOURCE_KEYS.has(sourceKey)) continue;

      const externalId = asText(row.external_id, 220);
      const title = asText(row.title, 500);
      const occurredAtMs = typeof row.occurred_at === 'string' ? Date.parse(row.occurred_at) : NaN;
      const observedAtMs = typeof row.observed_at === 'string' ? Date.parse(row.observed_at) : NaN;
      const latitude = boundedNumber(row.latitude, -90, 90);
      const longitude = boundedNumber(row.longitude, -180, 180);
      const sourceUrl = safeSourceUrl(row.source_url, sourceKey);

      if (!externalId || !title || !Number.isFinite(occurredAtMs) || occurredAtMs <= 0 ||
          !Number.isFinite(observedAtMs) || observedAtMs < now - maxAgeMs ||
          observedAtMs > now + 5 * 60 * 1000 || latitude === null || longitude === null || !sourceUrl) continue;

      const magnitude = row.magnitude === null || row.magnitude === undefined
        ? null
        : boundedNumber(row.magnitude, -10, 10_000);
      normalized.push({
        sourceKey,
        externalId,
        title,
        severityLabel: asText(row.severity_label, 100) || (sourceKey === 'nasa-eonet' ? 'Unrated (NASA EONET)' : sourceKey === 'gdacs-global-disasters' ? 'GDACS alert level unavailable' : 'Magnitude unavailable'),
        hazardType: asText(row.hazard_type, 40),
        magnitude,
        latitude,
        longitude,
        locationLabel: asText(row.location_label, 250) || title,
        occurredAt: new Date(occurredAtMs).toISOString(),
        observedAt: new Date(observedAtMs).toISOString(),
        sourceUrl,
      });
    }

    return normalized.slice(0, MAX_ROWS);
  } catch {
    return [];
  } finally {
    clearTimeout(timeout);
  }
}
