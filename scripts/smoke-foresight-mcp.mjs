import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

export const DEFAULT_MCP_ENDPOINT = 'https://foresight-paths-mainnet.vercel.app/api/mcp';
export const MCP_PROTOCOL_VERSION = '2025-11-25';
export const MCP_SERVER_NAME = 'foresight-paths-mainnet';

export const REQUIRED_READ_ONLY_TOOLS = Object.freeze([
  'get_4d_observatory_snapshot',
  'get_global_news',
  'get_active_hazards',
  'get_risk_assessments',
  'get_scenario_forecasts',
  'get_source_status',
  'get_pi_mainnet_fee_quote',
  'get_agent_catalog_drafts',
  'get_read_only_agent_templates',
]);

export function normalizeMcpEndpoint(value = DEFAULT_MCP_ENDPOINT) {
  if (typeof value !== 'string' || value.length > 512) {
    throw new Error('FORESIGHT_MCP_URL must be a valid HTTPS endpoint.');
  }

  let url;
  try {
    url = new URL(value);
  } catch {
    throw new Error('FORESIGHT_MCP_URL must be a valid HTTPS endpoint.');
  }

  if (
    url.protocol !== 'https:' ||
    url.hostname !== 'foresight-paths-mainnet.vercel.app' ||
    url.port ||
    url.username ||
    url.password ||
    url.pathname !== '/api/mcp' ||
    url.search ||
    url.hash
  ) {
    throw new Error('FORESIGHT_MCP_URL must use the canonical read-only Foresight MCP endpoint.');
  }

  return url.toString();
}

function requireJsonRpcResult(payload, label) {
  if (!payload || typeof payload !== 'object' || payload.jsonrpc !== '2.0' || payload.error) {
    throw new Error(label + ' returned an invalid JSON-RPC response.');
  }
  if (!Object.hasOwn(payload, 'result')) {
    throw new Error(label + ' response is missing its result.');
  }
  return payload.result;
}

async function postJson(fetchImpl, endpoint, body, protocolVersion) {
  const headers = {
    Accept: 'application/json, text/event-stream',
    'Content-Type': 'application/json',
  };
  if (protocolVersion) headers['Mcp-Protocol-Version'] = protocolVersion;

  return fetchImpl(endpoint, {
    method: 'POST',
    headers,
    body: JSON.stringify(body),
    cache: 'no-store',
    signal: AbortSignal.timeout(12_000),
  });
}

async function readJsonResponse(response, label) {
  if (!response || response.status !== 200 || !response.ok) {
    throw new Error(label + ' did not return HTTP 200.');
  }
  const contentType = response.headers?.get?.('content-type') || '';
  if (!contentType.toLowerCase().includes('application/json')) {
    throw new Error(label + ' did not return an application/json response.');
  }
  try {
    return await response.json();
  } catch {
    throw new Error(label + ' returned invalid JSON.');
  }
}

