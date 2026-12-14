import { NextRequest, NextResponse } from 'next/server';
import { readBoundedJsonObject } from '@/lib/bounded-json.mjs';
import { calculateNetworkFeeImpact, fetchMainnetHorizonFeeStats } from '@/lib/pi-horizon-fees.mjs';
import { formatStroopsAsPi } from '@/lib/pi-amounts.mjs';
import {
  createMcpJsonRpcError,
  createMcpRateLimiter,
  FORESIGHT_MCP_PROTOCOL_VERSION,
  FORESIGHT_MCP_SUPPORTED_PROTOCOL_VERSIONS,
  FORESIGHT_MCP_SERVER_INFO,
  FORESIGHT_MCP_TOOLS,
  isValidJsonRpcMessage,
  normalizeForesightMcpArguments,
} from '@/lib/foresight-mcp.mjs';

export const dynamic = 'force-dynamic';

const MAX_BODY_BYTES = 8 * 1024;
const consumeMcpRateLimit = createMcpRateLimiter({ maxRequests: 60, windowMs: 60_000 });
const CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Access-Control-Allow-Headers': 'content-type, accept, mcp-protocol-version',
  'Access-Control-Expose-Headers': 'Mcp-Protocol-Version',
  'Content-Type': 'application/json; charset=utf-8',
  'Cache-Control': 'no-store',
};

const TEXT_FIELD_LIMITS: Record<string, Record<string, number>> = {
  news_items: { title: 240, summary: 700, canonical_url: 2048, source_domain: 160, category: 40, evidence_class: 40 },
  hazard_events: { title: 240, description: 700, location_label: 160, source_url: 2048, hazard_type: 80, severity_label: 40, status: 40 },
  risk_assessments: { title: 240, summary: 700, evidence_class: 40 },
  scenario_snapshots: { title: 240, narrative: 900, horizon: 80, evidence_class: 40 },
  source_registry: { source_key: 80, display_name: 120, source_type: 60, coverage_note: 500 },
  agent_templates: { template_key: 80, name: 120, description: 700, category: 80, capability_level: 40, safety_notes: 700 },
  agent_catalog_templates: { catalog_key: 100, catalog_kind: 40, category: 80, title: 200, description: 700, compute_tier: 40, pricing_status: 40 },
};

function sanitizePublicRows(table: string, rows: unknown[]) {
  const limits = TEXT_FIELD_LIMITS[table] || {};
  return rows.map((row) => {
    if (!row || typeof row !== 'object' || Array.isArray(row)) return {};
    return Object.fromEntries(Object.entries(row).map(([key, value]) => [
      key,
      typeof value === 'string' && limits[key] ? value.slice(0, limits[key]) : value,
    ]));
  });
}

const DATASETS = {
  get_global_news: {
    table: 'news_items',
    select: 'category,title,summary,canonical_url,source_domain,evidence_class,observed_at,published_at',
    order: 'observed_at.desc',
    filters: (args: { category?: string }) => args.category ? { category: 'eq.' + args.category } : {},
  },
  get_active_hazards: {
    table: 'hazard_events',
    select: 'hazard_type,title,description,severity_label,latitude,longitude,location_label,occurred_at,observed_at,source_url,status',
    order: 'occurred_at.desc',
    filters: () => ({ status: 'eq.active' }),
  },
  get_risk_assessments: {
    table: 'risk_assessments',
    select: 'title,summary,risk_score,confidence,evidence_class,generated_at,is_demo',
    order: 'generated_at.desc',
    filters: (args: { evidenceClass?: string }) => ({ is_demo: 'eq.false', ...(args.evidenceClass ? { evidence_class: 'eq.' + args.evidenceClass } : {}) }),
  },
  get_scenario_forecasts: {
    table: 'scenario_snapshots',
    select: 'title,narrative,horizon,probability,impact_score,evidence_class,generated_at,is_demo',
    order: 'generated_at.desc',
    filters: () => ({ is_demo: 'eq.false' }),
  },
  get_source_status: {
    table: 'source_registry',
    select: 'source_key,display_name,source_type,enabled,last_success_at,coverage_note',
    order: 'source_type.asc',
    filters: () => ({ enabled: 'eq.true' }),
  },
  get_agent_catalog_drafts: {
    table: 'agent_catalog_templates',
    select: 'id,catalog_key,catalog_kind,ordinal,category,title,description,use_cases,estimated_compute_units,compute_tier,pricing_status,testnet_enabled,mainnet_enabled',
    order: 'catalog_kind.asc,ordinal.asc',
    filters: (args: { catalogKind?: string }) => ({
      catalog_status: 'eq.available_draft',
      ...(args.catalogKind ? { catalog_kind: 'eq.' + args.catalogKind } : {}),
    }),
  },
  get_read_only_agent_templates: {
    table: 'agent_templates',
    select: 'template_key,name,description,category,capability_level,mainnet_enabled,safety_notes',
    order: 'category.asc',
    filters: () => ({ mainnet_enabled: 'eq.true' }),
  },
} as const;

