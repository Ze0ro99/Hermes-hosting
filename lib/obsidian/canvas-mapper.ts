export type ObservatorySourceKey =
  | 'usgs'
  | 'nasaEonet'
  | 'nasaFirms'
  | 'gdacs'
  | 'gdelt'
  | 'cisaKev'
  | 'who'
  | 'cneos';

export type ObservatorySourceStatus =
  | 'live'
  | 'cached'
  | 'registered'
  | 'unavailable'
  | 'unknown';

export interface ObservatoryTelemetry {
  sources: Record<ObservatorySourceKey, number>;
  sourceStatus: Record<ObservatorySourceKey, ObservatorySourceStatus>;
  piNetwork: {
    sdkConnected: boolean;
    premiumActive: boolean;
    hermesPaired: boolean | null;
    localModel: string;
    soloHostVersion?: string;
    hermesLastSeenAt?: string | null;
  };
  metrics: {
    analysisRecords: number;
    evidenceDocumented: number;
    evidenceDisputed: number;
    evidenceSymbolic: number;
    phiPi: number;
    entropyHpi: number;
    rNext: number;
    disinfoPeak: number;
    impactBps: number;
    resilienceScore: number;
    activeAgents: number;
    draftContracts: number;
    pfoBalanceReadOnly: number;
  };
  metricAvailability: {
    activeAgents: 'available' | 'unknown';
    draftContracts: 'available' | 'unknown';
    pfoBalanceReadOnly: 'available' | 'unknown';
  };
  scenarios: {
    chronicFragility: number | null;
    digitalFragmentation: number | null;
    structuralAdaptation: number | null;
    cyberEscalation: number | null;
  };
  mapFocus?: {
    lat?: number;
    lng?: number;
    eventId?: string;
    region?: string;
  };
  fetchedAtUtc?: string;
  coverageNote?: string;
}

export type ObservatoryTelemetryInput = Omit<ObservatoryTelemetry, 'metrics'> & {
  metrics: Omit<ObservatoryTelemetry['metrics'], 'phiPi' | 'entropyHpi' | 'rNext'>;
  recentSignalCount: number;
};

export const OBSERVATORY_NEWS_SOURCE_DOMAINS = [
  'gdeltproject.org', 'bbc.co.uk', 'bbc.com', 'aljazeera.com',
  'dw.com', 'theguardian.com', 'npr.org', 'france24.com',
] as const;

export const OBSERVATORY_NEWS_SOURCE_REGISTRY_ALIASES = [
  'gdelt', 'bbc', 'multi-publisher rss fallback', 'al jazeera',
  'deutsche welle', 'dw news', 'the guardian', 'npr', 'france 24',
] as const;

export const OBSERVATORY_SOURCE_LABELS: Record<ObservatorySourceKey, string> = {
  usgs: 'USGS Earthquakes',
  nasaEonet: 'NASA EONET',
  nasaFirms: 'NASA FIRMS',
  gdacs: 'GDACS',
  gdelt: 'GDELT / multi-publisher RSS',
  cisaKev: 'CISA KEV',
  who: 'WHO Events',
  cneos: 'NASA CNEOS',
};

const SOURCE_ORDER: ObservatorySourceKey[] = [
  'usgs',
  'nasaEonet',
  'nasaFirms',
  'gdacs',
  'gdelt',
  'cisaKev',
  'who',
  'cneos',
];

function clamp(value: number, min = 0, max = 1): number {
  return Math.min(max, Math.max(min, Number.isFinite(value) ? value : min));
}

/**
 * All three indicators are derived in the Pioneer browser from the currently
 * displayed, source-attributed records. They are exploratory indices, not
 * calibrated probabilities, medical assessments, market indicators, or Pi
 * Network measurements.
 *
 * Hπ: normalized Shannon entropy of the eight-source count distribution.
 *     H = -Σ(pᵢ ln pᵢ) / ln(8), bounded to [0, 1].
 * Rnext: 0.40 × normalized disinformation input peak
 *      + 0.35 × disputed-evidence ratio
 *      + 0.25 × recent-signal density (last 24 hours / returned signals).
 * Φπ: π × (1 - (0.5 × source coherence + 0.5 × recent-signal density)),
 *     where source coherence = 1 - Hπ. The result is bounded to [0, π].
 */