export async function runMcpSmoke({
  endpoint = DEFAULT_MCP_ENDPOINT,
  fetchImpl = globalThis.fetch,
} = {}) {
  const target = normalizeMcpEndpoint(endpoint);
  if (typeof fetchImpl !== 'function') throw new Error('A Fetch-compatible implementation is required.');

  const initializeResponse = await postJson(fetchImpl, target, {
    jsonrpc: '2.0',
    id: 'foresight-smoke-initialize',
    method: 'initialize',
    params: {
      protocolVersion: MCP_PROTOCOL_VERSION,
      capabilities: {},
      clientInfo: { name: 'foresight-mcp-production-smoke', version: '1.0.0' },
    },
  });
  const initializePayload = await readJsonResponse(initializeResponse, 'MCP initialize');
  const initializeResult = requireJsonRpcResult(initializePayload, 'MCP initialize');
  if (
    initializeResult.protocolVersion !== MCP_PROTOCOL_VERSION ||
    initializeResult.serverInfo?.name !== MCP_SERVER_NAME
  ) {
    throw new Error('MCP initialize returned an unexpected protocol version or server identity.');
  }

  const notificationResponse = await postJson(fetchImpl, target, {
    jsonrpc: '2.0',
    method: 'notifications/initialized',
  }, MCP_PROTOCOL_VERSION);
  if (!notificationResponse || notificationResponse.status !== 202) {
    throw new Error('MCP initialized notification did not return HTTP 202.');
  }

  const pingResponse = await postJson(fetchImpl, target, {
    jsonrpc: '2.0',
    id: 'foresight-smoke-ping',
    method: 'ping',
  }, MCP_PROTOCOL_VERSION);
  const pingPayload = await readJsonResponse(pingResponse, 'MCP ping');
  requireJsonRpcResult(pingPayload, 'MCP ping');

  const listResponse = await postJson(fetchImpl, target, {
    jsonrpc: '2.0',
    id: 'foresight-smoke-tools',
    method: 'tools/list',
  }, MCP_PROTOCOL_VERSION);
  const listPayload = await readJsonResponse(listResponse, 'MCP tools/list');
  const listResult = requireJsonRpcResult(listPayload, 'MCP tools/list');
  const tools = listResult.tools;
  if (!Array.isArray(tools)) throw new Error('MCP tools/list did not return a tools array.');

  const names = tools.map((tool) => tool?.name);
  if (
    names.length !== REQUIRED_READ_ONLY_TOOLS.length ||
    new Set(names).size !== REQUIRED_READ_ONLY_TOOLS.length ||
    REQUIRED_READ_ONLY_TOOLS.some((name) => !names.includes(name))
  ) {
    throw new Error('MCP tool catalogue differs from the expected nine-tool read-only allowlist.');
  }
  if (tools.some((tool) =>
    tool?.annotations?.readOnlyHint !== true ||
    tool?.annotations?.destructiveHint !== false
  )) {
    throw new Error('MCP advertised a tool without the required read-only safety annotations.');
  }

  const sourceStatusResponse = await postJson(fetchImpl, target, {
    jsonrpc: '2.0',
    id: 'foresight-smoke-source-status',
    method: 'tools/call',
    params: {
      name: 'get_source_status',
      arguments: { limit: 1 },
    },
  }, MCP_PROTOCOL_VERSION);
  const sourceStatusPayload = await readJsonResponse(sourceStatusResponse, 'MCP source-status tool');
  const sourceStatusResult = requireJsonRpcResult(sourceStatusPayload, 'MCP source-status tool');
  if (sourceStatusResult.isError === true) {
    throw new Error('MCP source-status tool returned an application error.');
  }
  const content = sourceStatusResult.structuredContent;
  const data = content?.data;
  if (!content || content.ok !== true || !data || !Array.isArray(data.records)) {
    throw new Error('MCP source-status tool returned an unexpected data shape.');
  }

  const snapshotResponse = await postJson(fetchImpl, target, {
    jsonrpc: '2.0',
    id: 'foresight-smoke-4d-snapshot',
    method: 'tools/call',
    params: { name: 'get_4d_observatory_snapshot', arguments: {} },
  }, MCP_PROTOCOL_VERSION);
  const snapshotPayload = await readJsonResponse(snapshotResponse, 'MCP 4D observatory tool');
  const snapshotResult = requireJsonRpcResult(snapshotPayload, 'MCP 4D observatory tool');
  const snapshot = snapshotResult.structuredContent?.data;
  if (
    snapshotResult.isError === true ||
    snapshot?.schema !== 'foresight.neural4d.snapshot.v1' ||
    snapshot?.safety?.walletSigning !== false ||
    snapshot?.hermes?.availableToPublicMcp !== false
  ) {
    throw new Error('MCP 4D observatory tool returned an unexpected or unsafe snapshot.');
  }

  const piMainnet = snapshot?.piMainnet;
  const latestLedgerSequence = Number(piMainnet?.latestLedgerSequence);
  const totalResources = Number(piMainnet?.totalResources);
  if (
    !Number.isSafeInteger(latestLedgerSequence) ||
    latestLedgerSequence <= 0 ||
    !Number.isSafeInteger(totalResources) ||
    totalResources <= 0 ||
    !Array.isArray(piMainnet?.indexerResources) ||
    piMainnet.indexerResources.length !== totalResources ||
    piMainnet.indexerResources.some((resource) =>
      !resource ||
      typeof resource.resource !== 'string' ||
      resource.resource.trim().length === 0 ||
      typeof resource.status !== 'string' ||
      resource.status.trim().length === 0
    )
  ) {
    throw new Error('MCP 4D observatory core Pi ledger/indexer data is empty or malformed.');
  }

  const requiredIndexerResources = ['operations', 'transactions'];
  const indexerResourceNames = piMainnet.indexerResources.map((resource) => resource.resource.trim());
  if (
    new Set(indexerResourceNames).size !== indexerResourceNames.length ||
    !requiredIndexerResources.every((resource) => indexerResourceNames.includes(resource))
  ) {
    throw new Error('MCP 4D observatory is missing a required core Pi indexer resource or contains duplicates.');
  }

  const availabilityKeys = ['ledger', 'activityWindows', 'indexerStatus', 'sourceRegistry'];
  const availability = snapshot?.availability;
  if (
    !availability ||
    availabilityKeys.some((key) => !['available', 'temporarily_unavailable', 'deferred'].includes(availability[key]))
  ) {
    throw new Error('MCP 4D observatory tool omitted its per-source availability status.');
  }
  if (availability.ledger !== 'available' || availability.indexerStatus !== 'available') {
    throw new Error('MCP 4D observatory core Pi ledger/indexer data is unavailable.');
  }
  const degraded = availabilityKeys.some((key) => availability[key] !== 'available');
  if (snapshot.partial !== degraded) {
    throw new Error('MCP 4D observatory partial flag does not match source availability.');
  }

  return {
    ok: true,
    endpoint: new URL(target).origin + new URL(target).pathname,
    protocolVersion: initializeResult.protocolVersion,
    server: initializeResult.serverInfo.name,
    toolCount: tools.length,
    observatorySnapshotSchema: snapshot.schema,
    piMainnetStatus: snapshot.piMainnet?.status || 'unavailable',
    availability,
    degraded,
    sourceStatusRecords: data.records.length,
    checkedAt: new Date().toISOString(),
  };
}

const invokedPath = process.argv[1] ? resolve(process.argv[1]) : '';
if (invokedPath && fileURLToPath(import.meta.url) === invokedPath) {
  runMcpSmoke({ endpoint: process.env.FORESIGHT_MCP_URL || DEFAULT_MCP_ENDPOINT })
    .then((result) => {
      process.stdout.write('Foresight MCP production smoke: PASS\n');
      process.stdout.write(JSON.stringify(result) + '\n');
    })
    .catch((error) => {
      process.stderr.write('Foresight MCP production smoke: FAIL\n');
      process.stderr.write((error instanceof Error ? error.message : 'Unknown smoke-test failure') + '\n');
      process.exitCode = 1;
    });
}
