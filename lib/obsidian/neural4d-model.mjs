export const NEURAL4D_PHASES = ['DETECT', 'AUDIT', 'INVESTIGATE', 'SOLVE'];

export function clamp01(value) {
  return Number.isFinite(value) ? Math.max(0, Math.min(1, value)) : 0;
}

/**
 * @param {import('./canvas-mapper').ObservatoryTelemetry} telemetry
 * @param {{status: string, pulseHz: number | null, ledgerSequence: number | null, lastLedgerClosedAt: string | null, indexerSyncedAt: string | null, sampledAtUtc: string | null, activityCount15m: number | null, pulseMode: string, ledgerIntervalMs?: number} | null} [piHeartbeat]
 */
export function deriveNeural4DModel(telemetry, piHeartbeat = null) {
  const sourceKeys = ['usgs', 'nasaEonet', 'nasaFirms', 'gdacs', 'gdelt', 'cisaKev', 'who', 'cneos'];
  const availableSources = sourceKeys.filter((key) => {
    const status = telemetry.sourceStatus?.[key];
    return (status === 'live' || status === 'cached') && Number(telemetry.sources?.[key]) > 0;
  });
  const sourceCount = availableSources.reduce((sum, key) => sum + Math.max(0, telemetry.sources[key] || 0), 0);
  const evidenceCount = Math.max(0, telemetry.metrics.evidenceDocumented)
    + Math.max(0, telemetry.metrics.evidenceDisputed)
    + Math.max(0, telemetry.metrics.evidenceSymbolic);
  const risk = clamp01(telemetry.metrics.rNext);
  const hermesConnected = telemetry.piNetwork.hermesPaired === true;
  const hermesLastSeenAt = typeof telemetry.piNetwork.hermesLastSeenAt === 'string' ? telemetry.piNetwork.hermesLastSeenAt : null;
  const baseThreads = Math.min(72, Math.max(8, availableSources.length * 4 + Math.ceil(Math.log2(sourceCount + 1)) * 2 + Math.ceil(evidenceCount / 4)));
  const densityMultiplier = hermesConnected ? 2.5 : 1;
  const measuredPulse = piHeartbeat?.status === 'live' && Number.isFinite(piHeartbeat?.pulseHz) && piHeartbeat.pulseHz > 0;
  const pulseHz = measuredPulse
    ? Math.max(0.02, Math.min(2, piHeartbeat.pulseHz))
    : Math.max(0.05, Math.min(1, telemetry.metrics.phiPi / Math.PI));
  return {
    availableSources,
    sourceCount,
    evidenceCount,
    risk,
    hermesConnected,
    hermesLastSeenAt,
    threadCount: Math.min(72, Math.round(baseThreads * densityMultiplier)),
    densityMultiplier,
    pulseHz: Math.max(0.02, Math.min(2, pulseHz * (hermesConnected && !measuredPulse ? 1.25 : 1))),
    pulseMode: measuredPulse ? 'pi-mainnet-measured' : 'phi-pi-proxy',
    piHeartbeatStatus: piHeartbeat?.status || 'unavailable',
    piLedgerSequence: Number.isSafeInteger(piHeartbeat?.ledgerSequence) ? piHeartbeat.ledgerSequence : null,
    piLedgerClosedAt: piHeartbeat?.lastLedgerClosedAt || null,
    piIndexerSyncedAt: piHeartbeat?.indexerSyncedAt || null,
    piActivityCount15m: Number.isSafeInteger(piHeartbeat?.activityCount15m) ? piHeartbeat.activityCount15m : null,
    piLedgerIntervalMs: Number.isFinite(piHeartbeat?.ledgerIntervalMs) ? piHeartbeat.ledgerIntervalMs : null,
    dataTimestamp: telemetry.fetchedAtUtc || null,
    dataStatus: availableSources.length ? 'source-backed' : 'no-verified-source-data',
    solutionTrigger: risk > 0.45 || hermesConnected,
    confidenceLabel: 'heuristic-not-calibrated',
  };
}

/**
 * @param {import('./canvas-mapper').ObservatoryTelemetry} telemetry
 * @param {{status: string, pulseHz: number | null, ledgerSequence: number | null, lastLedgerClosedAt: string | null, indexerSyncedAt: string | null, sampledAtUtc: string | null, activityCount15m: number | null, pulseMode: string, ledgerIntervalMs?: number} | null} [piHeartbeat]
 */
