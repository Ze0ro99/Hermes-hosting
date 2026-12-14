import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const route = await readFile(new URL('../app/api/global-sense/route.ts', import.meta.url), 'utf8');
const types = await readFile(new URL('../lib/types.ts', import.meta.url), 'utf8');
const workspace = await readFile(new URL('../components/ResearchWorkspace.tsx', import.meta.url), 'utf8');
const commandCenter = await readFile(new URL('../components/observatory/CommandCenterCanvas.tsx', import.meta.url), 'utf8');

test('global map consumes validated GDACS point events as a third independent source', () => {
  assert.match(route, /normalizeGdacsFeatures/);
  assert.match(route, /gdacs_app_feed\.json/);
  assert.match(route, /fetchBoundedJson\(GDACS_APP_FEED_URL/);
  assert.match(route, /gdacs_search_fallback/);
  assert.match(route, /fetchBoundedJson\(gdacsUrl/);
  assert.match(route, /source: 'GDACS'/);
  assert.match(route, /gdacs:\s*gdacsAvailable\s*\?\s*'ok'\s*:\s*cachedGdacsCount\s*>\s*0\s*\?\s*'cached'\s*:\s*'unavailable'/);
  assert.match(route, /cachedGdacsCount/);
  assert.match(route, /sourceErrors:\s*\{\s*gdacs:/);
  assert.match(route, /sourceProviders:\s*\{\s*gdacs:/);
  assert.match(route, /NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY/);
  assert.match(route, /publicCacheKey\.startsWith\('sb_publishable_'\)/);
  assert.match(route, /headers: cacheHeaders/);
  assert.match(route, /gdacsCount/);
  assert.match(route, /live_only_not_persisted/);
  assert.match(types, /'GDACS'/);
});

test('Observatory exposes GDACS coverage while publisher news stays outside the geospatial map', () => {
  assert.match(workspace, /gdacsCount/);
  assert.match(commandCenter, /signal\.source === 'GDACS'/);
  assert.match(commandCenter, /key === 'gdacs'/);
  assert.match(route, /GDELT and publisher RSS remain in the news\/evidence layer and are not assigned guessed coordinates/);
  assert.match(route, /magnitudeOrSeverity:\s*0/);
  assert.match(route, /GDACS alert/);
});
