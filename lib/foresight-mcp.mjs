import { parsePiToStroops } from './pi-amounts.mjs';

export const FORESIGHT_MCP_PROTOCOL_VERSION = '2025-11-25';
export const FORESIGHT_MCP_SUPPORTED_PROTOCOL_VERSIONS = Object.freeze(['2025-06-18', '2025-11-25']);

export const FORESIGHT_MCP_SERVER_INFO = Object.freeze({
  name: 'foresight-paths-mainnet',
  version: '2.0.0',
});

const NEWS_CATEGORIES = Object.freeze([
  'conflict',
  'cyber',
  'economy',
  'other',
  'politics',
  'science',
]);

const EVIDENCE_CLASSES = Object.freeze([
  'documented',
  'plausible',
  'disputed',
  'speculative',
  'symbolic',
]);

const COMMON_LIMIT = {
  type: 'integer',
  minimum: 1,
  maximum: 30,
  description: 'Maximum number of public records to return (1–30).',
};

export const FORESIGHT_MCP_TOOLS = Object.freeze([
  {
    name: 'get_4d_observatory_snapshot',
    description: 'Read a versioned, aggregate-only Foresight 4D observatory snapshot: causal stages, source registry, Pi Mainnet ledger/indexer pulse and bounded activity windows. Browser-only heuristic indicators and private Hermes device status are intentionally not exposed.',
    inputSchema: { type: 'object', properties: {}, additionalProperties: false },
    annotations: { readOnlyHint: true, destructiveHint: false, openWorldHint: false },
  },
  {
    name: 'get_global_news',
    description: 'Read recent public global-news records with source and evidence metadata. This is observational data, not a verified incident report or operational recommendation.',
    inputSchema: {
      type: 'object',
      properties: {
        category: { type: 'string', enum: NEWS_CATEGORIES },
        limit: COMMON_LIMIT,
      },
      additionalProperties: false,
    },
    annotations: { readOnlyHint: true, destructiveHint: false, openWorldHint: false },
  },
  {
    name: 'get_active_hazards',
    description: 'Read recent active public hazard records and their map coordinates from the Mainnet public data catalogue.',
    inputSchema: {
      type: 'object',
      properties: { limit: COMMON_LIMIT },
      additionalProperties: false,
    },
    annotations: { readOnlyHint: true, destructiveHint: false, openWorldHint: false },
  },
  {
    name: 'get_risk_assessments',
    description: 'Read recent public risk-assessment summaries, confidence, and evidence classifications. Scores may be provisional or simulated and must not be treated as calibrated probabilities.',
    inputSchema: {
      type: 'object',
      properties: {
        evidenceClass: { type: 'string', enum: EVIDENCE_CLASSES },
        limit: COMMON_LIMIT,
      },
      additionalProperties: false,
    },
    annotations: { readOnlyHint: true, destructiveHint: false, openWorldHint: false },
  },
  {
    name: 'get_scenario_forecasts',
    description: 'Read published public scenario snapshots with horizon, probability, impact, and evidence labels. These are model-generated scenarios, not calibrated forecasts or guaranteed outcomes.',
    inputSchema: {
      type: 'object',
      properties: { limit: COMMON_LIMIT },
      additionalProperties: false,
    },
    annotations: { readOnlyHint: true, destructiveHint: false, openWorldHint: false },
  },
  {
    name: 'get_source_status',
    description: 'Read the public registry of enabled data sources and their last reported refresh status.',
    inputSchema: {
      type: 'object',
      properties: { limit: COMMON_LIMIT },
      additionalProperties: false,
    },
    annotations: { readOnlyHint: true, destructiveHint: false, openWorldHint: false },
  },
  {
    name: 'get_pi_mainnet_fee_quote',
    description: 'Create a read-only Pi Mainnet fee preview for a payment amount and optional monthly periods. Uses Horizon p95/p50/base fee data, separates the platform fee from the protocol fee, and never creates a payment. Soroban resource/storage costs are not included.',
    inputSchema: {
      type: 'object',
      properties: {
        amountPi: { type: 'string', minLength: 1, maxLength: 32, description: 'Positive Pi amount per payment, up to 7 decimal places.' },
        periods: { type: 'integer', minimum: 1, maximum: 120, default: 1, description: 'Illustrative number of monthly payments (1–120).' },
      },
      required: ['amountPi'],
      additionalProperties: false,
    },
    annotations: { readOnlyHint: true, destructiveHint: false, openWorldHint: true },
  },
  {
    name: 'get_agent_catalog_drafts',
    description: 'Read up to 30 public draft blueprints from the 30,000-item catalogue. Use offset to page through results; catalogKind optionally filters a family. Every result is non-executable: Testnet and Mainnet execution are disabled. This tool does not save, run, sign, deploy, or charge for a blueprint.',
    inputSchema: {
      type: 'object',
      properties: {
        catalogKind: {
          type: 'string',
          enum: ['smart_contract_agent', 'smart_contract', 'ai_agent'],
          description: 'Optional blueprint family filter.',
        },
        limit: COMMON_LIMIT,
        offset: { type: 'integer', minimum: 0, maximum: 29999, default: 0, description: 'Zero-based result offset for browsing the catalogue.' },
      },
      additionalProperties: false,
    },
    annotations: { readOnlyHint: true, destructiveHint: false, openWorldHint: false },
  },
  {
    name: 'get_read_only_agent_templates',
    description: 'Read approved Mainnet read-only agent templates and their declared safety notes. This does not create or execute an agent.',
    inputSchema: {
      type: 'object',
      properties: { limit: COMMON_LIMIT },
      additionalProperties: false,
    },
    annotations: { readOnlyHint: true, destructiveHint: false, openWorldHint: false },
  },
]);

