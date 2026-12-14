import test from 'node:test';
import assert from 'node:assert/strict';
import { exchangePiAccessToken, PI_PLATFORM_API_BASE } from '../lib/pi-appstudio-auth.mjs';

test('verifies Pi identity using the official Mainnet Platform API /me endpoint', async () => {
  let captured;
  const identity = await exchangePiAccessToken('pi-access-token-value', async (url, init) => {
    captured = { url, init };
    return new Response(JSON.stringify({ uid: 'trusted-pi-uid', username: 'trusted-pioneer', credentials: { scopes: ['username', 'payments'] } }), { status: 200 });
  });
  assert.equal(captured.url, `${PI_PLATFORM_API_BASE}/me`);
  assert.equal(captured.init.method, 'GET');
  assert.equal(captured.init.headers.Authorization, 'Bearer pi-access-token-value');
  assert.deepEqual(identity.user, { uid: 'trusted-pi-uid', username: 'trusted-pioneer' });
  assert.equal(identity.sessionToken, 'pi-access-token-value');
  assert.deepEqual(identity.scopes, ['username', 'payments']);
});

test('rejects invalid access tokens before making a request', async () => {
  let called = false;
  await assert.rejects(exchangePiAccessToken(' ', async () => { called = true; }), /valid Pi access token/);
  assert.equal(called, false);
});

test('rejects unauthorized Pi tokens', async () => {
  await assert.rejects(exchangePiAccessToken('token', async () => new Response('{}', { status: 401 })), /rejected the access token/);
});

test('rejects malformed identity responses', async () => {
  await assert.rejects(exchangePiAccessToken('token', async () => new Response(JSON.stringify({
    uid: 'some-id', username: '',
  }), { status: 200 })), /invalid identity/);
});

test('does not require or send the Pi Server API Key for user identity verification', async () => {
  let init;
  await exchangePiAccessToken('user-token', async (_url, request) => {
    init = request;
    return new Response(JSON.stringify({ uid: 'uid', username: 'pioneer' }), { status: 200 });
  });
  assert.deepEqual(Object.keys(init.headers), ['Authorization', 'Accept']);
});
