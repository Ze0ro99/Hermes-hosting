import test from 'node:test';
import assert from 'node:assert/strict';
import { deriveNeural4DModel, createNeural4DDraft, createNeural4DCanvasExport } from '../lib/obsidian/neural4d-model.mjs';
import { createSingleFlightTask, normalizePiMainnetHeartbeat, derivePiLedgerPulse } from '../lib/obsidian/pi-mainnet-heartbeat.mjs';

test('Pi heartbeat refresh coalesces overlapping polls and releases after settlement', async () => {
  let calls = 0;
  let releaseFirst;
  const refresh = createSingleFlightTask(() => {
    calls += 1;
    if (calls === 1) return new Promise((resolve) => { releaseFirst = resolve; });
    return Promise.resolve('second');
  });

  const first = refresh();
  const overlapping = refresh();
  assert.equal(overlapping, first);
  await Promise.resolve();
  assert.equal(calls, 1);

  releaseFirst('first');
  assert.equal(await first, 'first');
  assert.equal(await refresh(), 'second');
  assert.equal(calls, 2);
});

const telemetry = {
  sources: { usgs: 20, nasaEonet: 5, nasaFirms: 0, gdacs: 0, gdelt: 2, cisaKev: 0, who: 0, cneos: 0 },
  sourceStatus: { usgs: 'live', nasaEonet: 'cached', nasaFirms: 'unknown', gdacs: 'unavailable', gdelt: 'live', cisaKev: 'unknown', who: 'unknown', cneos: 'unknown' },
  piNetwork: { sdkConnected: true, premiumActive: false, hermesPaired: false, localModel: 'not reported' },
  metrics: { analysisRecords: 4, evidenceDocumented: 3, evidenceDisputed: 1, evidenceSymbolic: 2, phiPi: 1.4, entropyHpi: 0.5, rNext: 0.46, disinfoPeak: 30, impactBps: 0, resilienceScore: 60, activeAgents: 0, draftContracts: 0, pfoBalanceReadOnly: 0 },
  metricAvailability: { activeAgents: 'unknown', draftContracts: 'unknown', pfoBalanceReadOnly: 'unknown' },
  scenarios: { chronicFragility: 60, digitalFragmentation: 40, structuralAdaptation: 30, cyberEscalation: null },
  fetchedAtUtc: '2026-12-08T12:00:00Z',
};

test('4D model derives source-backed counts and clamps density to constrained-device budget', () => {
  const result = deriveNeural4DModel(telemetry);
  assert.equal(result.sourceCount, 27);
  assert.equal(result.dataStatus, 'source-backed');
  assert.ok(result.threadCount <= 72);
  assert.equal(result.solutionTrigger, true);
  assert.equal(result.hermesConnected, false);
});

test('unavailable and unknown feeds do not contribute synthetic live counts', () => {
  const result = deriveNeural4DModel({ ...telemetry, sourceStatus: Object.fromEntries(Object.keys(telemetry.sourceStatus).map((key) => [key, 'unavailable'])) });
  assert.equal(result.sourceCount, 0);
  assert.equal(result.dataStatus, 'no-verified-source-data');
});

test('Hermes flag only changes rendering density and draft metadata, never authorizes execution', () => {
  const hermesTelemetry = { ...telemetry, piNetwork: { ...telemetry.piNetwork, hermesPaired: true, hermesLastSeenAt: '2026-12-08T23:59:00.000Z' } };
  const result = deriveNeural4DModel(hermesTelemetry);
  const draft = createNeural4DDraft(hermesTelemetry);
  assert.equal(result.hermesConnected, true);
  assert.ok(result.threadCount >= deriveNeural4DModel(telemetry).threadCount);
  assert.equal(result.densityMultiplier, 2.5);
  assert.ok(result.threadCount <= 72);
  assert.equal(draft.hermesLastSeenAt, '2026-12-08T23:59:00.000Z');
  assert.equal(draft.status, 'draft_only');
  assert.match(draft.sorobanSpec, /no signing or deployment/);
});

test('draft exposes timestamp and evidence categories without treating risk as calibrated confidence', () => {
  const draft = createNeural4DDraft(telemetry);
  assert.equal(draft.sourceTimestamp, telemetry.fetchedAtUtc);
  assert.equal(draft.documented, 3);
  assert.equal(draft.disputed, 1);
  assert.equal(draft.symbolic, 2);
  assert.equal(draft.confidence, undefined);
  assert.equal(draft.status, 'draft_only');
});

