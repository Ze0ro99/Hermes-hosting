import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import {
  createUnavailableNewsPayload,
  normalizeNewsRefreshPayload,
} from '../lib/news-refresh-response.mjs';

const now = Date.parse('2026-11-30T12:00:00.000Z');

test('maps valid Edge Function articles into the existing localized news contract', () => {
  const result = normalizeNewsRefreshPayload({
    fetchedAtUtc: '2026-11-30T11:59:00.000Z',
    status: 'ok',
    persistence: 'persisted:3',
    sourceError: null,
    articles: [{
      category: 'cyber',
      title: '  Security\nincident reported  ',
      url: 'https://news.example.org/story?id=1',
      observedAt: '2026-11-30T11:50:00.000Z',
      sourceDomain: 'untrusted.example',
      language: 'en',
      sourceCountry: 'US',
    }],
  }, now);

  assert.equal(result.articles.length, 1);
  assert.equal(result.articles[0].categoryLabel, 'Cybersecurity');
  assert.equal(result.articles[0].title, 'Security incident reported');
  assert.equal(result.articles[0].sourceDomain, 'news.example.org');
  assert.equal(result.articles[0].source, 'GDELT DOC 2.0');
  assert.equal(result.persistence, 'persisted:3');
  assert.equal(result.status, 'ok');
});

test('rejects unsafe URLs, invalid timestamps, and future-dated articles', () => {
  const result = normalizeNewsRefreshPayload({
    articles: [
      { category: 'politics', title: 'Credential URL', url: 'https://user:pass@news.example.org/a', observedAt: '2026-11-30T11:00:00.000Z' },
      { category: 'politics', title: 'Unsafe scheme', url: 'javascript:alert(1)', observedAt: '2026-11-30T11:00:00.000Z' },
      { category: 'politics', title: 'Invalid time', url: 'https://news.example.org/b', observedAt: 'not-a-date' },
      { category: 'politics', title: 'Future time', url: 'https://news.example.org/c', observedAt: '2026-11-30T13:00:00.000Z' },
    ],
  }, now);

  assert.deepEqual(result.articles, []);
  assert.equal(result.status, 'unavailable');
});

test('unknown categories are retained only as unclassified articles', () => {
  const result = normalizeNewsRefreshPayload({
    articles: [{
      category: 'invented',
      title: 'General report',
      url: 'https://news.example.org/general',
      observedAt: '2026-11-30T11:00:00.000Z',
    }],
  }, now);

  assert.equal(result.articles[0].category, 'other');
  assert.equal(result.articles[0].categoryLabel, 'Other News');
});

test('preserves an Edge Function 503 payload as an explicit empty/unavailable feed', () => {
  const result = normalizeNewsRefreshPayload({
    fetchedAtUtc: '2026-11-30T11:59:00.000Z',
    status: 'unavailable',
    persistence: 'skipped_source_unavailable',
    sourceError: 'GDELT_TIMEOUT',
    staleFallback: false,
    articles: [],
  }, now);

  assert.equal(result.status, 'unavailable');
  assert.equal(result.sourceError, 'GDELT_TIMEOUT');
  assert.equal(result.staleFallback, false);
  assert.deepEqual(result.articles, []);
});

test('preserves mixed-case GDELT error names returned by the Edge Function', () => {
  const result = normalizeNewsRefreshPayload({
    status: 'unavailable',
    persistence: 'skipped_source_unavailable',
    sourceError: 'GDELT_TimeoutError',
    articles: [],
  }, now);

  assert.equal(result.sourceError, 'GDELT_TimeoutError');
  assert.ok(result.categoriesUnavailable.includes('cyber'));
});

test('transport failures use a stable error code and never expose raw upstream text', () => {
  const result = createUnavailableNewsPayload('NEWS_REFRESH_UNAVAILABLE', now);
  assert.equal(result.sourceError, 'NEWS_REFRESH_UNAVAILABLE');
  assert.equal(result.articles.length, 0);
  assert.equal(result.persistence, 'skipped_source_unavailable');
});

test('API route proxies only to the fixed Supabase Edge Function with a public key', async () => {
  const route = await readFile(new URL('../app/api/news/route.ts', import.meta.url), 'utf8');
  assert.match(route, /functions\/v1\/news-refresh/);
  assert.match(route, /NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY/);
  assert.match(route, /method:\s*'POST'/);
  assert.match(route, /body:\s*'\{\}'/);
  assert.doesNotMatch(route, /SUPABASE_SERVICE_ROLE_KEY/);
  assert.doesNotMatch(route, /api\.gdeltproject\.org/);
});
