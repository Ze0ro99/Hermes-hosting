import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeSelectedRiskIndicators,
  haversineDistanceKm,
} from '../lib/selected-risk-indicators.mjs';

function event(id, lat, lng, overrides = {}) {
  return {
    id,
    title: 'Event ' + id,
    sourceName: 'Verified source',
    timestamp: '2026-12-08T12:00:00.000Z',
    coordinates: { lat, lng },
    scenarioDelta: { adaptation: 10, fragmentation: 20, fragility: 70 },
    disinfoVelocity: 80,
    marketImpactBps: 5000,
    reliabilityGrade: 'B2',
    epistemicTier: 'documented',
    ...overrides,
  };
}

function signal(id, lat, lng, overrides = {}) {
  return {
    id,
    title: 'Signal ' + id,
    source: 'USGS_Seismic',
    category: 'seismic',
    lat,
    lng,
    severityLabel: 'Severe',
    publishedAtIso: '2026-12-08T11:00:00.000Z',
    epistemicTier: 'documented',
    ...overrides,
  };
}

test('selected workspace event derives bounded indicators from that event only', () => {
  const events = [event('e1', 0, 0), event('e2', 10, 10, {
    scenarioDelta: { adaptation: 0, fragmentation: 10, fragility: 20 },
    disinfoVelocity: 10,
    marketImpactBps: 1000,
  })];
  const snapshot = computeSelectedRiskIndicators({
    selectedItem: { kind: 'event', id: 'e1' },
    events,
    signals: [],
  });

  assert.equal(snapshot.title, 'Event e1');
  assert.equal(snapshot.status, 'workspace_event');
  assert.equal(snapshot.indicators.fragility, 70);
  assert.equal(snapshot.indicators.misinformation, 80);
  assert.equal(snapshot.indicators.influence, 50);
  assert.equal(snapshot.indicators.escalation, 70);
  assert.equal(snapshot.indicators.density, 0);
});

test('map selection changes the selected indicators rather than reusing workspace-wide values', () => {
  const events = [
    event('e1', 0, 0),
    event('e2', 10, 10, {
      scenarioDelta: { adaptation: 0, fragmentation: 0, fragility: 20 },
      disinfoVelocity: 10,
      marketImpactBps: 1000,
    }),
  ];
  const first = computeSelectedRiskIndicators({
    selectedItem: { kind: 'event', id: 'e1' }, events,
  });
  const second = computeSelectedRiskIndicators({
    selectedItem: { kind: 'event', id: 'e2' }, events,
  });

  assert.notEqual(first.indicators.escalation, second.indicators.escalation);
  assert.equal(second.indicators.escalation, 15);
});

test('geographic density counts only other records inside the 250 km radius', () => {
  const events = [event('e1', 0, 0), event('near-event', 1, 0), event('far-event', 10, 10)];
  const signals = [signal('near-signal', 0, 1), signal('far-signal', -10, -10)];
  const snapshot = computeSelectedRiskIndicators({
    selectedItem: { kind: 'event', id: 'e1' }, events, signals,
  });

  assert.equal(snapshot.indicators.density, 2);
  assert.ok(haversineDistanceKm({ lat: 0, lng: 0 }, { lat: 1, lng: 0 }) < 250);
  assert.ok(haversineDistanceKm({ lat: 0, lng: 0 }, { lat: 10, lng: 10 }) > 250);
});

test('source signals expose only their supported severity and nearby-record metrics', () => {
  const signals = [signal('s1', 0, 0), signal('near', 0.5, 0.5)];
  const snapshot = computeSelectedRiskIndicators({
    selectedItem: { kind: 'global_signal', id: 's1' },
    events: [event('near-event', 1, 0)],
    signals,
  });

  assert.equal(snapshot.indicators.escalation, 95);
  assert.equal(snapshot.indicators.density, 2);
  assert.equal(snapshot.indicators.fragility, null);
  assert.equal(snapshot.indicators.misinformation, null);
  assert.equal(snapshot.indicators.influence, null);
});

test('unrecognized source severity is reported as unavailable rather than guessed', () => {
  const snapshot = computeSelectedRiskIndicators({
    selectedItem: { kind: 'global_signal', id: 's1' },
    signals: [signal('s1', 0, 0, { severityLabel: 'M 4.2' })],
  });

  assert.equal(snapshot.indicators.escalation, null);
  assert.equal(snapshot.indicators.density, 0);
});

test('scenario forecasts and symbolic nodes are never presented as observed risk scores', () => {
  const forecast = {
    id: 'f1',
    title: 'Projected path',
    projectedCoords: { lat: 0, lng: 0 },
  };
  const projected = computeSelectedRiskIndicators({
    selectedItem: { kind: 'forecast', id: 'f1' },
    forecasts: [forecast],
    signals: [signal('s1', 0.1, 0.1)],
  });
  const symbolic = computeSelectedRiskIndicators({
    selectedItem: { kind: 'encrypted_node', id: 'n1' },
  });

  assert.equal(projected.status, 'scenario_projection');
  assert.equal(projected.indicators.density, 1);
  assert.equal(projected.indicators.escalation, null);
  assert.equal(projected.indicators.fragility, null);
  assert.equal(symbolic.status, 'symbolic_marker');
  assert.ok(Object.values(symbolic.indicators).every((value) => value === null));
});

test('invalid coordinates and missing selections fail closed', () => {
  const invalid = computeSelectedRiskIndicators({
    selectedItem: { kind: 'event', id: 'e1' },
    events: [event('e1', 95, 200)],
  });
  assert.equal(invalid.indicators.density, null);
  assert.equal(computeSelectedRiskIndicators({ selectedItem: null }), null);
  assert.equal(computeSelectedRiskIndicators({
    selectedItem: { kind: 'event', id: 'missing' }, events: [],
  }), null);
});


test('partial escalation uses only supported dimensions and reports weighted coverage', () => {
  const snapshot = computeSelectedRiskIndicators({
    selectedItem: { kind: 'event', id: 'e1' },
    events: [event('e1', 0, 0, { marketImpactBps: null })],
  });
  assert.equal(snapshot.indicators.escalation, 74);
  assert.equal(snapshot.escalationCoveragePct, 80);
  const sparse = computeSelectedRiskIndicators({
    selectedItem: { kind: 'event', id: 'e1' },
    events: [event('e1', 0, 0, { disinfoVelocity: null, marketImpactBps: null })],
  });
  assert.equal(sparse.indicators.escalation, null);
  assert.equal(sparse.escalationCoveragePct, 45);
});

test('selected map indicators return explicit parent/child links and nearby context for map navigation', () => {
  const events = [
    event('root', 0, 0),
    event('selected', 0.2, 0, { parentEventId: 'root' }),
    event('nearby', 0.8, 0),
    event('distant', 10, 10),
  ];
  const signals = [signal('near-signal', 0.4, 0.2)];
  const snapshot = computeSelectedRiskIndicators({
    selectedItem: { kind: 'event', id: 'selected' },
    events,
    signals,
  });
  assert.ok(snapshot.relatedRecords.some((item) => item.id === 'root' && item.relationship === 'linked_event'));
  assert.ok(snapshot.relatedRecords.some((item) => item.id === 'nearby' && item.relationship === 'nearby_context'));
  assert.ok(snapshot.relatedRecords.some((item) => item.id === 'near-signal' && item.relationship === 'nearby_context'));
  assert.equal(snapshot.relatedRecords.some((item) => item.id === 'distant'), false);
  assert.ok(snapshot.relatedRecords.every((item) => !('accountId' in item)));
});
