import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const source = readFileSync(new URL('../components/VisualPathBuilder.tsx', import.meta.url), 'utf8');
const portal = readFileSync(new URL('../components/AgentContractStudioPortal.tsx', import.meta.url), 'utf8');

test('visual path builder is mounted in the contract studio portal', () => {
  assert.match(portal, /import VisualPathBuilder from '\.\/VisualPathBuilder'/);
  assert.match(portal, /<VisualPathBuilder locale=\{locale\} \/>/);
});

test('path builder supports all current locales and the five evidence workflow stages', () => {
  for (const locale of ['en', 'ar', 'fr', 'id', 'vi']) {
    assert.match(source, new RegExp('^  ' + locale + ': \\{', 'm'));
  }
  for (const kind of ['source', 'verify', 'classify', 'assess', 'respond']) {
    assert.match(source, new RegExp("'" + kind + "'"));
  }
  assert.match(source, /Documented, Plausible, Disputed, Speculative, or Symbolic/);
});

test('drafts are locally saved per locale, bounded, editable and reorderable', () => {
  assert.match(source, /localStorage\.getItem/);
  assert.match(source, /localStorage\.setItem/);
  assert.match(source, /STORAGE_PREFIX \+ locale/);
  assert.match(source, /value\.length > 12/);
  assert.match(source, /Maximum 12 steps/);
  assert.match(source, /moveStep/);
  assert.match(source, /updateStep/);
  assert.match(source, /Remove step/);
});

test('export marks the path as a draft and never as executable', () => {
  assert.match(source, /kind: 'foresight-path-draft'/);
  assert.match(source, /executionEnabled: false/);
  assert.match(source, /Export JSON/);
  assert.match(source, /application\/json/);
  assert.match(source, /does not execute agents/);
  assert.match(source, /no offensive actions/i);
});
