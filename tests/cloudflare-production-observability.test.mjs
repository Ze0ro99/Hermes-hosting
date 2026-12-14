import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { filterProductionWorkerEvents } from '../scripts/filter-cloudflare-production-events.mjs';

const reporter = readFileSync(new URL('../scripts/report-cloudflare-worker-exceptions.sh', import.meta.url), 'utf8');

test('production exception filtering excludes PR preview events sharing the Worker script name', () => {
  const response = {
    result: {
      events: {
        events: [
          { timestamp: 1, '$workers': { scriptName: 'foresight-paths-m', preview: { slug: 'pr-260' } } },
          { timestamp: 2, '$workers': { scriptName: 'foresight-paths-m', preview: { slug: 'pr-249' } } },
          { timestamp: 3, '$workers': { scriptName: 'foresight-paths-m', event: { path: '/api/market-indicators' } } },
          { timestamp: 4, '$workers': { scriptName: 'foresight-paths-m', preview: null, event: { path: '/api/pi/auth' } } },
        ],
      },
    },
  };

  assert.deepEqual(
    filterProductionWorkerEvents(response).map((event) => event.timestamp),
    [3, 4],
  );
});

test('production exception filtering fails closed for malformed observability payloads', () => {
  assert.deepEqual(filterProductionWorkerEvents(null), []);
  assert.deepEqual(filterProductionWorkerEvents({ result: { events: {} } }), []);
  assert.deepEqual(filterProductionWorkerEvents({ result: { events: { events: 'invalid' } } }), []);
});

test('Cloudflare reporter uses the production-only filter and discloses that preview traffic is excluded', () => {
  assert.match(reporter, /filter-cloudflare-production-events\.mjs/);
  assert.match(reporter, /PR preview traffic is excluded/);
  assert.match(reporter, /PR previews excluded/);
});