function json(body: unknown, status = 200, protocolVersion?: string, extraHeaders: Record<string, string> = {}) {
  const headers = {
    ...CORS_HEADERS,
    ...(protocolVersion ? { 'Mcp-Protocol-Version': protocolVersion } : {}),
    ...extraHeaders,
  };
  return NextResponse.json(body, { status, headers });
}

function getPublicSupabaseConfig() {
  const base = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim() || '';
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY?.trim() || '';
  if (!/^https:\/\/[a-z0-9-]+\.supabase\.co$/i.test(base) || key.length < 20) return null;
  return { base: base.endsWith('/') ? base : base + '/', key };
}

async function readPublicDataset(
  table: string,
  select: string,
  order: string,
  limit: number,
  filters: Record<string, string>,
  offset = 0,
) {
  const config = getPublicSupabaseConfig();
  if (!config) throw new Error('public_data_unavailable');

  const url = new URL('rest/v1/' + table, config.base);
  url.searchParams.set('select', select);
  url.searchParams.set('order', order);
  url.searchParams.set('limit', String(limit));
  if (offset > 0) url.searchParams.set('offset', String(offset));
  for (const [key, value] of Object.entries(filters)) url.searchParams.set(key, value);

  const response = await fetch(url, {
    headers: { apikey: config.key, Accept: 'application/json' },
    cache: 'no-store',
    signal: AbortSignal.timeout(6000),
  });
  if (!response.ok) throw new Error('public_data_query_failed');
  const rows = await response.json();
  if (!Array.isArray(rows)) throw new Error('public_data_invalid_response');
  return rows;
}

function toolResult(id: string | number | null | undefined, data: unknown, protocolVersion: string) {
  const payload = { ok: true, data };
  return json({
    jsonrpc: '2.0',
    id: id ?? null,
    result: {
      content: [{ type: 'text', text: JSON.stringify(payload) }],
      structuredContent: payload,
      isError: false,
    },
  }, 200, protocolVersion);
}

function toolError(id: string | number | null | undefined, message: string, protocolVersion: string, status = 200) {
  const payload = { ok: false, error: message, readOnly: true };
  return json({
    jsonrpc: '2.0',
    id: id ?? null,
    result: {
      content: [{ type: 'text', text: JSON.stringify(payload) }],
      structuredContent: payload,
      isError: true,
    },
  }, status, protocolVersion);
}

export async function OPTIONS() {
  return new NextResponse(null, { status: 204, headers: CORS_HEADERS });
}

export async function GET() {
  return new NextResponse('This stateless MCP endpoint uses Streamable HTTP POST requests.', {
    status: 405,
    headers: { ...CORS_HEADERS, 'Content-Type': 'text/plain; charset=utf-8', Allow: 'POST, OPTIONS' },
  });
}

