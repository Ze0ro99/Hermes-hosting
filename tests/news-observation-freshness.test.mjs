import test from 'node:test';
import assert from 'node:assert/strict';
import { normalizeNewsRefreshPayload } from '../lib/news-refresh-response.mjs';

const NOW = Date.parse('2026-12-12T12:00:00.000Z');

function payloadWithObservationAge(ageSeconds) {
  return normalizeNewsRefreshPayload({
    fetchedAtUtc: new Date(NOW).toISOString(),
    status: 'ok',
    persistence: 'served_cache',
    articles: [{
      title: 'Observation freshness test',
      url: 'https://news.example.org/observation-freshness',
      category: 'science',
      observedAt: new Date(NOW - ageSeconds * 1000).toISOString(),
    }],
  }, NOW);
}

test('freshness uses the newest validated article observation, not the response timestamp', () => {
  const result = payloadWithObservationAge(5 * 60);
  assert.equal(result.fetchedAtUtc, new Date(NOW).toISOString());
  assert.equal(result.latestObservedAtUtc, new Date(NOW - 5 * 60 * 1000).toISOString());
  assert.equal(result.observationAgeSeconds, 300);
  assert.equal(result.observationFreshness, 'fresh');
  assert.equal(result.source, 'Cached source feed');
  assert.match(result.note, /shared refresh interval prevented a new upstream request/);
});

test('cached observations between 15 and 60 minutes are marked as aging', () => {
  const result = payloadWithObservationAge(30 * 60);
  assert.equal(result.observationAgeSeconds, 1800);
  assert.equal(result.observationFreshness, 'aging');
});

test('cached observations older than 60 minutes are marked stale', () => {
  const result = payloadWithObservationAge(2 * 60 * 60);
  assert.equal(result.observationAgeSeconds, 7200);
  assert.equal(result.observationFreshness, 'stale');
});

test('an empty or unavailable feed does not claim a freshness timestamp', () => {
  const result = normalizeNewsRefreshPayload({
    fetchedAtUtc: new Date(NOW).toISOString(),
    status: 'unavailable',
    persistence: 'skipped_source_unavailable',
    articles: [],
  }, NOW);
  assert.equal(result.latestObservedAtUtc, null);
  assert.equal(result.observationAgeSeconds, null);
  assert.equal(result.observationFreshness, 'unavailable');
});

test('freshness uses the newest observation across the validated article list', () => {
  const result = normalizeNewsRefreshPayload({
    fetchedAtUtc: new Date(NOW).toISOString(),
    status: 'partial',
    persistence: 'served_cache',
    articles: [
      {
        title: 'Older observation',
        url: 'https://news.example.org/older',
        category: 'politics',
        observedAt: new Date(NOW - 40 * 60 * 1000).toISOString(),
      },
      {
        title: 'Newest observation',
        url: 'https://news.example.org/newest',
        category: 'politics',
        observedAt: new Date(NOW - 2 * 60 * 1000).toISOString(),
      },
    ],
  }, NOW);
  assert.equal(result.latestObservedAtUtc, new Date(NOW - 2 * 60 * 1000).toISOString());
  assert.equal(result.observationFreshness, 'fresh');
});

test('a persisted fresh GDELT response keeps its primary source attribution', () => {
  const result = normalizeNewsRefreshPayload({
    fetchedAtUtc: new Date(NOW).toISOString(),
    status: 'ok',
    persistence: 'persisted:1',
    articles: [{
      title: 'Fresh GDELT observation',
      url: 'https://news.example.org/fresh-gdelt',
      category: 'science',
      observedAt: new Date(NOW - 30 * 1000).toISOString(),
    }],
  }, NOW);
  assert.equal(result.source, 'GDELT DOC 2.0');
  assert.equal(result.persistence, 'persisted:1');
});
