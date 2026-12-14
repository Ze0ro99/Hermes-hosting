import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const mapCanvas = readFileSync(new URL('../components/FullScreenMapCanvas.tsx', import.meta.url), 'utf8');
const workspace = readFileSync(new URL('../components/ResearchWorkspace.tsx', import.meta.url), 'utf8');
const panels = readFileSync(new URL('../components/MapCommandPanels.tsx', import.meta.url), 'utf8');

test('map command surface places zone monitor and inspector around the live map', () => {
  assert.match(mapCanvas, /<MapCommandPanels\s+side="zone"/);
  assert.match(mapCanvas, /<MapCommandPanels\s+side="inspector"/);
  assert.match(mapCanvas, /data-testid="full-screen-map"/);
  assert.match(mapCanvas, /className="flex h-full min-h-0 min-w-0"/);
});

test('command panels receive the exact live source, workspace and selection state', () => {
  for (const prop of [
    'events={events}',
    'forecasts={forecasts}',
    'signals={globalSignals}',
    'sourceStatus={sourceStatus}',
    'selectedItem={selectedItem}',
    'onSelectItem={onSelectItem}',
  ]) assert.ok(mapCanvas.includes(prop), 'missing map panel binding: ' + prop);
  assert.match(workspace, /sourceStatus=\{senseSourceStatus\}/);
});

test('zone monitor reports observed counts and feed state rather than invented risk scores', () => {
  assert.match(panels, /signals\.length/);
  assert.match(panels, /events\.length/);
  assert.match(panels, /forecasts\.length/);
  assert.match(panels, /sourceStatus\?\.\[row\.statusKey\]/);
  assert.match(panels, /status === 'cached'/);
  assert.match(panels, /status === 'unavailable'/);
  assert.doesNotMatch(panels, /fear index|global fear score|risk score/i);
});

test('selected signal inspector preserves source provenance and source-provided severity', () => {
  assert.match(panels, /selectedSignal\.source/);
  assert.match(panels, /selectedSignal\.severityLabel/);
  assert.match(panels, /selectedSignal\.lat\.toFixed/);
  assert.match(panels, /selectedSignal\.url/);
  assert.match(panels, /rel="noreferrer"/);
});

test('forecast inspector explicitly marks model weights as uncalibrated heuristics', () => {
  assert.match(panels, /not a calibrated probability/);
  assert.match(panels, /استدلالي فقط · ليس احتمالًا معايرًا/);
  assert.match(panels, /heuristique uniquement · probabilité non calibrée/i);
});

test('command panels support all existing application locales and responsive desktop rails', () => {
  for (const locale of ['en:', 'ar:', 'fr:', 'id:', 'vi:']) assert.ok(panels.includes(locale));
  assert.match(panels, /hidden lg:flex/);
});
