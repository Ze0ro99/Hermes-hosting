import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { shouldRefreshServiceStatus } from '../lib/service-status-polling.mjs';

test('service health polling runs only while the page is visible and idle', () => {
  assert.equal(shouldRefreshServiceStatus('visible', false), true);
  assert.equal(shouldRefreshServiceStatus('hidden', false), false);
  assert.equal(shouldRefreshServiceStatus('prerender', false), false);
  assert.equal(shouldRefreshServiceStatus('visible', true), false);
});

test('service status panel refreshes on visibility return and cleans up its listener', () => {
  const component = readFileSync(new URL('../components/ServiceStatusPanel.tsx', import.meta.url), 'utf8');

  assert.match(component, /shouldRefreshServiceStatus\(document\.visibilityState, refreshingRef\.current\)/);
  assert.match(component, /document\.addEventListener\('visibilitychange', refreshWhenVisible\)/);
  assert.match(component, /document\.removeEventListener\('visibilitychange', refreshWhenVisible\)/);
  assert.match(component, /refreshingRef\.current = false/);
});
