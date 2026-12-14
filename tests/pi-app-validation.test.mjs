import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

test('Mainnet Pi validation endpoint serves only the registered server-side key', async () => {
  const route = await readFile(new URL('../app/validation-key.txt/route.ts', import.meta.url), 'utf8');
  assert.match(route, /process\.env\.PI_APP_VALIDATION_KEY/);
  assert.match(route, /status: 404/);
  assert.match(route, /Content-Type[\s\S]*text\/plain/);
  assert.doesNotMatch(route, /piappstudio-|testnet/i);
});
