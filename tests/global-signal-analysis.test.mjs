import test from 'node:test';
import assert from 'node:assert/strict';
import { createForecastEventsFromSignals } from '../lib/global-signal-analysis.mjs';

const signal = (overrides = {}) => ({
  id: 'event-001',
  source: 'USGS_Seismic',
  category: 'seismic',
  title: 'Magnitude 5.1 earthquake',
  locationName: 'Test region',
  lat: 10,
  lng: 20,
  magnitudeOrSeverity: 5.1,
  severityLabel: 'Moderate',
  publishedAtIso: '2026-12-13T00:00:00.000Z',
  ageHours: 1,
  gematriaOrdinal: 0,
  gematriaReduction: 0,
  piResonanceIndex: 0,
  nearestEncryptedId: '',
  distanceToEncryptedKm: 0,
  epistemicTier: 'documented',
  ...overrides,
});

test('global source observations become chronological timestamped scenario inputs', () => {
  const [event] = createForecastEventsFromSignals([signal()]);
  assert.equal(event.id, 'global-signal-event-001');
  assert.equal(event.sourceName, 'USGS_Seismic');
  assert.equal(event.reliabilityGrade, 'A1');
  assert.equal(event.epistemicTier, 'documented');
  assert.equal(event.coordinates.lat, 10);
  assert.equal(event.coordinates.lng, 20);
  assert.equal(event.marketImpactBps, 0);
  assert.equal(event.latencySpikeMs, 0);
  assert.equal(event.disinfoVelocity, 0);
  assert.equal(event.elapsedMinutes, 0);
  assert.equal(event.timestamp, '2026-12-13T00:00:00.000Z');
});

test('source tiers and categories remain explicit without inventing BGP or causal evidence', () => {
  const [event] = createForecastEventsFromSignals([signal({
    source: 'GDACS',
    category: 'cyber_infra',
    epistemicTier: 'plausible',
  })]);
  assert.equal(event.reliabilityGrade, 'B2');
  assert.equal(event.threatMechanism, 'algo_contagion');
  assert.equal(event.platformLayer, 'cloud_routing');
  assert.equal(event.bgpAnomalyFlag, false);
  assert.ok(event.achEvidence.cyber_attack.polarity === 'neutral');
  assert.match(event.redTeamCounter, /no causal attribution/i);
});

test('signal inputs are chronologically ordered before building the scenario timeline', () => {
  const older = signal({id:'older',publishedAtIso:'2026-12-12T23:00:00.000Z'});
  const newer = signal({id:'newer',publishedAtIso:'2026-12-13T00:00:00.000Z'});
  const events = createForecastEventsFromSignals([newer, older]);
  assert.deepEqual(events.map(event=>event.id), ['global-signal-older','global-signal-newer']);
  assert.deepEqual(events.map(event=>event.elapsedMinutes), [0, 60]);
});

test('invalid coordinates or timestamps are excluded from analytical inputs', () => {
  const records = [
    signal({ id: 'bad-lat', lat: 95 }),
    signal({ id: 'bad-time', publishedAtIso: 'not-a-date' }),
    signal({ id: 'valid' }),
  ];
  const events = createForecastEventsFromSignals(records);
  assert.deepEqual(events.map(event => event.id), ['global-signal-valid']);
});

test('disputed and symbolic source tiers are preserved for explicit exclusion by the scenario model', () => {
  const [event] = createForecastEventsFromSignals([signal({ epistemicTier: 'symbolic' })]);
  assert.equal(event.epistemicTier, 'symbolic');
});