const ARGUMENT_RULES = Object.freeze({
  get_global_news: { defaultLimit: 12, maxLimit: 30, optionalEnum: { category: NEWS_CATEGORIES } },
  get_active_hazards: { defaultLimit: 20, maxLimit: 30 },
  get_risk_assessments: { defaultLimit: 12, maxLimit: 20, optionalEnum: { evidenceClass: EVIDENCE_CLASSES } },
  get_source_status: { defaultLimit: 20, maxLimit: 30 },
  get_scenario_forecasts: { defaultLimit: 12, maxLimit: 20 },
  get_agent_catalog_drafts: { defaultLimit: 20, maxLimit: 30, maxOffset: 29999, optionalEnum: { catalogKind: ['smart_contract_agent', 'smart_contract', 'ai_agent'] } },
  get_read_only_agent_templates: { defaultLimit: 20, maxLimit: 30 },
});

export function normalizeForesightMcpArguments(toolName, input) {
  if (toolName === 'get_4d_observatory_snapshot') {
    const args = input === undefined ? {} : input;
    if (!args || typeof args !== 'object' || Array.isArray(args) || Object.keys(args).length) {
      return { ok: false, error: 'This snapshot tool does not accept arguments.' };
    }
    return { ok: true, value: {} };
  }
  if (toolName === 'get_pi_mainnet_fee_quote') {
    const args = input === undefined ? {} : input;
    if (!args || typeof args !== 'object' || Array.isArray(args)) {
      return { ok: false, error: 'Tool arguments must be a JSON object.' };
    }
    if (Object.keys(args).some((key) => !['amountPi', 'periods'].includes(key))) {
      return { ok: false, error: 'Unsupported tool argument.' };
    }
    if (typeof args.amountPi !== 'string' || args.amountPi.length > 32) {
      return { ok: false, error: 'amountPi must be a positive Pi amount string.' };
    }
    const amountStroops = parsePiToStroops(args.amountPi.trim());
    if (!amountStroops || BigInt(amountStroops) <= 0n) {
      return { ok: false, error: 'amountPi must be a positive amount with up to 7 decimal places.' };
    }
    const periods = args.periods === undefined ? 1 : args.periods;
    if (!Number.isInteger(periods) || periods < 1 || periods > 120) {
      return { ok: false, error: 'periods must be an integer from 1 to 120.' };
    }
    return { ok: true, value: { amountPi: args.amountPi.trim(), periods } };
  }
  const rule = ARGUMENT_RULES[toolName];
  if (!rule) return { ok: false, error: 'Unknown read-only tool.' };
  const args = input === undefined ? {} : input;
  if (!args || typeof args !== 'object' || Array.isArray(args)) {
    return { ok: false, error: 'Tool arguments must be a JSON object.' };
  }

  const allowedKeys = new Set(['limit', ...Object.keys(rule.optionalEnum || {}), ...(rule.maxOffset === undefined ? [] : ['offset'])]);
  if (Object.keys(args).some((key) => !allowedKeys.has(key))) {
    return { ok: false, error: 'Unsupported tool argument.' };
  }

  let limit = rule.defaultLimit;
  if (args.limit !== undefined) {
    if (!Number.isInteger(args.limit) || args.limit < 1) {
      return { ok: false, error: 'Limit must be a positive integer.' };
    }
    limit = Math.min(args.limit, rule.maxLimit);
  }

  const normalized = { limit };
  if (rule.maxOffset !== undefined) {
    const offset = args.offset === undefined ? 0 : args.offset;
    if (!Number.isInteger(offset) || offset < 0 || offset > rule.maxOffset) {
      return { ok: false, error: 'offset must be an integer from 0 to 29999.' };
    }
    normalized.offset = offset;
  }
  for (const [key, allowedValues] of Object.entries(rule.optionalEnum || {})) {
    if (args[key] === undefined) continue;
    if (typeof args[key] !== 'string' || !allowedValues.includes(args[key])) {
      return { ok: false, error: 'Unsupported filter value.' };
    }
    normalized[key] = args[key];
  }

  return { ok: true, value: normalized };
}

