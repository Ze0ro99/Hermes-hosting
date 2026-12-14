import test from 'node:test';
import assert from 'node:assert/strict';
import { isCreatorRightsRegistryReady } from '../lib/creator-rights-readiness.mjs';

const env = {
  SUPABASE_URL: 'https://example-project.supabase.co',
  SUPABASE_SECRET_KEY: 'sb_secret_test_key_for_readiness_only',
};

test('creator registry readiness checks all three empty table projections', async () => {
  const requested = [];
  const ready = await isCreatorRightsRegistryReady(env, async (url, options) => {
    requested.push({ url, options });
    return { ok: true, status: 200 };
  });

  assert.equal(ready, true);
  assert.equal(requested.length, 3);
  assert.deepEqual(
    requested.map((item) => new URL(item.url).pathname.split('/').at(-1)).sort(),
    ['creator_asset_audit', 'creator_asset_ownership', 'creator_asset_permissions'].sort(),
  );
  assert.ok(requested.every((item) => new URL(item.url).searchParams.get('limit') === '0'));
  assert.ok(requested.every((item) => item.options.method === 'GET'));
  assert.ok(requested.every((item) => item.options.cache === 'no-store'));
});

test('creator registry readiness fails closed when a required table is unavailable', async () => {
  let count = 0;
  const ready = await isCreatorRightsRegistryReady(env, async () => {
    count += 1;
    return { ok: count !== 2, status: count === 2 ? 404 : 200 };
  });
  assert.equal(ready, false);
  assert.equal(count, 3);
});

test('creator registry readiness rejects absent or publishable-only server credentials', async () => {
  let calls = 0;
  const fetchImpl = async () => {
    calls += 1;
    return { ok: true };
  };

  assert.equal(await isCreatorRightsRegistryReady({ SUPABASE_URL: env.SUPABASE_URL }, fetchImpl), false);
  assert.equal(await isCreatorRightsRegistryReady({
    SUPABASE_URL: env.SUPABASE_URL,
    SUPABASE_SECRET_KEY: 'sb_publishable_test_key',
  }, fetchImpl), false);
  assert.equal(calls, 0);
});

test('creator registry readiness fails closed on network errors', async () => {
  const ready = await isCreatorRightsRegistryReady(env, async () => {
    throw new Error('network unavailable');
  });
  assert.equal(ready, false);
});