export async function POST(request: NextRequest) {
  const contentType = request.headers.get('content-type') || '';
  if (!contentType.toLowerCase().includes('application/json')) {
    return json({ error: 'Content-Type must be application/json.' }, 415);
  }
  const parsed = await readBoundedJsonObject(request, MAX_BODY_BYTES);
  if (!parsed.ok) return json({ error: parsed.error }, parsed.status);

  const body = parsed.value as { jsonrpc?: unknown; id?: unknown; method?: unknown; params?: unknown };
  if (!isValidJsonRpcMessage(body)) {
    return json(createMcpJsonRpcError(null, -32600, 'A valid JSON-RPC 2.0 request or MCP notification is required.'), 400);
  }

  const requestedProtocol = request.headers.get('mcp-protocol-version');
  if (body.method !== 'initialize' && requestedProtocol && !FORESIGHT_MCP_SUPPORTED_PROTOCOL_VERSIONS.includes(requestedProtocol)) {
    return json(createMcpJsonRpcError(body.id as string | number | null, -32600, 'Unsupported MCP protocol version.'), 400);
  }
  const responseProtocol = requestedProtocol && FORESIGHT_MCP_SUPPORTED_PROTOCOL_VERSIONS.includes(requestedProtocol)
    ? requestedProtocol
    : FORESIGHT_MCP_PROTOCOL_VERSION;

  if (body.method === 'notifications/initialized') {
    return new NextResponse(null, { status: 202, headers: { ...CORS_HEADERS, 'Mcp-Protocol-Version': responseProtocol } });
  }

  if (body.method === 'initialize') {
    const params = body.params && typeof body.params === 'object' && !Array.isArray(body.params)
      ? body.params as Record<string, unknown>
      : {};
    const requestedVersion = params.protocolVersion;
    const negotiatedProtocol = typeof requestedVersion === 'string' && FORESIGHT_MCP_SUPPORTED_PROTOCOL_VERSIONS.includes(requestedVersion)
      ? requestedVersion
      : FORESIGHT_MCP_PROTOCOL_VERSION;
    return json({
      jsonrpc: '2.0',
      id: body.id ?? null,
      result: {
        protocolVersion: negotiatedProtocol,
        capabilities: { tools: { listChanged: false } },
        serverInfo: FORESIGHT_MCP_SERVER_INFO,
        instructions: 'Read-only public Foresight Paths Mainnet data only. No payments, signing, transfers, agent execution, or contract deployment are available through this MCP endpoint.',
      },
    }, 200, negotiatedProtocol);
  }

  if (body.method === 'ping') {
    return json({ jsonrpc: '2.0', id: body.id ?? null, result: {} }, 200, responseProtocol);
  }

  if (body.method === 'tools/list') {
    return json({
      jsonrpc: '2.0',
      id: body.id ?? null,
      result: { tools: FORESIGHT_MCP_TOOLS },
    }, 200, responseProtocol);
  }

  if (body.method === 'tools/call') {
    const forwarded = request.headers.get('x-vercel-forwarded-for') || '';
    const forwardedFallback = request.headers.get('x-forwarded-for') || '';
    const clientKey = (forwarded.split(',')[0] || forwardedFallback.split(',').pop() || 'unknown').trim();
    const rate = consumeMcpRateLimit(clientKey);
    if (!rate.allowed) {
      return json(
        createMcpJsonRpcError(body.id as string | number | null, -32029, 'Read-only MCP request limit reached. Retry after the indicated interval.'),
        429,
        responseProtocol,
        { 'Retry-After': String(rate.retryAfterSeconds) },
      );
    }
    const params = body.params && typeof body.params === 'object' && !Array.isArray(body.params)
      ? body.params as Record<string, unknown>
      : {};
    const toolName = typeof params.name === 'string' ? params.name : '';
    const normalized = normalizeForesightMcpArguments(toolName, params.arguments);
    if (!normalized.ok) return toolError(body.id as string | number | null, normalized.error || 'Invalid tool arguments.', responseProtocol);
    if (!normalized.value) return toolError(body.id as string | number | null, 'Invalid tool arguments.', responseProtocol);

    if (toolName === 'get_pi_mainnet_fee_quote') {
      const feeArgs = normalized.value as { amountPi: string; periods: number };
      const horizon = await fetchMainnetHorizonFeeStats();
      if (!horizon) {
        return toolError(body.id as string | number | null, 'Pi Mainnet Horizon fee statistics are unavailable; no fee quote can be produced.', responseProtocol);
      }
      const impact = calculateNetworkFeeImpact(
        feeArgs.amountPi,
        feeArgs.periods,
        horizon,
        Number(process.env.PLATFORM_FEE_BPS ?? '0'),
      );
      if (!impact) {
        return toolError(body.id as string | number | null, 'Unable to calculate a safe fee preview for this amount and period count.', responseProtocol);
      }
      const totalPlatformFeeStroops = (
        BigInt(impact.platformQuote.platformFeeStroops) * BigInt(impact.periods)
      ).toString();
      return toolResult(body.id as string | number | null, {
        amountPiPerPayment: feeArgs.amountPi,
        periods: impact.periods,
        platformFeePerPaymentPi: impact.platformQuote.platformFeePi,
        platformFeeTotalPi: formatStroopsAsPi(totalPlatformFeeStroops),
        recipientNetPerPaymentPi: impact.platformQuote.netAmountPi,
        estimatedNetworkFeePerPaymentPi: impact.networkFeePerPaymentPi,
        estimatedNetworkFeeTotalPi: impact.totalNetworkFeePi,
        estimatedTotalUserOutlayPi: impact.totalUserOutlayPi,
        feeEstimateBasis: impact.feeStats.estimateBasis,
        lastLedger: impact.feeStats.lastLedger,
        assumedOperationsPerPayment: impact.assumedOperationsPerPayment,
        networkFeeExceedsPaymentAmount: impact.networkFeeExceedsPaymentAmount,
        paymentViable: impact.paymentViable,
        quoteOnly: true,
        billingEnabled: false,
        source: 'Pi Mainnet Horizon fee_stats',
        note: impact.note,
      }, responseProtocol);
    }

    if (toolName === 'get_4d_observatory_snapshot') {
      try {
        // Keep public MCP reads bounded: the rolling activity-window view is deliberately
        // deferred until it has a separately validated, low-cost read path.
        const [ledgerResult, indexerResult, sourceResult] = await Promise.allSettled([
          readPublicDataset('pi_chain_ledgers', 'sequence,protocol_version,closed_at,successful_transaction_count,failed_transaction_count', 'sequence.desc', 1, {}),
          readPublicDataset('pi_chain_indexer_status', 'resource,sync_status,last_synced_at,last_record_count,initial_window_seeded', 'resource.asc', 5, {}),
          readPublicDataset('source_registry', 'source_key,display_name,source_type,enabled,last_success_at,coverage_note', 'source_type.asc', 30, { enabled: 'eq.true' }),
        ]);
        const ledgerRows = ledgerResult.status === 'fulfilled' ? ledgerResult.value : [];
        const indexerRows = indexerResult.status === 'fulfilled' ? indexerResult.value : [];
        const sourceRows = sourceResult.status === 'fulfilled' ? sourceResult.value : [];
        const indexerSyncTimes = indexerRows
          .map((row) => {
            const value = row?.last_synced_at;
            if (typeof value !== 'string') return null;
            const timestamp = Date.parse(value);
            return Number.isFinite(timestamp) ? { value, timestamp } : null;
          })
          .filter((value): value is { value: string; timestamp: number } => value !== null)
          .sort((left, right) => left.timestamp - right.timestamp);
        const indexerLastSyncedAt = indexerSyncTimes.at(0)?.value || null;
        const healthyResourceCount = indexerRows.filter((row) => row.sync_status === 'healthy').length;
        const ledgerSequence = Number(ledgerRows[0]?.sequence);
        const hasValidLedger = Number.isSafeInteger(ledgerSequence) && ledgerSequence > 0;
        const hasValidIndexerRows = indexerRows.length > 0 && indexerRows.every((row) =>
          typeof row?.resource === 'string' && row.resource.trim().length > 0 &&
          typeof row?.sync_status === 'string' && row.sync_status.trim().length > 0
        );
        const requiredIndexerResources = ['operations', 'transactions'] as const;
        const indexerResourceNames = indexerRows
          .map((row) => typeof row?.resource === 'string' ? row.resource.trim() : '')
          .filter((resource) => resource.length > 0);
        const hasRequiredIndexerRows = indexerResourceNames.length === indexerRows.length &&
          new Set(indexerResourceNames).size === indexerResourceNames.length &&
          requiredIndexerResources.every((resource) => indexerResourceNames.includes(resource));
        const availability = {
          ledger: ledgerResult.status === 'fulfilled' && hasValidLedger ? 'available' : 'temporarily_unavailable',
          activityWindows: 'deferred',
          indexerStatus: indexerResult.status === 'fulfilled' && hasValidIndexerRows && hasRequiredIndexerRows ? 'available' : 'temporarily_unavailable',
          sourceRegistry: sourceResult.status === 'fulfilled' ? 'available' : 'temporarily_unavailable',
        };
        const partial = Object.values(availability).some((value) => value !== 'available');
        const overview = ledgerRows[0] ? {
          network: 'Pi Mainnet',
          latest_ledger_sequence: ledgerRows[0].sequence,
          protocol_version: ledgerRows[0].protocol_version,
          latest_ledger_closed_at: ledgerRows[0].closed_at,
          latest_ledger_successful_transactions: ledgerRows[0].successful_transaction_count,
          latest_ledger_failed_transactions: ledgerRows[0].failed_transaction_count,
          latest_indexed_activity_at: null,
          indexer_last_synced_at: indexerLastSyncedAt,
          healthy_resources: healthyResourceCount,
          total_resources: indexerRows.length,
          transactions_24h: null,
          successful_transactions_24h: null,
          operations_24h: null,
          native_payment_volume_24h: null,
        } : null;
        const safeInteger = (value: unknown): number | null => {
          if (value === null || value === undefined || value === '') return null;
          const number = typeof value === 'number'
            ? value
            : typeof value === 'string' && /^\d+$/.test(value) ? Number(value) : Number.NaN;
          return Number.isSafeInteger(number) ? number : null;
        };
        const lastSyncedAt = overview?.indexer_last_synced_at || null;
        const syncTime = typeof lastSyncedAt === 'string' ? Date.parse(lastSyncedAt) : Number.NaN;
        const indexerAgeSeconds = Number.isFinite(syncTime) ? Math.floor((Date.now() - syncTime) / 1000) : null;
        const resourceSyncAges = indexerRows.map((row) => {
          const timestamp = typeof row?.last_synced_at === 'string'
            ? Date.parse(row.last_synced_at)
            : Number.NaN;
          return Number.isFinite(timestamp) ? Math.floor((Date.now() - timestamp) / 1000) : null;
        });
        const healthyResources = safeInteger(overview?.healthy_resources) ?? 0;
        const totalResources = safeInteger(overview?.total_resources) ?? 0;
        const resourcesHealthy = Boolean(
          overview && totalResources > 0 && hasRequiredIndexerRows &&
          healthyResources === totalResources &&
          indexerResult.status === 'fulfilled' && indexerRows.length === totalResources &&
          indexerRows.every((row) => row.sync_status === 'healthy'),
        );
        const syncFresh = resourceSyncAges.length > 0 && resourceSyncAges.every((age) => age !== null && age >= -30 && age <= 180);
        const indexStatus = resourcesHealthy && syncFresh ? 'live' : overview ? 'stale' : 'unavailable';
        const safeSequence = safeInteger(overview?.latest_ledger_sequence);

        return toolResult(body.id as string | number | null, {
          schema: 'foresight.neural4d.snapshot.v1',
          generatedAtUtc: new Date().toISOString(),
          readOnly: true,
          availability,
          partial,
          axes: {
            x: { meaning: 'causal workflow stages, not proof of causation', stages: ['DETECTION', 'AUDIT', 'INVESTIGATION_ACH', 'SOLUTION_DRAFT'] },
            y: { meaning: 'bounded priority and heuristic risk; raw source values must be reviewed', metricAvailability: 'browser_derived_only' },
            z: { meaning: 'epistemic and evidence layers', layers: ['documented', 'disputed', 'symbolic'] },
            t: { meaning: 'network and observation time', heartbeatSource: 'Pi Mainnet indexed ledger plus browser elapsed time' },
          },
          pipeline: [
            { stage: 'DETECTION', input: 'source registry, public news, hazards, and aggregate Pi activity' },
            { stage: 'AUDIT', input: 'source freshness and documented/disputed/symbolic evidence labels' },
            { stage: 'INVESTIGATION_ACH', input: 'competing hypotheses require human evidence review' },
            { stage: 'SOLUTION_DRAFT', output: 'local agent and Soroban concept drafts only' },
          ],
          sources: sourceRows.map((row) => ({
            key: row.source_key,
            name: row.display_name,
            type: row.source_type,
            enabled: row.enabled === true,
            lastSuccessAt: row.last_success_at || null,
            coverageNote: typeof row.coverage_note === 'string' ? row.coverage_note.slice(0, 500) : null,
          })),
          piMainnet: {
            network: overview?.network || 'Pi Mainnet',
            status: indexStatus,
            protocolVersion: safeInteger(overview?.protocol_version),
            latestLedgerSequence: safeSequence,
            latestLedgerClosedAt: overview?.latest_ledger_closed_at || null,
            indexerSyncedAt: lastSyncedAt,
            indexerAgeSeconds,
            healthyResources,
            totalResources,
            indexerResources: indexerRows.map((row) => ({
              resource: row.resource,
              status: row.sync_status,
              lastSyncedAt: row.last_synced_at,
              recordsInLastSync: safeInteger(row.last_record_count) ?? 0,
              initialWindowSeeded: row.initial_window_seeded === true,
            })),
            transactions24h: safeInteger(overview?.transactions_24h),
            successfulTransactions24h: safeInteger(overview?.successful_transactions_24h),
            operations24h: safeInteger(overview?.operations_24h),
            nativePaymentVolume24hPi: overview?.native_payment_volume_24h == null ? null : String(overview.native_payment_volume_24h),
            activityWindows: [],
            pulseMeasurement: 'requires two healthy samples with a positive ledger-sequence and timestamp delta',
          },
          derivedIndicators: {
            phiPi: { value: null, availability: 'browser_derived_only', unit: 'radians_0_to_pi' },
            entropyHpi: { value: null, availability: 'browser_derived_only', unit: 'normalized_0_to_1' },
            rNext: { value: null, availability: 'browser_derived_only', unit: 'heuristic_fraction_0_to_1' },
            note: 'The public MCP snapshot does not invent client-calculated indicators. Request the local JSON snapshot for the exact browser calculation and evidence set.',
          },
          hermes: {
            integration: 'optional device-local SoloHost runtime',
            pairingStatus: 'private_to_authenticated_pioneer',
            availableToPublicMcp: false,
            remoteExecution: false,
            modelLocation: 'configured_by_device_operator',
          },
          safety: {
            agentOutput: 'draft_only',
            sorobanOutput: 'concept_only',
            walletSigning: false,
            payments: false,
            contractDeployment: false,
            autonomousExternalActions: false,
          },
        }, responseProtocol);
      } catch {
        return toolError(body.id as string | number | null, 'The aggregate 4D observatory snapshot is temporarily unavailable.', responseProtocol);
      }
    }

    const dataset = DATASETS[toolName as keyof typeof DATASETS];
    if (!dataset) {
      return json(createMcpJsonRpcError(body.id as string | number | null, -32602, 'Unknown read-only tool.'), 400, responseProtocol);
    }

    try {
      const datasetArgs = normalized.value as { limit: number; offset?: number; category?: string; evidenceClass?: string; catalogKind?: string };
      const filters = dataset.filters(datasetArgs as never) as Record<string, string>;
      const rows = await readPublicDataset(
        dataset.table,
        dataset.select,
        dataset.order,
        datasetArgs.limit,
        filters,
        datasetArgs.offset ?? 0,
      );
      const offset = datasetArgs.offset ?? 0;
      return toolResult(body.id as string | number | null, {
        records: sanitizePublicRows(dataset.table, rows),
        count: rows.length,
        limit: datasetArgs.limit,
        offset,
        nextOffset: rows.length === datasetArgs.limit && offset + rows.length < 30000 ? offset + rows.length : null,
        source: 'Supabase public read-only dataset',
        evidenceNote: 'Records may be incomplete, provisional, simulated, or disputed. Preserve each record’s evidence class and source provenance.',
      }, responseProtocol);
    } catch {
      return toolError(body.id as string | number | null, 'The public data service is temporarily unavailable. No external action was taken.', responseProtocol);
    }
  }

  return json(createMcpJsonRpcError(body.id as string | number | null, -32601, 'Method not found.'), 400, responseProtocol);
}