export function deriveObservatoryTelemetry(
  input: ObservatoryTelemetryInput,
): ObservatoryTelemetry {
  const counts = SOURCE_ORDER.map((key) => Math.max(0, input.sources[key] || 0));
  const totalSignals = counts.reduce((sum, count) => sum + count, 0);
  const activeSources = counts.filter((count) => count > 0).length;
  const entropyRaw = counts.reduce((sum, count) => {
    if (count <= 0 || totalSignals <= 0) return sum;
    const probability = count / totalSignals;
    return sum - probability * Math.log(probability);
  }, 0);
  const entropyHpi = activeSources <= 1
    ? 0
    : clamp(entropyRaw / Math.log(SOURCE_ORDER.length));

  const totalEvidence = input.metrics.evidenceDocumented
    + input.metrics.evidenceDisputed
    + input.metrics.evidenceSymbolic;
  const disputedRatio = totalEvidence > 0
    ? clamp(input.metrics.evidenceDisputed / totalEvidence)
    : 0;
  const recentDensity = totalSignals > 0
    ? clamp(input.recentSignalCount / totalSignals)
    : 0;
  const disinfoNormalized = clamp(input.metrics.disinfoPeak / 100);
  const rNext = clamp(
    (0.4 * disinfoNormalized)
    + (0.35 * disputedRatio)
    + (0.25 * recentDensity),
  );
  const sourceCoherence = 1 - entropyHpi;
  const phiPi = Math.min(
    Math.PI,
    Math.max(0, Math.PI * (1 - (0.5 * sourceCoherence + 0.5 * recentDensity))),
  );

  return {
    ...input,
    metrics: {
      ...input.metrics,
      phiPi,
      entropyHpi,
      rNext,
    },
  };
}

export interface JsonCanvasTextNode {
  id: string;
  type: 'text';
  text: string;
  x: number;
  y: number;
  width: number;
  height: number;
  color: string;
}

export interface JsonCanvasEdge {
  id: string;
  fromNode: string;
  fromSide: 'top' | 'right' | 'bottom' | 'left';
  toNode: string;
  toSide: 'top' | 'right' | 'bottom' | 'left';
}

export interface JsonCanvasDocument {
  nodes: JsonCanvasTextNode[];
  edges: JsonCanvasEdge[];
}

function safeNumber(value: number, digits = 2): string {
  return Number.isFinite(value) ? value.toFixed(digits) : '0';
}

function scenarioValue(value: number | null): string {
  return typeof value === 'number' && Number.isFinite(value) ? safeNumber(value, 1) : 'Not available';
}

function node(
  id: string,
  text: string,
  x: number,
  y: number,
  width: number,
  height: number,
  color: string,
): JsonCanvasTextNode {
  return { id, type: 'text', text, x, y, width, height, color };
}

/**
 * Produces a JSON Canvas 1.0-compatible graph. Only the exported document is
 * JSON; comments and implementation metadata are deliberately not serialized.
 */
