import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildPiMainnetDataFreshness,
  PI_MAINNET_DATA_CACHE_TTL_SECONDS,
  PI_MAINNET_DATA_STALE_AFTER_SECONDS,
  PI_MAINNET_DATA_STALE_WHILE_REVALIDATE_SECONDS,
} from '../lib/pi-mainnet-data-freshness.mjs';

const now = Date.parse('2026-12-09T17:00:00.000Z');
const healthyRows = [
  { resource: 'transactions', sync_status: 'healthy', last_synced_at: '2026-12-09T16:59:30.000Z' },
  { resource: 'operations', sync_status: 'healthy', last_synced_at: '2026-12-09T16:59:20.000Z' },
];

test('freshness uses the oldest required source sync timestamp', () => {
  const result = buildPiMainnetDataFreshness(healthyRows, now);
  assert.equal(result.status, 'fresh');
  assert.equal(result.sourceLastSyncedAtUtc, '2026-12-09T16:59:20.000Z');
  assert.equal(result.sourceAgeSeconds, 40);
});

test('freshness marks healthy indexer rows stale beyond the declared threshold', () => {
  const result = buildPiMainnetDataFreshness([
    { resource: 'transactions', sync_status: 'healthy', last_synced_at: '2026-12-09T16:55:00.000Z' },
    { resource: 'operations', sync_status: 'healthy', last_synced_at: '2026-12-09T16:54:00.000Z' },
  ], now);
  assert.equal(result.status, 'stale');
  assert.equal(result.sourceAgeSeconds, 360);
  assert.equal(result.staleAfterSeconds, PI_MAINNET_DATA_STALE_AFTER_SECONDS);
});

test('freshness is partial when either required indexer resource is unhealthy', () => {
  const result = buildPiMainnetDataFreshness([
    healthyRows[0],
    { ...healthyRows[1], sync_status: 'error' },
  ], now);
  assert.equal(result.status, 'partial');
});

test('freshness is unknown when a required resource or timestamp is missing', () => {
  assert.equal(buildPiMainnetDataFreshness([healthyRows[0]], now).status, 'unknown');
  assert.equal(buildPiMainnetDataFreshness([
    healthyRows[0],
    { resource: 'operations', sync_status: 'healthy', last_synced_at: 'bad-date' },
  ], now).status, 'unknown');
});

test('freshness rejects one required indexer timestamp too far in the future even when the other is current', () => {
  const result = buildPiMainnetDataFreshness([
    { resource: 'transactions', sync_status: 'healthy', last_synced_at: '2026-12-09T17:05:00.000Z' },
    { resource: 'operations', sync_status: 'healthy', last_synced_at: '2026-12-09T16:59:20.000Z' },
  ], now);
  assert.equal(result.status, 'unknown');
  assert.equal(result.sourceAgeSeconds, null);
});

test('freshness exposes bounded cache and staleness policy metadata', () => {
  const result = buildPiMainnetDataFreshness(healthyRows, now);
  assert.equal(result.cacheMaxAgeSeconds, PI_MAINNET_DATA_CACHE_TTL_SECONDS);
  assert.equal(result.staleWhileRevalidateSeconds, PI_MAINNET_DATA_STALE_WHILE_REVALIDATE_SECONDS);
});
