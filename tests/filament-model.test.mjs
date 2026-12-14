import test from 'node:test';
import assert from 'node:assert/strict';
import {
  MAX_NEURAL_FILAMENTS,
  normalizedRisk,
  scenarioFilamentCount,
  sourceFilamentCount,
} from '../lib/obsidian/filament-model.mjs';

test('source filaments require a live or cached source with records', () => {
  assert.equal(sourceFilamentCount(6, 'live'), 3);
  assert.equal(sourceFilamentCount(6, 'cached'), 3);
  assert.equal(sourceFilamentCount(6, 'registered'), 0);
  assert.equal(sourceFilamentCount(6, 'unavailable'), 0);
  assert.equal(sourceFilamentCount(0, 'live'), 0);
  assert.equal(sourceFilamentCount(-2, 'live'), 0);
  assert.equal(sourceFilamentCount(Number.NaN, 'live'), 0);
});

test('source filament count scales logarithmically and is capped', () => {
  assert.equal(sourceFilamentCount(1, 'live'), 2);
  assert.equal(sourceFilamentCount(7, 'live'), 3);
  assert.equal(sourceFilamentCount(1_000_000, 'live'), 6);
});

test('scenario filaments do not invent paths for missing or zero projections', () => {
  assert.equal(scenarioFilamentCount(null), 0);
  assert.equal(scenarioFilamentCount(Number.NaN), 0);
  assert.equal(scenarioFilamentCount(-1), 0);
  assert.equal(scenarioFilamentCount(0), 0);
  assert.equal(scenarioFilamentCount(35), 3);
  assert.equal(scenarioFilamentCount(44.8), 4);
  assert.equal(scenarioFilamentCount(100), 8);
  assert.equal(scenarioFilamentCount(500), 8);
});

test('risk stays normalized to the project 0–1 scale', () => {
  assert.equal(normalizedRisk(0.448), 0.448);
  assert.equal(normalizedRisk(44.8), 1);
  assert.equal(normalizedRisk(-4), 0);
  assert.equal(normalizedRisk(Number.NaN), 0);
  assert.equal(MAX_NEURAL_FILAMENTS, 72);
});
