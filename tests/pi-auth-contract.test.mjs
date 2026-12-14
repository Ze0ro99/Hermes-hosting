import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const read = (path) => readFile(new URL(path, import.meta.url), 'utf8');

test('loads official Pi SDK before application hydration with a request nonce', async () => {
  const layout = await read('../app/layout.tsx');
  assert.match(layout, /https:\/\/sdk\.minepi\.com\/pi-sdk\.js/);
  assert.match(layout, /strategy="beforeInteractive"/);
  assert.match(layout, /nonce=\{nonce\}/);
  assert.doesNotMatch(layout, /next\/font\/google/);
});

test('awaits Pi SDK v2 initialization explicitly outside Sandbox', async () => {
  const sdk = await read('../lib/pi-sdk-client.ts');
  assert.match(sdk, /await initialization/);
  assert.match(sdk, /init\(\{ version: '2\.0', sandbox: false \}\)/);
  assert.match(sdk, /sandbox: false/);
});

test('App Studio sign-in requests username only and submits only the access token', async () => {
  const login = await read('../components/PiAppStudioSignIn.tsx');
  assert.match(login, /authenticate\(\s*\[\s*'username'\s*\]/);
  assert.match(login, /body: JSON\.stringify\(\{ accessToken: auth\.accessToken \}\)/);
  assert.doesNotMatch(login, /auth\.user\??\.(uid|username)/);
});

test('App Studio route verifies the access token server-side and does not trust client identity', async () => {
  const route = await read('../app/api/pi/auth/route.ts');
  assert.match(route, /exchangePiAccessToken\(body\.accessToken\)/);
  assert.match(route, /user: verified\.user/);
  assert.doesNotMatch(route, /body\.uid|body\.username/);
});

test('Pi verify route allows identity-only auth_me and rejects all financial actions', async () => {
  const route = await read('../app/api/pi/verify/route.ts');
  assert.match(route, /action !== 'auth_me'/);
  assert.match(route, /https:\/\/api\.minepi\.com\/v2\/me/);
  assert.match(route, /Authorization: 'Bearer ' \+ token/);
  assert.match(route, /const backendReadiness = await getMainnetReleaseReadinessSnapshot\(\)/);
  assert.match(route, /const paymentsEnabled = readiness\.paymentsEnabled && backendReadiness\.subscriptionLedgerReady/);
  assert.match(route, /paymentsEnabled,/);
  assert.match(route, /signingEnabled: false/);
  assert.match(route, /transfersEnabled: false/);
  assert.match(route, /status: 'financial_operations_disabled'/);
  assert.match(route, /\}, 403\);/);
  assert.doesNotMatch(route, /\/payments\/.*\/(approve|complete)/);
});

test('protocol gateway initializes Pi SDK before requesting username-only authentication', async () => {
  const protocol = await read('../components/ProtocolGatewayView.tsx');
  assert.match(protocol, /initializePiSdk\(/);
  assert.match(protocol, /await initializePiSdk\(\)/);
  assert.match(protocol, /authenticate\(\s*\[\s*'username'\s*\]/);
});

test('Pi App Studio sessions use encrypted HttpOnly cookies', async () => {
  const route = await read('../app/api/pi/auth/route.ts');
  const session = await read('../lib/pi-appstudio-session.mjs');
  assert.match(route, /httpOnly:\s*true/);
  assert.match(route, /secure:\s*true/);
  assert.match(route, /sameSite:\s*'none'/);
  assert.match(session, /aes-256-gcm/);
});

test('public Pi verification status does not disclose secret names or key formats', async () => {
  const route = await read('../app/api/pi/verify/route.ts');
  assert.doesNotMatch(route, /missingRequirements|appSessionSecretConfigured|appValidationKeyConfigured|supabaseServerKeyKind/);
});
