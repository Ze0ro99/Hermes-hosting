import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const workspace = readFileSync(new URL('../components/ResearchWorkspace.tsx', import.meta.url), 'utf8');
const marketRoute = readFileSync(new URL('../app/api/market-indicators/route.ts', import.meta.url), 'utf8');
const marketPanel = readFileSync(new URL('../components/MarketIndicatorsPanel.tsx', import.meta.url), 'utf8');
const mapCanvas = readFileSync(new URL('../components/FullScreenMapCanvas.tsx', import.meta.url), 'utf8');
const i18n = readFileSync(new URL('../lib/i18n.ts', import.meta.url), 'utf8');

test('global scenario pipeline consumes live source observations, not demo seeds when live signals exist', () => {
  assert.match(workspace, /createForecastEventsFromSignals\(globalSignals\)/);
  assert.match(workspace, /const analysisEvents = useMemo/);
  assert.match(workspace, /const authoredEvents = localizedEvents\.filter\(\(event\) => !seedIds\.has\(event\.id\)\)/);
  assert.match(workspace, /computeScenarioProbabilities\(analysisEvents\)/);
  assert.match(workspace, /generateNextForecasts\(analysisEvents/);
  assert.match(workspace, /events=\{analysisEvents\}/);
  assert.match(workspace, /eventCount=\{analysisEvents\.length\}/);
});

test('live market indicators are displayed separately from Pi and PFO economics', () => {
  assert.match(workspace, /<MarketIndicatorsPanel locale=\{locale\} \/>/);
  assert.match(marketRoute, /data-api\.binance\.vision/);
  assert.match(marketRoute, /revalidate: 300/);
  assert.match(marketPanel, /PI\/PFO prices/i);
  assert.match(marketPanel, /24-hour spot-market movement|تغيرات سوق التداول الفوري/);
});

test('hypothetical scenario generation does not fabricate real market or telemetry measurements', () => {
  assert.match(workspace, /sourceName: String\([\s\S]{0,140}Hypothetical scenario model/);
  assert.match(workspace, /marketImpactBps: 0/);
  assert.match(workspace, /latencySpikeMs: 0/);
  assert.match(workspace, /disinfoVelocity: 0/);
});


test('map forecast percentages are marked approximate and disclose uncalibrated heuristic weights in every supported locale', () => {
  assert.match(mapCanvas, /≈\$\{fc\.probability\}%/);
  assert.match(mapCanvas, /≈\{fc\.probability\}%/);
  assert.match(mapCanvas, /copy\.forecastModelNote/);
  for (const text of [
    'النسب المعروضة أوزان سيناريوهات استدلالية وليست احتمالات واقعية معايرة.',
    'Displayed percentages are heuristic scenario weights, not calibrated real-world probabilities.',
    'Les pourcentages affichés sont des pondérations heuristiques de scénarios, pas des probabilités réelles calibrées.',
    'Persentase yang ditampilkan adalah bobot skenario heuristik, bukan probabilitas dunia nyata yang terkalibrasi.',
    'Các tỷ lệ hiển thị là trọng số kịch bản theo heuristic, không phải xác suất thực tế đã được hiệu chỉnh.',
  ]) assert.ok(i18n.includes(text), 'missing forecast disclaimer: ' + text);
});
