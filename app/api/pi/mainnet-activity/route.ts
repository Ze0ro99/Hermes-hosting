import { NextResponse } from 'next/server';
import { getSupabaseServerHeaders, getSupabaseServerKey, getSupabaseServerKeyKind, getSupabaseServerUrl } from '@/lib/supabase-server-headers.mjs';
import { buildPiMainnetNetworkInsights } from '@/lib/pi-mainnet-network-insights.mjs';
import { toPublicPiMainnetNetworkInsights } from '@/lib/pi-mainnet-network-public-insights.mjs';
import {
  buildPiMainnetDataFreshness,
  PI_MAINNET_DATA_CACHE_TTL_SECONDS,
  PI_MAINNET_DATA_STALE_WHILE_REVALIDATE_SECONDS,
} from '@/lib/pi-mainnet-data-freshness.mjs';
export const runtime = 'nodejs';

const TABLES = {
  ledger: 'pi_chain_ledgers?select=sequence,protocol_version,closed_at,successful_transaction_count,failed_transaction_count&order=sequence.desc&limit=1',
  networkOverview: 'pi_chain_public_24h_overview?select=network,latest_ledger_sequence,protocol_version,latest_ledger_closed_at,latest_ledger_successful_transactions,latest_ledger_failed_transactions,transactions_24h,successful_transactions_24h,operations_24h,native_payment_volume_24h,latest_indexed_activity_at,snapshot_refreshed_at_utc&limit=1',
  recent: 'pi_chain_recent_activity?select=id,transaction_hash,ledger_sequence,operation_type,created_at,transaction_successful,source_account,from_account,to_account,asset_type,asset_code,amount,fee_charged_stroops&order=created_at.desc&limit=30',
  flow: 'pi_chain_recent_activity?select=id,transaction_hash,ledger_sequence,operation_type,created_at,transaction_successful,from_account,to_account,asset_type,amount&operation_type=eq.payment&asset_type=eq.native&transaction_successful=eq.true&order=created_at.desc&limit=150',
  verifiedAppReceipts: 'pi_chain_verified_app_receipts?select=transaction_hash,ledger_sequence,created_at,source_account,from_account,to_account,asset_type,amount,memo_type,memo_sha256,signature_count,signatures_sha256&order=created_at.desc&limit=100',
  indexer: 'pi_chain_indexer_status?select=resource,sync_status,last_synced_at,last_error_code,last_record_count,initial_window_seeded&order=resource.asc',
};
const DEFERRED_DATASETS = ['activity_windows'];
const AGGREGATE_CACHE_TTL_SECONDS = 300;
async function readTable<T>(base: string, headers: Record<string, string>, path: string, cacheSeconds: number | null = PI_MAINNET_DATA_CACHE_TTL_SECONDS): Promise<T[]> {
  const cacheOptions = cacheSeconds === null
    ? { cache: 'no-store' as const }
    : { next: { revalidate: cacheSeconds, tags: ['pi-mainnet-observatory'] } };
  const response = await fetch(`${base}/rest/v1/${path}`, {
    headers: { ...headers, Accept: 'application/json' },
    ...cacheOptions,
    signal: AbortSignal.timeout(7000),
  });
  if (!response.ok) throw new Error('SUPABASE_READ_' + response.status);
  const value: unknown = await response.json();
  if (!Array.isArray(value)) throw new Error('SUPABASE_INVALID_DATA');
  return value as T[];
}
export async function GET() {
  const base = getSupabaseServerUrl();
  const publishableKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  const serverKey = getSupabaseServerKey();
  const serverKeyKind = serverKey ? getSupabaseServerKeyKind(serverKey) : 'missing';
  const serverHeaders = serverKey &&
    (serverKeyKind === 'secret_key' || serverKeyKind === 'legacy_service_role_jwt')
      ? getSupabaseServerHeaders(serverKey)
      : null;
  if (!base || !publishableKey) {
    return NextResponse.json(
      { status: 'unconfigured', network: 'Pi Mainnet' },
      { status: 503, headers: { 'Cache-Control': 'no-store' } },
    );
  }
  const publicHeaders = { apikey: publishableKey };
  const names = Object.keys(TABLES) as Array<keyof typeof TABLES>;
  const results = await Promise.allSettled(names.map(async (name) => {
    const cacheSeconds = name === 'indexer' ? null : name === 'networkOverview' ? AGGREGATE_CACHE_TTL_SECONDS : PI_MAINNET_DATA_CACHE_TTL_SECONDS;
    const requestHeaders = name === 'verifiedAppReceipts' ? serverHeaders : publicHeaders;
    if (!requestHeaders) throw new Error('SUPABASE_SERVER_CREDENTIALS_UNAVAILABLE');
    return [name, await readTable<unknown>(base, requestHeaders, TABLES[name], cacheSeconds)] as const;
  }));
  const data: Record<string, unknown[]> = {};
  const unavailable: string[] = [];
  results.forEach((entry, index) => {
    if (entry.status === 'fulfilled') data[entry.value[0]] = entry.value[1];
    else unavailable.push(names[index]);
  });

  const ledger = (data.ledger?.[0] ?? null) as Record<string, unknown> | null;
  const indexerRows = data.indexer ?? [];
  const recentRows = data.recent ?? [];
  const dataFreshness = buildPiMainnetDataFreshness(indexerRows);
  const aggregate = (data.networkOverview?.[0] ?? null) as Record<string, unknown> | null;
  if (!unavailable.includes('networkOverview') && !aggregate) unavailable.push('networkOverview');
  const overview = ledger || aggregate ? [{
    network: 'Pi Mainnet',
    latest_ledger_sequence: ledger?.sequence ?? aggregate?.latest_ledger_sequence ?? null,
    protocol_version: ledger?.protocol_version ?? aggregate?.protocol_version ?? null,
    latest_ledger_closed_at: ledger?.closed_at ?? aggregate?.latest_ledger_closed_at ?? null,
    latest_ledger_successful_transactions: ledger?.successful_transaction_count ?? aggregate?.latest_ledger_successful_transactions ?? null,
    latest_ledger_failed_transactions: ledger?.failed_transaction_count ?? aggregate?.latest_ledger_failed_transactions ?? null,
    transactions_24h: aggregate?.transactions_24h ?? null,
    successful_transactions_24h: aggregate?.successful_transactions_24h ?? null,
    operations_24h: aggregate?.operations_24h ?? null,
    native_payment_volume_24h: aggregate?.native_payment_volume_24h ?? null,
    latest_indexed_activity_at: aggregate?.latest_indexed_activity_at ?? (recentRows[0] as Record<string, unknown> | undefined)?.created_at ?? null,
    overview_snapshot_refreshed_at_utc: aggregate?.snapshot_refreshed_at_utc ?? null,
    indexer_last_synced_at: dataFreshness.sourceLastSyncedAtUtc,
    healthy_resources: indexerRows.filter((row) =>
      row && typeof row === 'object' && (row as Record<string, unknown>).sync_status === 'healthy'
    ).length,
    total_resources: indexerRows.length,
  }] : [];
  const hasLedger = overview.length > 0 &&
    Number.isSafeInteger(Number(overview[0].latest_ledger_sequence)) &&
    Number(overview[0].latest_ledger_sequence) > 0;
  const deferred = [...DEFERRED_DATASETS];
  const sharedCacheControl = `public, s-maxage=${PI_MAINNET_DATA_CACHE_TTL_SECONDS}, stale-while-revalidate=${PI_MAINNET_DATA_STALE_WHILE_REVALIDATE_SECONDS}`;
  const generatedAtUtc = new Date().toISOString();
  const rawNetworkInsights = buildPiMainnetNetworkInsights({
    windows: data.windows ?? [],
    flow: data.flow ?? [],
    recent: recentRows,
    generatedAtUtc,
  });
  const networkInsights = toPublicPiMainnetNetworkInsights(rawNetworkInsights, generatedAtUtc);
  const partial = unavailable.length > 0 || deferred.length > 0;
  return NextResponse.json({
    status: partial ? (hasLedger ? 'partial' : 'indexer_unavailable') : (hasLedger ? 'connected' : 'awaiting_indexer'),
    network: 'Pi Mainnet', source: 'Pi Mainnet indexed ledger and cached 24-hour overview',
    data: {
      overview,
      windows: [],
      recent: recentRows,
      flow: data.flow ?? [],
      verifiedAppReceipts: data.verifiedAppReceipts ?? [],
      indexer: indexerRows,
    },
    unavailable,
    deferred,
    fetchedAtUtc: generatedAtUtc,
    dataFreshness,
    networkInsights,
    coverage: { mode: 'recent-window-bootstrap-plus-cursor-sync', fullHistoricalArchive: false, storesTransactionEnvelopes: false, storesRawTransactionMemos: false, storesRawTransactionSignatures: false, storesFingerprintOnlyTransactionProvenance: true, signsOrSubmitsTransactions: false, smartContractDeployment: false, agentExecution: false },
  }, { headers: {
    'Cache-Control': sharedCacheControl,
    'Vercel-CDN-Cache-Control': sharedCacheControl,
  } });
}
