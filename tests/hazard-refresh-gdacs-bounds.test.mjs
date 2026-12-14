import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const source = await readFile(
  new URL('../supabase/functions/hazard-refresh/index.ts', import.meta.url),
  'utf8',
);

test('GDACS scheduled refresh uses a bounded one-page request', () => {
  assert.match(source, /GDACS_APP_FEED_URL/);
  assert.match(source, /gdacs_app_feed\.json/);
  assert.match(source, /fetchGdacsCollection\(GDACS_APP_FEED_URL\)/);
  assert.match(source, /provider = \"gdacs_app_feed\"/);
  assert.match(source, /fetchGdacsCollection\(gdacsUrl\(\)\)/);
  assert.match(source, /provider = \"gdacs_search_fallback\"/);
  assert.match(source, /now - 7 \* 24 \* 60 \* 60 \* 1000/);
  assert.match(source, /url\.searchParams\.set\("pagesize", "20"\)/);
  assert.match(source, /url\.searchParams\.set\("pagenumber", "1"\)/);
  assert.match(source, /AbortSignal\.timeout\(4500\)/);
  assert.match(source, /normalizeGdacsFeatures\(collection\.features, Date\.now\(\), 20\)/);
  assert.match(source, /GDACS_RESPONSE_TOO_LARGE/);
  assert.match(source, /result\.status === \"empty\"/);
});