export function exportToObsidianJsonCanvas(
  telemetry: ObservatoryTelemetry,
): JsonCanvasDocument {
  const nodes: JsonCanvasTextNode[] = [];
  const edges: JsonCanvasEdge[] = [];
  const overviewId = 'foresight-overview';

  nodes.push(node(
    overviewId,
    [
      '# Foresight Paths — Command Center',
      '',
      'Generated locally from the currently available workspace observations.',
      '',
      '## Derived indicators',
      '- Φπ: ' + safeNumber(telemetry.metrics.phiPi) + ' rad (0–π)',
      '- Hπ: ' + safeNumber(telemetry.metrics.entropyHpi) + ' (normalized Shannon entropy)',
      '- Rnext: ' + safeNumber(telemetry.metrics.rNext * 100, 1) + '% (heuristic index)',
      '- Analysis records: ' + telemetry.metrics.analysisRecords,
      '- Documented / disputed / symbolic: ' + telemetry.metrics.evidenceDocumented
        + ' / ' + telemetry.metrics.evidenceDisputed + ' / ' + telemetry.metrics.evidenceSymbolic,
      '',
      'These indicators are exploratory and are not calibrated real-world probabilities.',
    ].join('\n'),
    500, 260, 460, 260, '#A855F7',
  ));

  const sourcePositions: Record<ObservatorySourceKey, { x: number; y: number; side: 'left' | 'right' }> = {
    usgs: { x: 20, y: 20, side: 'right' },
    nasaEonet: { x: 20, y: 220, side: 'right' },
    nasaFirms: { x: 20, y: 420, side: 'right' },
    gdacs: { x: 20, y: 620, side: 'right' },
    gdelt: { x: 1120, y: 20, side: 'left' },
    cisaKev: { x: 1120, y: 220, side: 'left' },
    who: { x: 1120, y: 420, side: 'left' },
    cneos: { x: 1120, y: 620, side: 'left' },
  };

  for (const key of SOURCE_ORDER) {
    const position = sourcePositions[key];
    const sourceId = 'source-' + key;
    const status = telemetry.sourceStatus[key];
    const statusLabel = status === 'live'
      ? 'Live observations returned'
      : status === 'cached'
        ? 'Cached observations (not live)'
      : status === 'registered'
        ? 'Source registered; no records in this response'
        : status === 'unavailable'
          ? 'Source unavailable'
          : 'No verified source status';
    const countLabel = telemetry.sources[key] > 0
      ? String(telemetry.sources[key]) + ' records'
      : 'No verified records';
    nodes.push(node(
      sourceId,
      '# ' + OBSERVATORY_SOURCE_LABELS[key]
        + '\n\n- ' + countLabel
        + '\n- ' + statusLabel,
      position.x, position.y, 260, 140,
      status === 'live' ? '#F59E0B' : '#64748B',
    ));
    edges.push({
      id: 'edge-overview-' + key,
      fromNode: overviewId,
      fromSide: position.side === 'right' ? 'left' : 'right',
      toNode: sourceId,
      toSide: position.side,
    });
  }

  const platformNodes = [
    {
      id: 'pi-network',
      x: 430,
      label: '# Pi Network\n\nSDK connected: ' + (telemetry.piNetwork.sdkConnected ? 'Yes' : 'No')
        + '\nPremium: ' + (telemetry.piNetwork.premiumActive ? 'Active' : 'Not verified'),
    },
    {
      id: 'hermes-local',
      x: 780,
      label: '# Hermes local\n\nPaired: ' + (telemetry.piNetwork.hermesPaired === null ? 'Not verified in this snapshot' : telemetry.piNetwork.hermesPaired ? 'Yes' : 'No')
        + '\nCompute: ' + telemetry.piNetwork.localModel
        + '\nActive agents: ' + (telemetry.metricAvailability.activeAgents === 'available'
          ? String(telemetry.metrics.activeAgents) : 'Not available')
        + '\nDraft contracts: ' + (telemetry.metricAvailability.draftContracts === 'available'
          ? String(telemetry.metrics.draftContracts) : 'Not available')
        + '\nPFO balance (read-only): ' + (telemetry.metricAvailability.pfoBalanceReadOnly === 'available'
          ? safeNumber(telemetry.metrics.pfoBalanceReadOnly, 7) + ' PFO'
          : 'Not available'),
    },
  ];

  for (const item of platformNodes) {
    nodes.push(node(item.id, item.label, item.x, 900, 300, 150, '#A855F7'));
    edges.push({
      id: 'edge-overview-' + item.id,
      fromNode: overviewId,
      fromSide: 'bottom',
      toNode: item.id,
      toSide: 'top',
    });
  }

  const scenarioId = 'scenario-outlook';
  nodes.push(node(
    scenarioId,
    '# Scenario outlook\n\n'
      + '- Chronic fragility: ' + scenarioValue(telemetry.scenarios.chronicFragility)
      + '\n- Digital fragmentation: ' + scenarioValue(telemetry.scenarios.digitalFragmentation)
      + '\n- Structural adaptation: ' + scenarioValue(telemetry.scenarios.structuralAdaptation)
      + '\n- Cyber escalation: ' + scenarioValue(telemetry.scenarios.cyberEscalation),
    500, 1180, 460, 220, '#F59E0B',
  ));
  edges.push({
    id: 'edge-overview-scenarios',
    fromNode: overviewId,
    fromSide: 'bottom',
    toNode: scenarioId,
    toSide: 'top',
  });

  if (telemetry.mapFocus) {
    nodes.push(node(
      'map-focus',
      '# Selected map event\n\n'
        + (telemetry.mapFocus.eventId ? '- Event: ' + telemetry.mapFocus.eventId + '\n' : '')
        + (telemetry.mapFocus.region ? '- Region: ' + telemetry.mapFocus.region + '\n' : '')
        + (typeof telemetry.mapFocus.lat === 'number' ? '- Latitude: ' + safeNumber(telemetry.mapFocus.lat, 5) + '\n' : '')
        + (typeof telemetry.mapFocus.lng === 'number' ? '- Longitude: ' + safeNumber(telemetry.mapFocus.lng, 5) : ''),
      500, 1500, 460, 180, '#F59E0B',
    ));
    edges.push({
      id: 'edge-overview-map-focus',
      fromNode: overviewId,
      fromSide: 'bottom',
      toNode: 'map-focus',
      toSide: 'top',
    });
  }

  return { nodes, edges };
}