export function isValidJsonRpcId(value) {
  return value === undefined || value === null ||
    typeof value === 'string' ||
    (typeof value === 'number' && Number.isFinite(value));
}

export function isValidJsonRpcMessage(value) {
  if (!value || typeof value !== 'object' || Array.isArray(value) ||
      value.jsonrpc !== '2.0' || typeof value.method !== 'string') {
    return false;
  }

  // MCP lifecycle notifications are JSON-RPC notifications and therefore omit id.
  // All request methods must carry a valid request id.
  if (value.method === 'notifications/initialized') {
    return !Object.hasOwn(value, 'id');
  }

  return Object.hasOwn(value, 'id') && isValidJsonRpcId(value.id);
}

export function createMcpJsonRpcError(id, code, message) {
  return {
    jsonrpc: '2.0',
    id: id ?? null,
    error: { code, message },
  };
}


export function createMcpRateLimiter({ maxRequests = 60, windowMs = 60_000, maxBuckets = 2_000 } = {}) {
  const buckets = new Map();

  return function consume(key, now = Date.now()) {
    const safeKey = typeof key === 'string' && key.trim() ? key.trim().slice(0, 128) : 'unknown';
    let bucket = buckets.get(safeKey);
    if (!bucket || now - bucket.startedAt >= windowMs || now < bucket.startedAt) {
      bucket = { startedAt: now, count: 0 };
      buckets.set(safeKey, bucket);
    }

    if (bucket.count >= maxRequests) {
      return {
        allowed: false,
        retryAfterSeconds: Math.max(1, Math.ceil((bucket.startedAt + windowMs - now) / 1000)),
      };
    }

    bucket.count += 1;
    if (buckets.size > maxBuckets) {
      for (const [bucketKey, value] of buckets) {
        if (now - value.startedAt >= windowMs) buckets.delete(bucketKey);
        if (buckets.size <= maxBuckets) break;
      }
      while (buckets.size > maxBuckets) {
        const oldestKey = buckets.keys().next().value;
        if (oldestKey === undefined) break;
        buckets.delete(oldestKey);
      }
    }

    return { allowed: true, remaining: Math.max(0, maxRequests - bucket.count) };
  };
}
