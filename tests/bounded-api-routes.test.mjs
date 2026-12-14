import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const read = (path) => readFile(new URL(path, import.meta.url), 'utf8');

test('Pi verification route bounds identity requests and rejects financial actions', async () => {
  const route = await read('../app/api/pi/verify/route.ts');
  assert.match(route, /readBoundedJsonObject\(request, MAX_AUTH_BODY_BYTES\)/);
  assert.match(route, /action !== 'auth_me'/);
  assert.match(route, /const backendReadiness = await getMainnetReleaseReadinessSnapshot\(\)/);
  assert.match(route, /const paymentsEnabled = readiness\.paymentsEnabled && backendReadiness\.subscriptionLedgerReady/);
  assert.match(route, /paymentsEnabled,/);
  assert.match(route, /signingEnabled: false/);
  assert.match(route, /transfersEnabled: false/);
  assert.match(route, /status: 'financial_operations_disabled'/);
  assert.match(route, /\}, 403\);/);
  assert.doesNotMatch(route, /req\.json\(\)/);
});

test('MCP endpoint bounds and validates JSON-RPC before handling a method', async () => {
  const route = await read('../app/api/x402/mcp/route.ts');
  assert.match(route, /readBoundedJsonObject\(req, 4096\)/);
  assert.match(route, /body\.jsonrpc !== '2\.0'/);
  assert.match(route, /Number\.isFinite\(body\.id\)/);
  assert.match(route, /Paid tool execution is disabled/);
  assert.doesNotMatch(route, /req\.json\(\)/);
});

test('MCP tool calls remain fail-closed with no settlement or external execution', async () => {
  const route = await read('../app/api/x402/mcp/route.ts');
  const callStart = route.indexOf("if (body.method === 'tools/call')");
  assert.ok(callStart >= 0);
  const callBlock = route.slice(callStart, route.indexOf('\n  }', callStart) + 4);
  assert.match(callBlock, /status: 503/);
  assert.match(callBlock, /settlement: 'not_implemented'/);
});

test('public health route exposes service states without environment or credential details', async () => {
  const route = await read('../app/api/health/route.ts');
  assert.match(route, /getMainnetReleaseReadinessSnapshot/);
  assert.match(route, /mainnet_u2a_payment_recorded/);
  assert.match(route, /manual_monthly_pass_with_completed_record/);
  assert.match(route, /u2aUserWalletSignature: paymentsReady \? 'required_at_checkout' : 'unavailable'/);
  assert.match(route, /a2u: 'disabled'/);
  assert.match(route, /signing: 'disabled'/);
  assert.match(route, /signingScope: 'server_side_a2u_only'/);
  assert.match(route, /transfers: 'disabled'/);
  assert.match(route, /Pioneer to authorize and sign in Pi Wallet/);
  assert.match(route, /x402Settlement: 'disabled'/);
  assert.doesNotMatch(route, /missingRequirements|supabaseServerKeyKind|PI_APP_SESSION_SECRET|PI_APP_VALIDATION_KEY/);
});

test('intelligence overview keeps upstream reads bounded and independent of the Next Data Cache', async () => {
  const route = await read('../app/api/intelligence/overview/route.ts');
  assert.match(route, /export const dynamic = 'force-dynamic'/);
  assert.match(route, /export const maxDuration = 15/);
  assert.match(route, /cache: 'no-store'/);
  assert.match(route, /AbortSignal\.timeout\(UPSTREAM_TIMEOUT_MS\)/);
  assert.match(route, /const UPSTREAM_TIMEOUT_MS = 3500/);
  assert.match(route, /const TABLE_DEADLINE_MS = 4500/);
  assert.match(route, /function withTimeout/);
  assert.match(route, /Promise\.allSettled/);
  assert.match(route, /s-maxage=60, stale-while-revalidate=120/);
});
