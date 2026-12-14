import test from 'node:test';
import assert from 'node:assert/strict';
import {
  isProtectedPathname,
  safeAccountNextPath,
} from '../lib/supabase/protected-paths.mjs';

test('only the account area is protected', () => {
  assert.equal(isProtectedPathname('/account'), true);
  assert.equal(isProtectedPathname('/account/'), true);
  assert.equal(isProtectedPathname('/account/security'), true);

  assert.equal(isProtectedPathname('/'), false);
  assert.equal(isProtectedPathname('/portals/research'), false);
  assert.equal(isProtectedPathname('/api/health'), false);
  assert.equal(isProtectedPathname('/auth/login'), false);
});

test('keeps safe account destinations and query strings', () => {
  assert.equal(
    safeAccountNextPath('/account?tab=security#sessions'),
    '/account?tab=security#sessions',
  );
  assert.equal(
    safeAccountNextPath('/account/security'),
    '/account/security',
  );
});

test('rejects open redirects and non-account destinations', () => {
  for (const value of [
    'https://evil.example',
    '//evil.example/path',
    '/\\\\evil.example',
    '/auth/login',
    '/',
    '',
    null,
    undefined,
    '/account\nLocation: https://evil.example',
  ]) {
    assert.equal(safeAccountNextPath(value), '/account');
  }
});

test('rejects oversized redirect values', () => {
  assert.equal(safeAccountNextPath('/account?x=' + 'a'.repeat(2050)), '/account');
});
