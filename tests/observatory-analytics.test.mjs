import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildObservatoryActivityBuckets,
  buildObservatoryCategoryMix,
  buildObservatorySourceMix,
} from '../lib/observatory-analytics.mjs';

const HOUR = 60 * 60 * 1000;
const now = Date.parse('2026-12-10T12:00:00.000Z');

test('activity timeline counts workspace events and source observations in six UTC buckets', () => {
  const buckets = buildObservatoryActivityBuckets({
    now,
    events: [
      { timestamp: '2026-12-10T11:45:00.000Z' },
      { timestamp: '2026-12-10T06:15:00.000Z' },
      { timestamp: '2026-12-09T11:59:00.000Z' },
    ],
    signals: [
      { observedAtIso: '2026-12-10T11:40:00.000Z', publishedAtIso: '2026-12-10T06:00:00.000Z' },
      { publishedAtIso: '2026-12-10T00:15:00.000Z' },
    ],
  });
  assert.equal(buckets.length, 6);
  assert.equal(buckets[5].workspaceEvents, 1);
  assert.equal(buckets[5].externalSignals, 1);
  assert.equal(buckets[4].workspaceEvents, 1);
  assert.equal(buckets[4].externalSignals, 0);
  assert.equal(buckets[3].externalSignals, 1);
  assert.equal(buckets.reduce((sum, bucket) => sum + bucket.workspaceEvents, 0), 2);
  assert.equal(buckets.reduce((sum, bucket) => sum + bucket.externalSignals, 0), 2);
});

test('activity timeline excludes invalid, future, and out-of-window timestamps', () => {
  const buckets = buildObservatoryActivityBuckets({
    now, events: [
      { timestamp: 'not-a-date' },
      { timestamp: '2026-12-10T12:01:00.000Z' },
      { timestamp: '2026-12-09T11:59:59.000Z' },
    ], signals: [{ publishedAtIso: '2026-12-10T13:00:00.000Z' }],
  });
  assert.equal(buckets.reduce((sum, bucket) => sum + bucket.workspaceEvents + bucket.externalSignals, 0), 0);
});

test('activity timeline handles exact end boundary and invalid options safely', () => {
  const buckets = buildObservatoryActivityBuckets({
    now, windowHours: NaN, bucketCount: 0,
    events: [{ timestamp: '2026-12-10T12:00:00.000Z' }],
  });
  assert.equal(buckets.length, 1);
  assert.equal(buckets[0].workspaceEvents, 1);
});

test('source mix returns stable provider ordering and ignores unknown providers', () => {
  const result = buildObservatorySourceMix([
    { source: 'GDACS' }, { source: 'GDACS' }, { source: 'USGS_Seismic' }, { source: 'UNKNOWN' },
  ]);
  assert.deepEqual(result.map((entry) => [entry.key, entry.count]), [
    ['GDACS', 2], ['USGS_Seismic', 1], ['NASA_EONET', 0], ['OSINT_Relay', 0],
  ]);
});

test('hazard category mix counts only recognized categories', () => {
  const result = buildObservatoryCategoryMix([
    { category: 'seismic' }, { category: 'seismic' }, { category: 'natural_hazard' },
    { category: 'maritime' }, { category: 'unknown' },
  ]);
  assert.deepEqual(result.map((entry) => [entry.key, entry.count]), [
    ['seismic', 2], ['natural_hazard', 1], ['cyber_infra', 0], ['maritime', 1],
  ]);
});

test('data quality summary measures timestamp and coordinate completeness without imputing missing values', async () => {
  const { buildObservatoryDataQualitySummary } = await import('../lib/observatory-analytics.mjs');
  const summary = buildObservatoryDataQualitySummary({
    now,
    signals: [
      { source: 'GDACS', lat: 10, lng: 20, observedAtIso: '2026-12-10T11:00:00.000Z' },
      { source: 'USGS_Seismic', lat: 91, lng: 20, publishedAtIso: 'invalid' },
      { source: 'UNLISTED', lat: 10, lng: -181, publishedAtIso: '2026-12-10T10:00:00.000Z' },
      { source: 'NASA_EONET', lat: 0, lng: 0, observedAtIso: '2026-12-10T12:01:00.000Z' },
    ],
  });
  assert.equal(summary.signalCount, 4);
  assert.equal(summary.timestampedSignalCount, 2);
  assert.equal(summary.timestampCoveragePct, 50);
  assert.equal(summary.coordinateValidSignalCount, 2);
  assert.equal(summary.coordinateCompletenessPct, 50);
  assert.equal(summary.recognizedSourceCount, 3);
  assert.equal(summary.signalsWithin24h, 2);
});

test('data quality summary reports unavailable percentages for an empty snapshot', async () => {
  const { buildObservatoryDataQualitySummary } = await import('../lib/observatory-analytics.mjs');
  const summary = buildObservatoryDataQualitySummary({ signals: [] });
  assert.equal(summary.signalCount, 0);
  assert.equal(summary.timestampCoveragePct, null);
  assert.equal(summary.coordinateCompletenessPct, null);
  assert.equal(summary.recognizedSourceCount, 0);
});
