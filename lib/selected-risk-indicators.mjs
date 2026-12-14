/**
 * Selected-map risk indicators.
 *
 * These are bounded analytical proxies over the values already attached to a
 * workspace record. They are not calibrated probabilities or live telemetry.
 * Geographic density is a count of other records within a fixed radius; it is
 * not a claim about physical incident density.
 */
export const DEFAULT_LOCAL_DENSITY_RADIUS_KM = 250;

function finiteNumber(value) {
  return typeof value === 'number' && Number.isFinite(value) ? value : null;
}

function clampIndex(value) {
  const number = finiteNumber(value);
  return number === null ? null : Math.round(Math.min(100, Math.max(0, number)));
}

function coordinatesOf(record) {
  const lat = finiteNumber(record?.coordinates?.lat ?? record?.projectedCoords?.lat ?? record?.lat);
  const lng = finiteNumber(record?.coordinates?.lng ?? record?.projectedCoords?.lng ?? record?.lng);
  if (lat === null || lng === null || lat < -90 || lat > 90 || lng < -180 || lng > 180) {
    return null;
  }
  return { lat, lng };
}

function toRadians(degrees) {
  return (degrees * Math.PI) / 180;
}

export function haversineDistanceKm(a, b) {
  const first = coordinatesOf(a);
  const second = coordinatesOf(b);
  if (!first || !second) return null;

  const latDelta = toRadians(second.lat - first.lat);
  const lngDelta = toRadians(second.lng - first.lng);
  const firstLat = toRadians(first.lat);
  const secondLat = toRadians(second.lat);
  const raw =
    Math.sin(latDelta / 2) ** 2 +
    Math.cos(firstLat) * Math.cos(secondLat) * Math.sin(lngDelta / 2) ** 2;
  const bounded = Math.min(1, Math.max(0, raw));
  return 6371 * 2 * Math.atan2(Math.sqrt(bounded), Math.sqrt(1 - bounded));
}

function countNearbyRecords(center, selectedKind, selectedId, events, signals, radiusKm) {
  const origin = coordinatesOf(center);
  if (!origin || !Number.isFinite(radiusKm) || radiusKm <= 0) return null;

  const records = [
    ...events.map((record) => ({ kind: 'event', record })),
    ...signals.map((record) => ({ kind: 'global_signal', record })),
  ];

  let count = 0;
  for (const item of records) {
    if (item.kind === selectedKind && item.record?.id === selectedId) continue;
    const distance = haversineDistanceKm(origin, item.record);
    if (distance !== null && distance <= radiusKm) count += 1;
  }
  return count;
}

function severityIndex(label) {
  if (typeof label !== 'string') return null;
  const normalized = label.trim().toLowerCase();
  if (!normalized) return null;
  if (/critical|extreme|catastrophic|severe|very high/.test(normalized)) return 95;
  if (/\bhigh\b/.test(normalized)) return 75;
  if (/elevated|heightened/.test(normalized)) return 65;
  if (/moderate|medium/.test(normalized)) return 50;
  if (/\blow\b/.test(normalized)) return 25;
  if (/minor|\bsmall\b/.test(normalized)) return 15;
  return null;
}

function escalationComposite(fragility, misinformation, influence) {
  const dimensions = [
    { value: fragility, weight: 0.45 },
    { value: misinformation, weight: 0.35 },
    { value: influence, weight: 0.20 },
  ].filter((item) => item.value !== null);
  const coverage = Math.round(dimensions.reduce((sum, item) => sum + item.weight, 0) * 100);
  if (dimensions.length < 2) return { value: null, coveragePct: coverage };
  const weightTotal = dimensions.reduce((sum, item) => sum + item.weight, 0);
  const weighted = dimensions.reduce((sum, item) => sum + item.value * item.weight, 0);
  return { value: clampIndex(weighted / weightTotal), coveragePct: coverage };
}

function relatedRecordsFor(center, selectedKind, selectedId, events, signals, radiusKm) {
  const candidates = [
    ...events.map((record) => ({ kind: 'event', record })),
    ...signals.map((record) => ({ kind: 'global_signal', record })),
  ];
  const results = [];
  for (const candidate of candidates) {
    const record = candidate.record;
    if (!record || (candidate.kind === selectedKind && record.id === selectedId)) continue;
    let relationship = null;
    if (selectedKind === 'event' && candidate.kind === 'event') {
      if (center?.parentEventId && record.id === center.parentEventId) relationship = 'linked_event';
      else if (record.parentEventId && record.parentEventId === selectedId) relationship = 'linked_event';
    }
    const distanceKm = haversineDistanceKm(center, record);
    if (!relationship && (distanceKm === null || distanceKm > radiusKm)) continue;
    results.push({
      kind: candidate.kind,
      id: String(record.id),
      title: typeof record.title === 'string' ? record.title : candidate.kind === 'event' ? 'Workspace event' : 'Source signal',
      source: typeof record.sourceName === 'string' ? record.sourceName
        : typeof record.source === 'string' ? record.source : null,
      distanceKm: distanceKm === null ? null : Math.round(distanceKm * 10) / 10,
      relationship: relationship ?? 'nearby_context',
    });
  }
  return results.sort((a, b) => {
    if (a.relationship !== b.relationship) return a.relationship === 'linked_event' ? -1 : 1;
    if (a.distanceKm === null) return 1;
    if (b.distanceKm === null) return -1;
    return a.distanceKm - b.distanceKm;
  }).slice(0, 8);
}

