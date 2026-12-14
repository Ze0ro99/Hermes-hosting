import test from 'node:test';
import assert from 'node:assert/strict';
import { fetchBoundedJson } from '../lib/global-sense-fetch.mjs';

function jsonResponse(value, { status = 200, contentLength } = {}) {
  const body = JSON.stringify(value);
  return {
    ok: status >= 200 && status < 300,
    status,
    headers: {
      get(name) {
        return name.toLowerCase() === 'content-length' && contentLength !== undefined
          ? String(contentLength)
          : null;
      },
    },
    async text() { return body; },
  };
}

test('fetches only allow-listed HTTPS source JSON without Next cache revalidation', async () => {
  let captured;
  const result = await fetchBoundedJson(
    'https://eonet.gsfc.nasa.gov/api/v3/events?limit=6&status=open',
    {
      fetchImpl: async (url, options) => {
        captured = { url, options };
        return jsonResponse({ events: [{ id: 'EONET_1' }] });
      },
    },
  );

  assert.equal(result.ok, true);
  assert.equal(result.data.events[0].id, 'EONET_1');
  assert.equal(captured.options.cache, 'no-store');
  assert.equal(captured.options.method, 'GET');
  assert.ok(captured.options.signal instanceof AbortSignal);
  assert.equal(Object.hasOwn(captured.options, 'next'), false);
});

test('rejects non-HTTPS and non-allow-listed hosts before making a request', async () => {
  let called = false;
  const fetchImpl = async () => {
    called = true;
    return jsonResponse({});
  };

  const http = await fetchBoundedJson('http://eonet.gsfc.nasa.gov/events', { fetchImpl });
  const unknown = await fetchBoundedJson('https://example.com/events', { fetchImpl });

  assert.equal(http.reason, 'host_not_allowed');
  assert.equal(unknown.reason, 'host_not_allowed');
  assert.equal(called, false);
});

test('converts provider timeouts into a bounded source failure', async () => {
  const result = await fetchBoundedJson(
    'https://eonet.gsfc.nasa.gov/api/v3/events',
    {
      timeoutMs: 250,
      fetchImpl: async (_url, options) => new Promise((_resolve, reject) => {
        options.signal.addEventListener('abort', () => reject(new Error('aborted')), { once: true });
      }),
    },
  );

  assert.equal(result.ok, false);
  assert.equal(result.reason, 'timeout');
  assert.equal(result.data, null);
});

test('handles HTTP errors, malformed JSON, and oversized payloads without throwing', async () => {
  const httpFailure = await fetchBoundedJson('https://earthquake.usgs.gov/feed', {
    fetchImpl: async () => jsonResponse({}, { status: 503 }),
  });
  const malformed = await fetchBoundedJson('https://earthquake.usgs.gov/feed', {
    fetchImpl: async () => ({ ok: true, status: 200, headers: { get: () => null }, text: async () => '{bad' }),
  });
  const declaredLarge = await fetchBoundedJson('https://earthquake.usgs.gov/feed', {
    fetchImpl: async () => jsonResponse({}, { contentLength: 2_000_000 }),
  });
  const actualLarge = await fetchBoundedJson('https://earthquake.usgs.gov/feed', {
    maxResponseBytes: 1024,
    fetchImpl: async () => ({ ok: true, status: 200, headers: { get: () => null }, text: async () => JSON.stringify({ data: 'x'.repeat(1500) }) }),
  });

  assert.equal(httpFailure.reason, 'http_503');
  assert.equal(malformed.reason, 'invalid_json');
  assert.equal(declaredLarge.reason, 'response_too_large');
  assert.equal(actualLarge.reason, 'response_too_large');
});

test('validates timeout and response size configuration', async () => {
  const invalidTimeout = await fetchBoundedJson('https://eonet.gsfc.nasa.gov/events', { timeoutMs: 50 });
  const invalidSize = await fetchBoundedJson('https://eonet.gsfc.nasa.gov/events', { maxResponseBytes: 1 });

  assert.equal(invalidTimeout.reason, 'invalid_timeout');
  assert.equal(invalidSize.reason, 'invalid_size_limit');
});

test('global sense isolates providers and reports partial availability', async () => {
  const { readFile } = await import('node:fs/promises');
  const route = await readFile(new URL('../app/api/global-sense/route.ts', import.meta.url), 'utf8');

  assert.match(route, /Promise\.all\(\[/);
  assert.match(route, /fetchBoundedJson\(/);
  assert.match(route, /timeoutMs: 2500/);
  assert.match(route, /sourceClockMs - 7 \* 86400000/);
  assert.match(route, /pagesize: '20'/);
  assert.match(route, /gdacs_app_feed\.json/);
  assert.match(route, /fetchBoundedJson\(GDACS_APP_FEED_URL/);
  assert.match(route, /timeoutMs: 3500/);
  assert.match(route, /fetchBoundedJson\(gdacsUrl, \{/);
  assert.match(route, /timeoutMs: 2500/);
  assert.match(route, /gdacs_search_fallback/);
  assert.match(route, /servedSourceCount > 0\s*\? 'partial'/);
  assert.match(route, /\[usgsAvailable, eonetAvailable, gdacsAvailable\]/);
  assert.match(route, /gdacs:\s*gdacsAvailable/);
  assert.match(route, /Cache-Control': 'no-store'/);
  assert.doesNotMatch(route, /next:\s*\{\s*revalidate:/);
});

test('allows the official GDACS GeoJSON endpoint while retaining host allow-list enforcement', async () => {
  let capturedUrl = '';
  let capturedAccept = '';
  const result = await fetchBoundedJson(
    'https://www.gdacs.org/gdacsapi/api/Events/geteventlist/SEARCH?eventlist=EQ%3BTC',
    {
      fetchImpl: async (url, options) => {
        capturedUrl = url;
        capturedAccept = options.headers.Accept;
        return jsonResponse({ type: 'FeatureCollection', features: [] });
      },
    },
  );

  assert.equal(result.ok, true);
  assert.equal(result.data.type, 'FeatureCollection');
  assert.match(capturedUrl, /^https:\/\/www\.gdacs\.org\//);
  assert.match(capturedAccept, /application\/geo\+json/);
});