export function createNeural4DDraft(telemetry, piHeartbeat = null) {
  const model = deriveNeural4DModel(telemetry, piHeartbeat);
  return {
    createdAt: new Date().toISOString(),
    sourceStatus: model.dataStatus,
    sourceTimestamp: model.dataTimestamp,
    riskIndex: Number((model.risk * 100).toFixed(1)),
    phiPi: telemetry.metrics.phiPi,
    documented: telemetry.metrics.evidenceDocumented,
    disputed: telemetry.metrics.evidenceDisputed,
    symbolic: telemetry.metrics.evidenceSymbolic,
    hermesPaired: model.hermesConnected,
    hermesLastSeenAt: model.hermesLastSeenAt,
    piMainnet: {
      status: model.piHeartbeatStatus,
      ledgerSequence: model.piLedgerSequence,
      lastLedgerClosedAt: model.piLedgerClosedAt,
      indexerSyncedAt: model.piIndexerSyncedAt,
      activityCount15m: model.piActivityCount15m,
      pulseMode: model.pulseMode,
      pulseHz: Number(model.pulseHz.toFixed(4)),
    },
    recommendedAgent: telemetry.metrics.disinfoPeak > 65
      ? 'Evidence & Narrative Verification Agent (draft)'
      : 'Temporal Risk & Source Coverage Sentinel (draft)',
    sorobanSpec: telemetry.scenarios.chronicFragility >= telemetry.scenarios.digitalFragmentation
      ? 'Monitoring / Alert Oracle concept (hash-only draft; no signing or deployment)'
      : 'Circuit-breaker monitoring concept (hash-only draft; no signing or deployment)',
    status: 'draft_only',
    caveat: 'Derived from available workspace telemetry; not calibrated probability, verified causal proof, or authorization to execute.',
  };
}

/**
 * @param {import('./canvas-mapper').ObservatoryTelemetry} telemetry
 * @param {{status: string, pulseHz: number | null, ledgerSequence: number | null, lastLedgerClosedAt: string | null, indexerSyncedAt: string | null, sampledAtUtc: string | null, activityCount15m: number | null, pulseMode: string, ledgerIntervalMs?: number} | null} [piHeartbeat]
 */
export function createNeural4DCanvasExport(telemetry, piHeartbeat = null) {
  const model = deriveNeural4DModel(telemetry, piHeartbeat);
  const stages = [
    { id: '4d-detect', label: '01 · DETECTION', detail: 'Source-backed inputs and map signals' },
    { id: '4d-audit', label: '02 · AUDIT', detail: 'Documented / disputed / symbolic evidence' },
    { id: '4d-investigate', label: '03 · INVESTIGATION', detail: 'ACH hypotheses, risk and temporal changes' },
    { id: '4d-solve', label: '04 · SOLUTION SYNTHESIS', detail: 'Draft-only agent and Soroban concept' },
  ];
  const nodes = stages.map((stage, index) => ({
    id: stage.id,
    type: 'text',
    x: index * 360,
    y: 0,
    width: 300,
    height: 180,
    color: ['5', '4', '6', '1'][index],
    text: '# ' + stage.label + '\n\n' + stage.detail + '\n\nRisk heuristic: ' + (model.risk * 100).toFixed(1) + '%\nSource status: ' + model.dataStatus,
  }));
  nodes.push({
    id: '4d-snapshot',
    type: 'text',
    x: 360,
    y: 240,
    width: 480,
    height: 240,
    text: '# Foresight 4D telemetry snapshot\\n\\nTimestamp: ' + (model.dataTimestamp || 'unavailable') + '\\nSource records: ' + model.sourceCount + '\\nEvidence categories: ' + model.evidenceCount + '\\nPi Mainnet status: ' + model.piHeartbeatStatus + '\\nPi ledger sequence: ' + (model.piLedgerSequence ?? 'unavailable') + '\\nPi index sync: ' + (model.piIndexerSyncedAt || 'unavailable') + '\\nPulse basis: ' + model.pulseMode + ' (' + model.pulseHz.toFixed(2) + ' Hz)\\nHermes paired: ' + model.hermesConnected + '\\nHermes last heartbeat: ' + (model.hermesLastSeenAt || 'unavailable') + '\\n\\nVisual threads are render cues, not causal proof or individual ledger transactions.\\nAgent / Soroban outputs remain draft-only; no signing, deployment or payment.',
  });
  const edges = stages.slice(0, -1).map((stage, index) => ({
    id: '4d-edge-' + index,
    fromNode: stage.id,
    fromSide: 'right',
    toNode: stages[index + 1].id,
    toSide: 'left',
    label: ['evidence review', 'ACH investigation', 'draft proposal'][index],
  }));
  return { nodes, edges };
}
