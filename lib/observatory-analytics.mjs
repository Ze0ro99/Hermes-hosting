const SOURCES = [
  { key: 'GDACS', label: 'GDACS' },
  { key: 'USGS_Seismic', label: 'USGS' },
  { key: 'NASA_EONET', label: 'NASA EONET' },
  { key: 'OSINT_Relay', label: 'OSINT' },
];

const CATEGORIES = [
  { key: 'seismic', label: 'Seismic' },
  { key: 'natural_hazard', label: 'Natural hazards' },
  { key: 'cyber_infra', label: 'Cyber / infrastructure' },
  { key: 'maritime', label: 'Maritime' },
];

function timestampMs(value) {
  if (typeof value !== 'string' || value.length === 0) return NaN;
  return Date.parse(value);
}

function normalizeNow(value) {
  const result = typeof value === 'number' ? value : Date.parse(value);
  return Number.isFinite(result) ? result : Date.now();
}

/**
 * Build fixed-width UTC buckets from the timestamps already present in the
 * current workspace snapshot. These are record-arrival/timestamp counts, not
 * incident rates, event probabilities, or a historical database time series.
 */
export function buildObservatoryActivityBuckets({
  events = [],
  signals = [],
  now = Date.now(),
  windowHours = 24,
  bucketCount = 6,
} = {}) {
  const endMs = normalizeNow(now);
  const safeHours = Number.isFinite(windowHours) ? Math.max(1, Math.min(168, windowHours)) : 24;
  const safeCount = Number.isInteger(bucketCount) ? Math.max(1, Math.min(24, bucketCount)) : 6;
  const startMs = endMs - safeHours * 60 * 60 * 1000;
  const bucketMs = (endMs - startMs) / safeCount;
  const buckets = Array.from({ length: safeCount }, (_, index) => ({
    index,
    startUtc: new Date(startMs + index * bucketMs).toISOString(),
    endUtc: new Date(startMs + (index + 1) * bucketMs).toISOString(),
    workspaceEvents: 0,
    externalSignals: 0,
  }));

  const add = (value, field) => {
    const time = timestampMs(value);
    if (!Number.isFinite(time) || time < startMs || time > endMs) return;
    const index = Math.min(safeCount - 1, Math.floor((time - startMs) / bucketMs));
    buckets[index][field] += 1;
  };

  for (const event of Array.isArray(events) ? events : []) add(event?.timestamp, 'workspaceEvents');
  for (const signal of Array.isArray(signals) ? signals : []) {
    add(signal?.observedAtIso || signal?.publishedAtIso, 'externalSignals');
  }

  return buckets;
}

export function buildObservatorySourceMix(signals = []) {
  const counts = new Map(SOURCES.map((source) => [source.key, 0]));
  for (const signal of Array.isArray(signals) ? signals : []) {
    if (counts.has(signal?.source)) counts.set(signal.source, counts.get(signal.source) + 1);
  }
  return SOURCES.map((source) => ({ ...source, count: counts.get(source.key) || 0 }));
}

export function buildObservatoryCategoryMix(signals = []) {
  const counts = new Map(CATEGORIES.map((category) => [category.key, 0]));
  for (const signal of Array.isArray(signals) ? signals : []) {
    if (counts.has(signal?.category)) counts.set(signal.category, counts.get(signal.category) + 1);
  }
  return CATEGORIES.map((category) => ({ ...category, count: counts.get(category.key) || 0 }));
}

/**
 * Data-integrity indicators describe fields present in the current source
 * snapshot. They do not assess provider credibility or geographic coverage.
 */
export function buildObservatoryDataQualitySummary({ signals = [], now = Date.now() } = {}) {
  const safeSignals = Array.isArray(signals) ? signals : [];
  const endMs = normalizeNow(now);
  let timestamped = 0;
  let coordinateValid = 0;
  let freshWithin24h = 0;
  const knownSources = new Set(SOURCES.map((source) => source.key));
  const observedSources = new Set();

  for (const signal of safeSignals) {
    if (knownSources.has(signal?.source)) observedSources.add(signal.source);
    const lat = signal?.lat;
    const lng = signal?.lng;
    if (Number.isFinite(lat) && lat >= -90 && lat <= 90
      && Number.isFinite(lng) && lng >= -180 && lng <= 180) coordinateValid += 1;
    const time = timestampMs(signal?.observedAtIso || signal?.publishedAtIso);
    if (Number.isFinite(time) && time > 0 && time <= endMs) {
      timestamped += 1;
      if (time >= endMs - 24 * 60 * 60 * 1000) freshWithin24h += 1;
    }
  }

  const total = safeSignals.length;
  return {
    signalCount: total,
    timestampedSignalCount: timestamped,
    timestampCoveragePct: total ? Math.round(timestamped / total * 100) : null,
    coordinateValidSignalCount: coordinateValid,
    coordinateCompletenessPct: total ? Math.round(coordinateValid / total * 100) : null,
    recognizedSourceCount: observedSources.size,
    signalsWithin24h: freshWithin24h,
  };
}
