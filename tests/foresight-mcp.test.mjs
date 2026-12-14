import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import {
  FORESIGHT_MCP_PROTOCOL_VERSION,
  FORESIGHT_MCP_SUPPORTED_PROTOCOL_VERSIONS,
  FORESIGHT_MCP_SERVER_INFO,
  FORESIGHT_MCP_TOOLS,
  createMcpJsonRpcError,
  createMcpRateLimiter,
  isValidJsonRpcId,
  isValidJsonRpcMessage,
  normalizeForesightMcpArguments,
} from '../lib/foresight-mcp.mjs';

test('Foresight MCP publishes only explicitly read-only tools', () => {
  assert.equal(FORESIGHT_MCP_PROTOCOL_VERSION, '2025-11-25');
  assert.equal(FORESIGHT_MCP_SERVER_INFO.name, 'foresight-paths-mainnet');
  assert.equal(FORESIGHT_MCP_SERVER_INFO.version, '2.0.0');
  assert.deepEqual(
    FORESIGHT_MCP_TOOLS.map((tool) => tool.name),
    ['get_4d_observatory_snapshot', 'get_global_news', 'get_active_hazards', 'get_risk_assessments', 'get_scenario_forecasts', 'get_source_status', 'get_pi_mainnet_fee_quote', 'get_agent_catalog_drafts', 'get_read_only_agent_templates'],
  );
  for (const tool of FORESIGHT_MCP_TOOLS) {
    assert.equal(tool.annotations.readOnlyHint, true);
    assert.equal(tool.annotations.destructiveHint, false);
    assert.equal(tool.inputSchema.additionalProperties, false);
  }
});

test('MCP argument normalization clamps limits and validates enumerated filters', () => {
  assert.deepEqual(normalizeForesightMcpArguments('get_global_news', { limit: 99, category: 'cyber' }), {
    ok: true,
    value: { limit: 30, category: 'cyber' },
  });
  assert.equal(normalizeForesightMcpArguments('get_global_news', { limit: 0 }).ok, false);
  assert.equal(normalizeForesightMcpArguments('get_global_news', { category: 'not-a-category' }).ok, false);
  assert.equal(normalizeForesightMcpArguments('get_active_hazards', { table: 'users' }).ok, false);
  assert.equal(normalizeForesightMcpArguments('get_risk_assessments', { evidenceClass: 'private' }).ok, false);
  assert.equal(normalizeForesightMcpArguments('unknown_tool', {}).ok, false);
  assert.deepEqual(normalizeForesightMcpArguments('get_4d_observatory_snapshot', {}), { ok: true, value: {} });
  assert.equal(normalizeForesightMcpArguments('get_4d_observatory_snapshot', { table: 'hermes_runtime_devices' }).ok, false);
  assert.deepEqual(normalizeForesightMcpArguments('get_agent_catalog_drafts', {
    limit: 99,
    catalogKind: 'smart_contract',
  }), {
    ok: true,
    value: { limit: 30, offset: 0, catalogKind: 'smart_contract' },
  });
  assert.equal(normalizeForesightMcpArguments('get_agent_catalog_drafts', {
    catalogKind: 'untrusted_table',
  }).ok, false);
  assert.equal(normalizeForesightMcpArguments('get_agent_catalog_drafts', {
    table: 'users',
  }).ok, false);
  assert.deepEqual(normalizeForesightMcpArguments('get_agent_catalog_drafts', {
    catalogKind: 'ai_agent',
    offset: 29999,
    limit: 30,
  }), {
    ok: true,
    value: { limit: 30, offset: 29999, catalogKind: 'ai_agent' },
  });
  assert.equal(normalizeForesightMcpArguments('get_agent_catalog_drafts', {
    offset: 30000,
  }).ok, false);
  assert.equal(normalizeForesightMcpArguments('get_agent_catalog_drafts', {
    offset: -1,
  }).ok, false);
  assert.deepEqual(normalizeForesightMcpArguments('get_pi_mainnet_fee_quote', { amountPi: '0.25', periods: 12 }), {
    ok: true,
    value: { amountPi: '0.25', periods: 12 },
  });
  assert.equal(normalizeForesightMcpArguments('get_pi_mainnet_fee_quote', { amountPi: '0' }).ok, false);
  assert.equal(normalizeForesightMcpArguments('get_pi_mainnet_fee_quote', { amountPi: '1.12345678' }).ok, false);
  assert.equal(normalizeForesightMcpArguments('get_pi_mainnet_fee_quote', { amountPi: '1', periods: 121 }).ok, false);
});

test('JSON-RPC ids reject objects, arrays, and non-finite numbers', () => {
  assert.equal(isValidJsonRpcId('request-1'), true);
  assert.equal(isValidJsonRpcId(1), true);
  assert.equal(isValidJsonRpcId(null), true);
  assert.equal(isValidJsonRpcId({}), false);
  assert.equal(isValidJsonRpcId([]), false);
  assert.equal(isValidJsonRpcId(Number.NaN), false);
  assert.equal(createMcpJsonRpcError(7, -32601, 'Method not found.').error.code, -32601);
});

