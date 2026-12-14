import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildMapIntelligenceSnapshot,
  MAP_SIGNAL_FRESHNESS_BUDGET_MS,
} from '../lib/map-intelligence-workbench.mjs';

const signal = (overrides = {}) => ({
  id: 'signal-1',
  source: 'USGS_Seismic',
  category: 'seismic',
  title: 'Magnitude 4.8 earthquake',
  locationName: 'Carlsberg Ridge',
  lat: 0.3,
  lng: 67.2,
  magnitudeOrSeverity: 4.8,
  severityLabel: 'M4.8',
  publishedAtIso: '2026-12-14T09:00:00.000Z',
  occurredAtIso: '2026-12-14T09:00:00.000Z',
  observedAtIso: '2026-12-14T09:15:00.000Z',
  ...overrides,
});

const forecast = (overrides = {}) => ({
  id: 'forecast-1',
  title: 'Illustrative infrastructure stress scenario',
  horizonLabel: '24–48 hours',
  etaMinutes: 1440,
  probability: 37.5,
  triggerCondition: 'Only if the stated trigger is observed.',
  ...overrides,
});

test('map snapshot orders valid observations by observation time and counts source categories', () => {
  const snapshot = buildMapIntelligenceSnapshot({
    signals: [
      signal({ id: 'older', observedAtIso: '2026-12-14T09:00:00.000Z' }),
      signal({ id: 'newer', source: 'GDACS', category: 'natural_hazard', observedAtIso: '2026-12-14T09:20:00.000Z' }),
    ],
    now: Date.parse('2026-12-14T09:30:00.000Z'),
    lastSenseUtc: '2026-12-14T09:29:00.000Z',
    sourceStatus: { usgs: 'ok', gdacs: 'cached' },
  });
  assert.deepEqual(snapshot.signals.map((item) => item.id), ['newer', 'older']);
  assert.equal(snapshot.categoryCounts.seismic, 1);
  assert.equal(snapshot.categoryCounts.natural_hazard, 1);
  assert.equal(snapshot.sourceCounts.GDACS, 1);
  assert.equal(snapshot.freshness, 'fresh');
  assert.equal(snapshot.sourceStatus.GDACS, 'cached');
});

test('map snapshot rejects unlocated, invalid-time, unknown-source and invalid-category records', () => {
  const snapshot = buildMapIntelligenceSnapshot({
    signals: [
      signal({ id: 'bad-coord', lat: 95 }),
      signal({ id: 'bad-time', observedAtIso: 'not-a-date' }),
      signal({ id: 'untrusted-source', source: 'UNKNOWN' }),
      signal({ id: 'unclassified', category: 'other' }),
    ],
    forecasts: [forecast()],
  });
  assert.equal(snapshot.observationCount, 0);
  assert.equal(snapshot.forecastCount, 1);
});

test('forecast and complementary weights reconcile without implying calibrated probabilities', () => {
  const snapshot = buildMapIntelligenceSnapshot({
    forecasts: [forecast({ probability: 37.5 })],
  });
  assert.equal(snapshot.forecasts[0].modelWeightPct, 37.5);
  assert.equal(snapshot.forecasts[0].complementaryModelWeightPct, 62.5);
  assert.equal(snapshot.freshness, 'unavailable');
});

test('invalid forecast weights are excluded rather than clamped or represented as real probabilities', () => {
  const snapshot = buildMapIntelligenceSnapshot({
    forecasts: [forecast({ id: 'out-of-range', probability: 112 })],
  });
  assert.equal(snapshot.forecastCount, 0);
});

test('feed freshness reflects the 90-second poll plus CDN cache budget', () => {
  assert.equal(MAP_SIGNAL_FRESHNESS_BUDGET_MS, 180_000);
  const fresh = buildMapIntelligenceSnapshot({
    lastSenseUtc: new Date(1_000_000).toISOString(),
    now: 1_180_000,
  });
  const stale = buildMapIntelligenceSnapshot({
    lastSenseUtc: new Date(1_000_000).toISOString(),
    now: 1_180_001,
  });
  assert.equal(fresh.freshness, 'fresh');
  assert.equal(stale.freshness, 'stale');
});

import { readFileSync } from 'node:fs';

const workspaceSource = readFileSync(new URL('../components/ResearchWorkspace.tsx', import.meta.url), 'utf8');
const componentSource = readFileSync(new URL('../components/MapIntelligenceWorkbench.tsx', import.meta.url), 'utf8');

test('map intelligence desk is mounted with the same live signals and forecasts as the map', () => {
  assert.match(workspaceSource, /<MapIntelligenceWorkbench/);
  assert.match(workspaceSource, /signals=\{globalSignals\}/);
  assert.match(workspaceSource, /forecasts=\{mapPresentation\.forecasts\}/);
  assert.match(workspaceSource, /onSelectItem=\{setSelectedItem\}/);
});

test('map desk labels evidence limits, cached data and calibrated-probability boundary in all locales', () => {
  for (const text of [
    'أوزان السيناريوهات استدلالية وغير معايرة.',
    'Scenario weights are heuristic and uncalibrated.',
    'Les poids sont heuristiques et non calibrés.',
    'Bobot skenario bersifat heuristik dan belum terkalibrasi.',
    'Trọng số kịch bản mang tính heuristic và chưa được hiệu chỉnh.',
  ]) assert.ok(componentSource.includes(text), 'missing locale disclaimer: ' + text);
  assert.match(componentSource, /cached: 'Cached observation \(not live\)'/);
  assert.match(componentSource, /No verified global fear\/sentiment index is connected/);
});


test('map desk refreshes freshness clock without polling when hidden', () => {
  assert.match(componentSource, /window\.setInterval\([\s\S]{0,160}30_000/);
  assert.match(componentSource, /document\.visibilityState === 'visible'/);
  assert.match(componentSource, /document\.addEventListener\('visibilitychange'/);
  assert.match(componentSource, /window\.addEventListener\('focus'/);
  assert.match(componentSource, /now: clockNow/);
});
