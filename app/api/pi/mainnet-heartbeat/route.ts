import { NextResponse } from 'next/server';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const revalidate = 0;

// Keep the 4D heartbeat lightweight. Rolling activity windows are loaded by
// the Observatory's separately cached analytics endpoint, never on every pulse.
const TABLES = {
  ledger: 'pi_chain_ledgers?select=sequence,closed_at,protocol_version&order=sequence.desc&limit=1',
  indexer: 'pi_chain_indexer_status?select=resource,sync_status,last_synced_at&order=resource.asc',
};

async function readTable(base: string, key: string, path: string) {
  const response = await fetch(base + '/rest/v1/' + path, {
    headers: { apikey: key, Accept: 'application/json' },
    cache: 'no-store',
    signal: AbortSignal.timeout(5000),
  });
  if (!response.ok) throw new Error('INDEX_READ_' + response.status);
  const value: unknown = await response.json();
  if (!Array.isArray(value)) throw new Error('INDEX_INVALID_RESPONSE');
  return value;
}

export async function GET() {
  const base = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (!base || !key) {
    return NextResponse.json(
      { status: 'unavailable', fetchedAtUtc: new Date().toISOString() },
      { status: 503, headers: { 'Cache-Control': 'no-store' } },
    );
  }

  const names = Object.keys(TABLES) as Array<keyof typeof TABLES>;
  const results = await Promise.allSettled(
    names.map(async (name) => [name, await readTable(base, key, TABLES[name])] as const),
  );
  const data: Record<string, unknown[]> = {};
  const unavailable: string[] = [];
  results.forEach((result, index) => {
    if (result.status === 'fulfilled') data[result.value[0]] = result.value[1];
    else unavailable.push(names[index]);
  });

  const ledger = (data.ledger?.[0] ?? null) as Record<string, unknown> | null;
  const indexerRows = data.indexer ?? [];
  const syncTimes = indexerRows
    .map((row) => {
      const value = row && typeof row === 'object'
        ? (row as Record<string, unknown>).last_synced_at
        : null;
      if (typeof value !== 'string') return null;
      const timestamp = Date.parse(value);
      return Number.isFinite(timestamp) ? { value, timestamp } : null;
    })
    .filter((value): value is { value: string; timestamp: number } => value !== null)
    .sort((left, right) => left.timestamp - right.timestamp);
  const indexerLastSyncedAt = syncTimes.at(-1)?.value ?? null;
  const ledgerSequence = Number(ledger?.sequence);
  const hasLedger = Number.isSafeInteger(ledgerSequence) && ledgerSequence > 0;
  const hasValidIndexerRows = indexerRows.length > 0 && indexerRows.every((row) =>
    typeof row === 'object' && row !== null && !Array.isArray(row) &&
    typeof (row as Record<string, unknown>).resource === 'string' &&
    ((row as Record<string, unknown>).resource as string).trim().length > 0 &&
    typeof (row as Record<string, unknown>).sync_status === 'string' &&
    ((row as Record<string, unknown>).sync_status as string).trim().length > 0
  );
  const requiredIndexerResources = ['operations', 'transactions'] as const;
  const indexerResourceNames = indexerRows
    .map((row) => typeof row === 'object' && row !== null && !Array.isArray(row)
      ? (row as Record<string, unknown>).resource
      : null)
    .filter((resource): resource is string => typeof resource === 'string')
    .map((resource) => resource.trim());
  const hasRequiredIndexerRows = indexerResourceNames.length === indexerRows.length &&
    new Set(indexerResourceNames).size === indexerResourceNames.length &&
    requiredIndexerResources.every((resource) => indexerResourceNames.includes(resource));
  const healthyResources = indexerRows.filter(
    (row) => typeof row === 'object' && row !== null && (row as Record<string, unknown>).sync_status === 'healthy',
  ).length;
  const resourceSyncAges = indexerRows.map((row) => {
    const value = row && typeof row === 'object'
      ? (row as Record<string, unknown>).last_synced_at
      : null;
    const timestamp = typeof value === 'string' ? Date.parse(value) : Number.NaN;
    return Number.isFinite(timestamp) ? Math.floor((Date.now() - timestamp) / 1000) : null;
  });
  const indexerFresh = resourceSyncAges.length > 0 &&
    resourceSyncAges.every((age) => age !== null && age >= -30 && age <= 180);
  const indexerHealthy = hasValidIndexerRows &&
    hasRequiredIndexerRows &&
    healthyResources === indexerRows.length &&
    indexerFresh;
  const overview = ledger && hasLedger
    ? [{
        latest_ledger_sequence: ledger.sequence,
        latest_ledger_closed_at: ledger.closed_at,
        protocol_version: ledger.protocol_version,
        indexer_last_synced_at: indexerLastSyncedAt,
        healthy_resources: healthyResources,
        total_resources: indexerRows.length,
      }]
    : [];
  const status = unavailable.length
    ? (hasLedger ? 'partial' : 'unavailable')
    : hasLedger && indexerHealthy
      ? 'connected'
      : hasLedger ? 'partial' : 'awaiting_indexer';

  return NextResponse.json({
    status,
    network: 'Pi Mainnet',
    source: 'same-origin read-only ledger and indexer summary',
    data: { overview, windows: [], indexer: indexerRows },
    deferred: ['activity_windows'],
    unavailable,
    fetchedAtUtc: new Date().toISOString(),
  }, { headers: { 'Cache-Control': 'no-store' } });
}