test('MCP accepts initialized as a notification without an id and requires ids for requests', () => {
  assert.equal(isValidJsonRpcMessage({ jsonrpc: '2.0', method: 'notifications/initialized' }), true);
  assert.equal(isValidJsonRpcMessage({ jsonrpc: '2.0', method: 'notifications/initialized', id: 1 }), false);
  assert.equal(isValidJsonRpcMessage({ jsonrpc: '2.0', method: 'ping', id: 'ping-1' }), true);
  assert.equal(isValidJsonRpcMessage({ jsonrpc: '2.0', method: 'ping' }), false);
  assert.equal(isValidJsonRpcMessage({ jsonrpc: '2.0', method: 'tools/list', id: {} }), false);
  assert.equal(isValidJsonRpcMessage({ jsonrpc: '1.0', method: 'ping', id: 1 }), false);
  assert.equal(isValidJsonRpcMessage({ jsonrpc: '2.0' }), false);
});

test('MCP route uses method-aware JSON-RPC request and notification validation', async () => {
  const route = await readFile(new URL('../app/api/mcp/route.ts', import.meta.url), 'utf8');
  assert.match(route, /isValidJsonRpcMessage\(body\)/);
  assert.match(route, /status: 202/);
});

test('MCP category filters match the current Mainnet news catalogue', () => {
  assert.equal(normalizeForesightMcpArguments('get_global_news', { category: 'disasters' }).ok, false);
  assert.equal(normalizeForesightMcpArguments('get_global_news', { category: 'science' }).ok, true);
});

test('MCP server negotiates the current and previous supported protocol revisions', () => {
  assert.deepEqual(FORESIGHT_MCP_SUPPORTED_PROTOCOL_VERSIONS, ['2025-06-18', '2025-11-25']);
});

test('MCP rate limiter bounds repeated calls and resets after its window', () => {
  const consume = createMcpRateLimiter({ maxRequests: 2, windowMs: 1000, maxBuckets: 4 });
  assert.equal(consume('client-a', 1000).allowed, true);
  assert.equal(consume('client-a', 1001).allowed, true);
  assert.deepEqual(consume('client-a', 1002), { allowed: false, retryAfterSeconds: 1 });
  assert.equal(consume('client-a', 2001).allowed, true);
});

test('public MCP never exposes demo risk assessments or scenario snapshots', async () => {
  const route = await readFile(new URL('../app/api/mcp/route.ts', import.meta.url), 'utf8');
  assert.match(route, /get_risk_assessments/);
  assert.match(route, /get_scenario_forecasts/);
  assert.equal(route.split("is_demo: 'eq.false'").length - 1, 2);
});

test('MCP catalog is a bounded, paginated public-draft-only dataset', async () => {
  const route = await readFile(new URL('../app/api/mcp/route.ts', import.meta.url), 'utf8');
  const catalog = route.slice(route.indexOf('get_agent_catalog_drafts:'), route.indexOf('get_read_only_agent_templates:'));
  assert.match(catalog, /table: 'agent_catalog_templates'/);
  assert.match(catalog, /catalog_status: 'eq.available_draft'/);
  assert.match(catalog, /catalog_kind/);
  assert.match(catalog, /order: 'catalog_kind\.asc,ordinal\.asc'/);
  assert.match(catalog, /testnet_enabled,mainnet_enabled/);
  assert.match(route, /if \(offset > 0\) url\.searchParams\.set\('offset', String\(offset\)\)/);
  assert.match(route, /nextOffset: rows\.length === datasetArgs\.limit/);
  assert.doesNotMatch(catalog, /generated_spec|contract_source|prompt_blueprint/);
});

test('4D MCP snapshot is aggregate-only and keeps personal Hermes status private', async () => {
  const route = await readFile(new URL('../app/api/mcp/route.ts', import.meta.url), 'utf8');
  const snapshot = route.slice(route.indexOf("if (toolName === 'get_4d_observatory_snapshot')"), route.indexOf("const dataset = DATASETS"));
  assert.match(snapshot, /pi_chain_ledgers/);
  assert.doesNotMatch(snapshot, /readPublicDataset\('pi_chain_activity_windows'/);
  assert.match(snapshot, /activityWindows: 'deferred'/);
  assert.match(snapshot, /activityWindows: \[\]/);
  assert.match(snapshot, /pi_chain_indexer_status/);
  assert.match(snapshot, /Promise\.allSettled/);
  assert.match(snapshot, /availability/);
  assert.match(snapshot, /Number\.isSafeInteger\(ledgerSequence\) && ledgerSequence > 0/);
  assert.match(snapshot, /typeof row\?\.resource === 'string'/);
  assert.match(snapshot, /typeof row\?\.sync_status === 'string'/);
  assert.match(snapshot, /requiredIndexerResources = \['operations', 'transactions'\]/);
  assert.match(snapshot, /hasRequiredIndexerRows/);
  assert.match(snapshot, /resourceSyncAges\.every\(\(age\) => age !== null && age >= -30 && age <= 180\)/);
  assert.match(snapshot, /indexerSyncTimes\.at\(0\)/);
  assert.doesNotMatch(snapshot, /indexerSyncTimes\.at\(-1\)/);
  assert.match(snapshot, /ledgerResult\.status === 'fulfilled' && hasValidLedger/);
  assert.match(snapshot, /indexerResult\.status === 'fulfilled' && hasValidIndexerRows/);
  assert.doesNotMatch(snapshot, /pi_chain_network_overview/);
  assert.match(snapshot, /foresight\.neural4d\.snapshot\.v1/);
  assert.match(snapshot, /pairingStatus: 'private_to_authenticated_pioneer'/);
  assert.doesNotMatch(snapshot, /hermes_runtime_(devices|receipts|attestations)/);
  assert.doesNotMatch(snapshot, /from_account|to_account|source_account|owner_pi_uid/);
  assert.match(snapshot, /walletSigning: false/);
  assert.match(snapshot, /modelLocation: 'configured_by_device_operator'/);
});