test('4D Canvas export contains four linked stage nodes and a safety snapshot', () => {
  const canvas = createNeural4DCanvasExport(telemetry);
  assert.equal(canvas.nodes.filter((node) => node.id.startsWith('4d-') && node.id !== '4d-snapshot').length, 4);
  assert.equal(canvas.edges.length, 3);
  assert.ok(canvas.edges.every((edge) => canvas.nodes.some((node) => node.id === edge.fromNode) && canvas.nodes.some((node) => node.id === edge.toNode)));
  const snapshot = canvas.nodes.find((node) => node.id === '4d-snapshot');
  assert.match(snapshot.text, /render cues, not causal proof/);
  assert.match(snapshot.text, /draft-only/);
  assert.match(snapshot.text, /Source records: 27/);
});

const mainnetSample = (sequence, fetchedAtUtc, syncedAtUtc) => ({
  status: 'connected',
  fetchedAtUtc,
  data: {
    overview: [{
      latest_ledger_sequence: sequence,
      latest_ledger_closed_at: '2026-12-08T19:38:59.000Z',
      indexer_last_synced_at: syncedAtUtc,
      healthy_resources: 2,
      total_resources: 2,
    }],
    windows: [{ window_key: '15m', operation_count: 2483 }],
    indexer: [{ sync_status: 'healthy' }, { sync_status: 'healthy' }],
  },
});

test('Pi Mainnet heartbeat requires a fresh ledger, healthy resources and healthy indexer rows', () => {
  const now = Date.parse('2026-12-08T19:40:00.000Z');
  const live = normalizePiMainnetHeartbeat(
    mainnetSample(30165085, '2026-12-08T19:40:00.000Z', '2026-12-08T19:39:50.000Z'),
    now,
  );
  assert.equal(live.status, 'live');
  assert.equal(live.ledgerSequence, 30165085);
  assert.equal(live.activityCount15m, 2483);
  assert.equal(live.pulseHz, null);

  const stale = normalizePiMainnetHeartbeat(
    mainnetSample(30165085, '2026-12-08T19:40:00.000Z', '2026-12-08T19:30:00.000Z'),
    now,
  );
  assert.equal(stale.status, 'stale');
});

test('Pi ledger pulse is measured from two healthy sequence/time samples, not invented from Φπ', () => {
  const previous = normalizePiMainnetHeartbeat(
    mainnetSample(100, '2026-12-08T19:00:00.000Z', '2026-12-08T19:00:00.000Z'),
    Date.parse('2026-12-08T19:00:00.000Z'),
  );
  const current = normalizePiMainnetHeartbeat(
    mainnetSample(112, '2026-12-08T19:01:00.000Z', '2026-12-08T19:01:00.000Z'),
    Date.parse('2026-12-08T19:01:00.000Z'),
  );
  const pulse = derivePiLedgerPulse(previous, current);
  assert.equal(pulse.ledgerIntervalMs, 5000);
  assert.equal(pulse.pulseHz, 0.2);
  assert.equal(pulse.pulseMode, 'pi-mainnet-measured');
  assert.equal(derivePiLedgerPulse(previous, { ...current, status: 'stale' }), null);
});

test('4D exports label the Pi heartbeat and preserve draft-only safety', () => {
  const heartbeat = normalizePiMainnetHeartbeat(
    mainnetSample(30165085, '2026-12-08T19:40:00.000Z', '2026-12-08T19:39:50.000Z'),
    Date.parse('2026-12-08T19:40:00.000Z'),
  );
  const pulse = derivePiLedgerPulse(
    { ...heartbeat, ledgerSequence: 30165073, sampledAtUtc: '2026-12-08T19:39:00.000Z' },
    heartbeat,
  );
  const model = deriveNeural4DModel(telemetry, { ...heartbeat, ...pulse });
  const draft = createNeural4DDraft(telemetry, { ...heartbeat, ...pulse });
  const canvas = createNeural4DCanvasExport(telemetry, { ...heartbeat, ...pulse });
  assert.equal(model.pulseMode, 'pi-mainnet-measured');
  assert.equal(model.piLedgerSequence, 30165085);
  assert.equal(draft.piMainnet.ledgerSequence, 30165085);
  assert.equal(draft.status, 'draft_only');
  assert.match(canvas.nodes.find((node) => node.id === '4d-snapshot').text, /Pi ledger sequence: 30165085/);
});

test('missing Pi ledger sequence is not coerced into a live zero ledger', () => {
  const invalid = mainnetSample(null, '2026-12-08T19:40:00.000Z', '2026-12-08T19:39:50.000Z');
  const heartbeat = normalizePiMainnetHeartbeat(invalid, Date.parse('2026-12-08T19:40:00.000Z'));
  assert.equal(heartbeat.status, 'unavailable');
  assert.equal(heartbeat.ledgerSequence, null);
});
