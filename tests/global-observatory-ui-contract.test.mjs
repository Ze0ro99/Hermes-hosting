import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const map = readFileSync(new URL('../components/MapLibreCanvas.tsx', import.meta.url), 'utf8');
const boundaries = readFileSync(new URL('../lib/world-boundary-style.mjs', import.meta.url), 'utf8');
const classic = readFileSync(new URL('../components/FullScreenMapCanvas.tsx', import.meta.url), 'utf8');
const analytics = readFileSync(new URL('../components/ObservatoryAnalyticsPanel.tsx', import.meta.url), 'utf8');
const charts = readFileSync(new URL('../components/observatory/ObservatoryCharts.tsx', import.meta.url), 'utf8');

test('MapLibre overlays global admin-0, local admin and disputed boundaries over the vector basemap', () => {
  assert.match(map, /WORLD_BOUNDARY_LAYERS/);
  assert.match(map, /hasOpenMapTilesVectorSource\(activeStyle\)/);
  assert.match(boundaries, /fp-world-country-boundaries/);
  assert.match(boundaries, /fp-world-administrative-subdivisions/);
  assert.match(boundaries, /fp-world-disputed-boundaries/);
  assert.match(map, /countryBoundaryStatus/);
});

test('classic fallback labels African-only country borders honestly', () => {
  assert.match(classic, /Africa borders \(classic fallback\)/);
  assert.match(classic, /حدود أفريقيا \(الوضع الكلاسيكي\)/);
});

test('observatory dashboard wires activity, source and hazard charts to live snapshot inputs', () => {
  assert.match(analytics, /<ObservatoryCharts locale=\{locale\} events=\{events\} signals=\{globalSignals\} \/>/);
  assert.match(charts, /buildObservatoryActivityBuckets/);
  assert.match(charts, /buildObservatorySourceMix/);
  assert.match(charts, /buildObservatoryCategoryMix/);
  assert.match(charts, /buildObservatoryDataQualitySummary/);
  assert.match(charts, /role="img"/);
});

test('chart labels include the full source families and all signal domains', () => {
  for (const label of ['GDACS', 'USGS', 'NASA EONET', 'OSINT']) assert.ok(charts.includes(label));
  for (const label of ['seismic', 'natural_hazard', 'cyber_infra', 'maritime']) assert.ok(charts.includes(label));
});

test('the global intelligence map enables the MapLibre vector map by default and preserves a classic fallback', () => {
  assert.match(classic, /const \[mapLibreEnabled, setMapLibreEnabled\] = useState\(true\)/);
  assert.match(classic, /\{mapLibreEnabled && \(/);
  assert.match(classic, /<MapLibreCanvas/);
  assert.match(classic, /onUseClassic=\{\(\) => setMapLibreEnabled\(false\)\}/);
});
