import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const engine = readFileSync(new URL('../lib/trajectory-engine.ts', import.meta.url), 'utf8');
const panel = readFileSync(new URL('../components/ObservatoryAnalyticsPanel.tsx', import.meta.url), 'utf8');
const docs = readFileSync(new URL('../docs/SCENARIO_EVIDENCE_AND_UNCERTAINTY.md', import.meta.url), 'utf8');

test('scenario weights include documented and plausible evidence only', () => {
  assert.match(engine, /epistemicTier !== 'documented' && ev\.epistemicTier !== 'plausible'/);
  assert.match(engine, /excludedNonEmpiricalEventCount/);
  assert.match(engine, /evidenceBackedEventCount/);
  assert.match(engine, /isCalibrated: false/);
});

test('Observatory labels percentages as heuristic model weights and exposes inclusion counts', () => {
  for (const locale of ['en', 'ar', 'fr', 'id', 'vi']) {
    const sectionStart = panel.indexOf('  ' + locale + ': {');
    assert.ok(sectionStart >= 0);
    const sectionEnd = panel.indexOf('\n  },', sectionStart);
    const section = panel.slice(sectionStart, sectionEnd);
    assert.match(section, /evidenceNote:/);
  }
  assert.match(panel, /Scenario model weights/);
  assert.match(panel, /copy\.evidenceNote/);
  assert.match(panel, /excludedNonEmpiricalEventCount/);
});

test('symbolic and scenario-index limitations are documented explicitly', () => {
  assert.match(docs, /not calibrated forecasts/i);
  assert.match(docs, /QAnon marker clusters/i);
  assert.match(docs, /Sahara map interpretations/i);
  assert.match(docs, /Economist-cover symbolism/i);
  assert.match(docs, /documented/);
  assert.match(docs, /plausible/);
  assert.match(docs, /symbolic/);
});
