import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const component = await readFile(new URL('../components/ObsidianCanvasWorkbench.tsx', import.meta.url), 'utf8');
const page = await readFile(new URL('../app/obsidian-canvas/page.tsx', import.meta.url), 'utf8');

test('Obsidian Canvas workbench route is wired to a client-only component', () => {
  assert.match(page, /ObsidianCanvasWorkbench/);
  assert.match(component, /^'use client';/);
});

test('Canvas import is size-capped and only accepts local file selection', () => {
  assert.ok(component.includes('file.size > 1024 * 1024'));
  assert.ok(component.includes('file.text()'));
  assert.ok(component.includes('accept=".canvas,.json,application/json"'));
  assert.doesNotMatch(component, /fetch\s*\(/);
  assert.doesNotMatch(component, /XMLHttpRequest/);
});

test('Canvas preview validates node IDs, geometry, URLs, vault paths and edge endpoints', () => {
  for (const expected of ['duplicate id', 'must be an integer', 'unsafe link URL', 'unsafe relative vault path', 'missing node']) {
    assert.ok(component.includes(expected), `expected validator to guard: ${expected}`);
  }
});

test('Canvas export serializes only validated local document and discloses no execution or cloud sync', () => {
  assert.ok(component.includes('validateCanvas(doc)'));
  assert.ok(component.includes('JSON.stringify(doc, null, 2)'));
  assert.ok(component.includes('does not execute code, invoke agents, sync a vault'));
  assert.ok(component.includes('No upload was made'));
});
