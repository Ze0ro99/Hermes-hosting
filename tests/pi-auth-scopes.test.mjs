import test from 'node:test';
import assert from 'node:assert/strict';
import { getPiAuthScopes } from '../lib/pi-auth-scopes.mjs';

test('Mainnet authentication always requests username only', () => {
  assert.deepEqual(getPiAuthScopes(false), ['username']);
  assert.deepEqual(getPiAuthScopes(true), ['username']);
  assert.deepEqual(getPiAuthScopes(), ['username']);
});
