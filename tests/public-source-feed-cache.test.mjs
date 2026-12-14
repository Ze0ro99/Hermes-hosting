import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const NEWS = new URL('../app/api/news/route.ts', import.meta.url);
const GLOBAL = new URL('../app/api/global-sense/route.ts', import.meta.url);

test('public news responses are CDN cached only when a usable feed is available', async () => {
  const route = await readFile(NEWS, 'utf8');
  assert.match(route, /const cacheable = status === 200/);
  assert.match(route, /\.status !== 'unavailable'/);
  assert.match(route, /'Cache-Control': 'public, max-age=0, s-maxage=60, stale-while-revalidate=300'/);
  assert.match(route, /'Vercel-CDN-Cache-Control': 'public, s-maxage=60, stale-while-revalidate=300'/);
  assert.match(route, /: \{ 'Cache-Control': 'no-store' \}/);
  assert.match(route, /return jsonResponse\(normalized, 200\)/);
});

test('global-sense caches only successful or partial public observations', async () => {
  const route = await readFile(GLOBAL, 'utf8');
  assert.match(route, /const responseStatus = status === 'unavailable' \? 503 : 200/);
  assert.match(route, /const cacheHeaders(?:: Record<string, string>)? = responseStatus === 200/);
  assert.match(route, /'Cache-Control': 'public, max-age=0, s-maxage=60, stale-while-revalidate=300'/);
  assert.match(route, /'Vercel-CDN-Cache-Control': 'public, s-maxage=60, stale-while-revalidate=300'/);
  assert.match(route, /: \{ 'Cache-Control': 'no-store' \}/);
  assert.match(route, /headers: cacheHeaders/);
  assert.match(route, /status: responseStatus/);
});

test('public feed caching does not remove bounded source refresh or cache-freshness metadata', async () => {
  const [newsRoute, globalRoute] = await Promise.all([
    readFile(NEWS, 'utf8'),
    readFile(GLOBAL, 'utf8'),
  ]);
  assert.match(newsRoute, /functions\/v1\/news-refresh/);
  assert.match(newsRoute, /AbortSignal\.timeout\(EDGE_TIMEOUT_MS\)/);
  assert.match(globalRoute, /timeoutMs: 2500/);
  assert.match(globalRoute, /oldestObservedAtUtc/);
  assert.match(globalRoute, /cachedUsgsCount/);
  assert.match(globalRoute, /cachedEonetCount/);
});