/**
 * @param {object} input
 * @param {{kind:string,id:string}|null} input.selectedItem
 * @param {Array<object>} [input.events]
 * @param {Array<object>} [input.signals]
 * @param {Array<object>} [input.forecasts]
 * @param {number} [input.radiusKm]
 * @returns {null|{id:string,kind:string,status:string,title:string,source:string|null,epistemicTier:string|null,reliabilityGrade:string|null,publishedAtUtc:string|null,severityLabel:string|null,radiusKm:number,escalationCoveragePct?:number,relatedRecords?:Array<{kind:string,id:string,title:string,source:string|null,distanceKm:number|null,relationship:string}>,indicators:{escalation:number|null,fragility:number|null,misinformation:number|null,influence:number|null,density:number|null}}}
 */
export function computeSelectedRiskIndicators({
  selectedItem,
  events = [],
  signals = [],
  forecasts = [],
  radiusKm = DEFAULT_LOCAL_DENSITY_RADIUS_KM,
} = {}) {
  if (!selectedItem || typeof selectedItem.id !== 'string') return null;

  const emptyIndicators = () => ({
    escalation: null,
    fragility: null,
    misinformation: null,
    influence: null,
    density: null,
  });

  if (selectedItem.kind === 'event') {
    const event = events.find((item) => item?.id === selectedItem.id);
    if (!event) return null;

    const fragility = clampIndex(Math.abs(finiteNumber(event.scenarioDelta?.fragility) ?? NaN));
    const misinformation = clampIndex(Math.abs(finiteNumber(event.disinfoVelocity) ?? NaN));
    const impactInput = finiteNumber(event.marketImpactBps);
    const influence = impactInput === null ? null : clampIndex(Math.abs(impactInput) / 100);
    const escalationResult = escalationComposite(fragility, misinformation, influence);

    return {
      id: event.id,
      kind: 'event',
      status: 'workspace_event',
      title: typeof event.title === 'string' ? event.title : 'Workspace event',
      source: typeof event.sourceName === 'string' && event.sourceName.trim() ? event.sourceName : null,
      epistemicTier: typeof event.epistemicTier === 'string' ? event.epistemicTier : null,
      reliabilityGrade: typeof event.reliabilityGrade === 'string' ? event.reliabilityGrade : null,
      publishedAtUtc: typeof event.timestamp === 'string' ? event.timestamp : null,
      severityLabel: null,
      radiusKm,
      escalationCoveragePct: escalationResult.coveragePct,
      relatedRecords: relatedRecordsFor(event, 'event', event.id, events, signals, radiusKm),
      indicators: {
        escalation: escalationResult.value,
        fragility,
        misinformation,
        influence,
        density: countNearbyRecords(event, 'event', event.id, events, signals, radiusKm),
      },
    };
  }

  if (selectedItem.kind === 'global_signal') {
    const signal = signals.find((item) => item?.id === selectedItem.id);
    if (!signal) return null;
    const severity = severityIndex(signal.severityLabel);

    return {
      id: signal.id,
      kind: 'global_signal',
      status: 'source_signal',
      title: typeof signal.title === 'string' ? signal.title : 'Source signal',
      source: typeof signal.source === 'string' ? signal.source : null,
      epistemicTier: typeof signal.epistemicTier === 'string' ? signal.epistemicTier : null,
      reliabilityGrade: null,
      publishedAtUtc: typeof signal.publishedAtIso === 'string' ? signal.publishedAtIso : null,
      severityLabel: typeof signal.severityLabel === 'string' ? signal.severityLabel : null,
      radiusKm,
      escalationCoveragePct: severity === null ? 0 : 100,
      relatedRecords: relatedRecordsFor(signal, 'global_signal', signal.id, events, signals, radiusKm),
      indicators: {
        escalation: severity,
        fragility: null,
        misinformation: null,
        influence: null,
        density: countNearbyRecords(signal, 'global_signal', signal.id, events, signals, radiusKm),
      },
    };
  }

  if (selectedItem.kind === 'forecast') {
    const forecast = forecasts.find((item) => item?.id === selectedItem.id);
    if (!forecast) return null;
    return {
      id: forecast.id,
      kind: 'forecast',
      status: 'scenario_projection',
      title: typeof forecast.title === 'string' ? forecast.title : 'Scenario projection',
      source: 'Scenario model — not an observed event',
      epistemicTier: 'speculative',
      reliabilityGrade: null,
      publishedAtUtc: null,
      severityLabel: null,
      radiusKm,
      relatedRecords: relatedRecordsFor(forecast, 'forecast', forecast.id, events, signals, radiusKm),
      indicators: {
        ...emptyIndicators(),
        density: countNearbyRecords(forecast, 'forecast', forecast.id, events, signals, radiusKm),
      },
    };
  }

  if (selectedItem.kind === 'encrypted_node') {
    return {
      id: selectedItem.id,
      kind: 'encrypted_node',
      status: 'symbolic_marker',
      title: 'Interpretive map marker',
      source: null,
      epistemicTier: 'symbolic',
      reliabilityGrade: null,
      publishedAtUtc: null,
      severityLabel: null,
      radiusKm,
      relatedRecords: [],
      indicators: emptyIndicators(),
    };
  }

  return null;
}
