/**
 * Temporal context for selected Observatory map records.
 *
 * Compares timestamped records only when their timestamp basis matches the
 * selected record. Publisher time, event time, workspace time and observation
 * time are never mixed in one velocity calculation.
 *
 * Velocity is a feed/workspace arrival proxy, not a physical incident rate,
 * causal escalation measure or forecast.
 */

const TIME_FIELDS = [
  ['occurredAtIso', 'event_occurrence'],
  ['occurredAt', 'event_occurrence'],
  ['occurred_at', 'event_occurrence'],
  ['observedAtIso', 'source_observation'],
  ['publishedAtIso', 'publisher_publication'],
  ['published_at', 'publisher_publication'],
  ['timestamp', 'workspace_timestamp'],
  ['observedAt', 'source_observation'],
  ['observed_at', 'source_observation'],
  ['fetchedAt', 'ingestion_fetch'],
  ['fetched_at', 'ingestion_fetch'],
];

/** @param {any} record */
function parseTimestamp(record) {
  for (const [field, basis] of TIME_FIELDS) {
    const candidate = record?.[field];
    if (typeof candidate !== 'string' && typeof candidate !== 'number') continue;
    const parsed = typeof candidate === 'number' ? candidate : Date.parse(candidate);
    if (!Number.isFinite(parsed)) continue;
    const value = typeof candidate === 'number' && parsed < 1e12 ? parsed * 1000 : parsed;
    return { value, basis, field };
  }
  return null;
}

/** @param {{kind?: string, id?: string}|null} selectedItem @param {any[]} events @param {any[]} signals */
function selectedRecord(selectedItem, events, signals) {
  if (selectedItem?.kind === 'event') return events.find((item) => item?.id === selectedItem.id) ?? null;
  if (selectedItem?.kind === 'global_signal') return signals.find((item) => item?.id === selectedItem.id) ?? null;
  return null;
}

/**
 * @param {{selectedItem?: {kind: string, id: string}|null, events?: any[], signals?: any[], now?: number}} [input]
 */
export function computeSelectedTemporalIndicators({
  selectedItem,
  events = [],
  signals = [],
  now = Date.now(),
} = {}) {
  if (!selectedItem || !Number.isFinite(now)) return null;
  const record = selectedRecord(selectedItem, events, signals);
  if (!record) return null;

  const selectedTimestamp = parseTimestamp(record);
  const selectedAt = selectedTimestamp?.value ?? null;
  const timestampBasis = selectedTimestamp?.basis ?? null;
  const timestampInFuture = selectedAt !== null && selectedAt > now;
  const comparableRecords = [
    ...events.map((item) => ({ kind: 'event', item })),
    ...signals.map((item) => ({ kind: 'global_signal', item })),
  ]
    .map(({ kind, item }) => ({ kind, item, timestamp: parseTimestamp(item) }))
    .filter(({ timestamp }) => timestamp !== null && timestamp.basis === timestampBasis);

  const validTimes = comparableRecords
    .map(({ timestamp }) => timestamp.value)
    .filter((value) => value <= now);

  const lastHourStart = now - 60 * 60 * 1000;
  const previousHourStart = now - 2 * 60 * 60 * 1000;
  const lastHour = validTimes.filter((value) => value >= lastHourStart).length;
  const previousHour = validTimes.filter((value) => value >= previousHourStart && value < lastHourStart).length;

  const last15Start = now - 15 * 60 * 1000;
  const previous45Start = now - 60 * 60 * 1000;
  const last15 = validTimes.filter((value) => value >= last15Start).length;
  const previous45 = validTimes.filter((value) => value >= previous45Start && value < last15Start).length;
  const previous45Equivalent15 = previous45 / 3;
  const shortWindowChangePct = previous45Equivalent15 === 0
    ? (last15 === 0 ? 0 : null)
    : Math.round(((last15 - previous45Equivalent15) / previous45Equivalent15) * 1000) / 10;

  const ageHours = selectedAt === null || timestampInFuture
    ? null
    : (now - selectedAt) / 3600000;
  const changePct = previousHour === 0
    ? (lastHour === 0 ? 0 : null)
    : ((lastHour - previousHour) / previousHour) * 100;
  const economicImpactBps = typeof record.marketImpactBps === 'number' && Number.isFinite(record.marketImpactBps)
    ? record.marketImpactBps
    : null;

  return {
    selectedAtUtc: selectedAt === null ? null : new Date(selectedAt).toISOString(),
    ageHours,
    timestampInFuture,
    timestampBasis,
    recordsLastHour: lastHour,
    recordsPreviousHour: previousHour,
    recordsPerHour: lastHour,
    velocityChangePct: changePct,
    recordsLast15Minutes: last15,
    recordsPrevious45Minutes: previous45,
    shortWindowVelocityChangePct: shortWindowChangePct,
    economicImpactBps,
    basis: 'timestamped_workspace_records_same_timestamp_basis',
  };
}
