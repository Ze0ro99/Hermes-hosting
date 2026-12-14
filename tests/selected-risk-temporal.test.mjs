import test from 'node:test';
import assert from 'node:assert/strict';
import { computeSelectedTemporalIndicators } from '../lib/selected-risk-temporal.mjs';

const now = Date.parse('2026-12-08T12:00:00.000Z');

test('computes selected record age and rolling workspace velocity', () => {
  const result = computeSelectedTemporalIndicators({
    selectedItem: { kind: 'event', id: 'e1' },
    events: [
      { id: 'e1', timestamp: '2026-12-08T10:30:00.000Z', marketImpactBps: -125 },
      { id: 'e2', timestamp: '2026-12-08T11:15:00.000Z' },
      { id: 'e3', timestamp: '2026-12-08T11:45:00.000Z' },
      { id: 'e4', timestamp: '2026-12-08T10:15:00.000Z' },
    ],
    signals: [{ id: 's1', publishedAtIso: '2026-12-08T11:50:00.000Z' }],
    now,
  });
  assert.equal(result.ageHours, 1.5);
  assert.equal(result.recordsLastHour, 2);
  assert.equal(result.recordsPreviousHour, 2);
  assert.equal(result.velocityChangePct, 0);
  assert.equal(result.timestampBasis, 'workspace_timestamp');
  assert.equal(result.recordsLast15Minutes, 1);
  assert.equal(result.recordsPrevious45Minutes, 1);
  assert.equal(result.shortWindowVelocityChangePct, 200);
  assert.equal(result.economicImpactBps, -125);
});

test('does not invent an acceleration percentage when the previous window is empty', () => {
  const result = computeSelectedTemporalIndicators({
    selectedItem: { kind: 'global_signal', id: 's1' },
    signals: [{ id: 's1', publishedAtIso: '2026-12-08T11:55:00.000Z' }],
    now,
  });
  assert.equal(result.recordsPerHour, 1);
  assert.equal(result.velocityChangePct, null);
});

test('returns unavailable time and economic values when source timestamps are missing', () => {
  const result = computeSelectedTemporalIndicators({
    selectedItem: { kind: 'event', id: 'e1' },
    events: [{ id: 'e1', title: 'Untimed record' }],
    now,
  });
  assert.equal(result.ageHours, null);
  assert.equal(result.recordsPerHour, 0);
  assert.equal(result.economicImpactBps, null);
});

test('rejects missing selections and missing selected records', () => {
  assert.equal(computeSelectedTemporalIndicators({ selectedItem: null, now }), null);
  assert.equal(computeSelectedTemporalIndicators({
    selectedItem: { kind: 'event', id: 'missing' }, events: [], now,
  }), null);
});


test('never mixes publisher timestamps with workspace timestamps in one velocity window', () => {
  const result = computeSelectedTemporalIndicators({
    selectedItem: { kind: 'event', id: 'e1' },
    events: [
      { id: 'e1', timestamp: '2026-12-08T11:55:00.000Z' },
      { id: 'e2', timestamp: '2026-12-08T11:45:00.000Z' },
    ],
    signals: [
      { id: 's1', publishedAtIso: '2026-12-08T11:59:00.000Z' },
      { id: 's2', publishedAtIso: '2026-12-08T11:35:00.000Z' },
    ],
    now,
  });
  assert.equal(result.recordsLastHour, 2);
  assert.equal(result.timestampBasis, 'workspace_timestamp');
  assert.equal(result.recordsLast15Minutes, 2);
  assert.equal(result.recordsPrevious45Minutes, 0);
  assert.equal(result.shortWindowVelocityChangePct, null);
});

test('future-dated records are excluded and selected future timestamps are not shown as age zero', () => {
  const result = computeSelectedTemporalIndicators({
    selectedItem: { kind: 'event', id: 'future' },
    events: [
      { id: 'future', timestamp: '2026-12-08T12:30:00.000Z' },
      { id: 'past', timestamp: '2026-12-08T11:55:00.000Z' },
    ],
    now,
  });
  assert.equal(result.timestampInFuture, true);
  assert.equal(result.ageHours, null);
  assert.equal(result.recordsLastHour, 1);
  assert.equal(result.recordsLast15Minutes, 1);
});

test('short-window comparison is unavailable with a zero baseline and a positive recent count', () => {
  const result = computeSelectedTemporalIndicators({
    selectedItem: { kind: 'event', id: 'e1' },
    events: [
      { id: 'e1', timestamp: '2026-12-08T11:59:00.000Z' },
    ],
    now,
  });
  assert.equal(result.recordsLast15Minutes, 1);
  assert.equal(result.recordsPrevious45Minutes, 0);
  assert.equal(result.shortWindowVelocityChangePct, null);
});


test('event occurrence time is distinct from publisher and ingestion timestamps', () => {
  const result = computeSelectedTemporalIndicators({
    selectedItem: { kind: 'global_signal', id: 'gdacs-1' },
    signals: [
      { id: 'gdacs-1', occurredAtIso: '2026-12-08T08:00:00.000Z', observedAtIso: '2026-12-08T11:58:00.000Z', publishedAtIso: '2026-12-08T11:59:00.000Z' },
      { id: 'gdacs-2', occurredAtIso: '2026-12-08T11:35:00.000Z', observedAtIso: '2026-12-08T11:56:00.000Z' },
      { id: 'usgs-1', observedAtIso: '2026-12-08T11:57:00.000Z' },
      { id: 'rss-1', publishedAtIso: '2026-12-08T11:50:00.000Z' },
    ],
    now,
  });
  assert.equal(result.timestampBasis, 'event_occurrence');
  assert.equal(result.selectedAtUtc, '2026-12-08T08:00:00.000Z');
  assert.equal(result.ageHours, 4);
  assert.equal(result.recordsLastHour, 1);
  assert.equal(result.recordsLast15Minutes, 0);
});

test('source observation times remain separate when publisher timestamps are present', () => {
  const result = computeSelectedTemporalIndicators({
    selectedItem: { kind: 'global_signal', id: 's-observed' },
    signals: [
      { id: 's-observed', observedAtIso: '2026-12-08T11:55:00.000Z' },
      { id: 's-peer', observedAtIso: '2026-12-08T11:44:00.000Z' },
      { id: 'publisher-only', publishedAtIso: '2026-12-08T11:59:00.000Z' },
    ],
    now,
  });
  assert.equal(result.timestampBasis, 'source_observation');
  assert.equal(result.recordsLastHour, 2);
  assert.equal(result.recordsLast15Minutes, 1);
});
