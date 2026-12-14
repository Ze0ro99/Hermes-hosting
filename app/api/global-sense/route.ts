import { NextResponse } from 'next/server';
import { getSupabaseServerHeaders, getSupabaseServerKey, getSupabaseServerKeyKind, getSupabaseServerUrl } from '@/lib/supabase-server-headers.mjs';
import { enrichGlobalSignal } from '@/lib/world-monitor-engine';
import { fetchBoundedJson } from '@/lib/global-sense-fetch.mjs';
import { fetchCachedHazards } from '@/lib/global-sense-cache.mjs';
import { GlobalSensedSignal } from '@/lib/types';
import {
  normalizeUsgsFeatures,
  normalizeEonetEvents,
  normalizeGdacsFeatures,
  toUsgsHazardPersistenceRows,
  toEonetHazardPersistenceRows,
} from '@/lib/global-sense-normalization.mjs';

const CACHE_MAX_AGE_MS = 6 * 60 * 60 * 1000;
const GDACS_APP_FEED_URL = 'https://www.gdacs.org/contentdata/xml/gdacs_app_feed.json';

function isGdacsFeatureCollection(value: unknown): value is { type: 'FeatureCollection'; features: unknown[] } {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return false;
  const collection = value as { type?: unknown; features?: unknown };
  return collection.type === 'FeatureCollection' && Array.isArray(collection.features);
}

async function persistHazards(
  sourceKey: 'usgs-earthquakes' | 'nasa-eonet',
  rows: Array<Record<string, unknown>>,
): Promise<string> {
  const base = getSupabaseServerUrl();
  const key = getSupabaseServerKey();
  if (!base || !key) return 'not_configured';
  const keyKind = getSupabaseServerKeyKind(key);
  if (keyKind !== 'secret_key' && keyKind !== 'legacy_service_role_jwt') return 'server_key_misconfigured';
  if (rows.length === 0) return 'no_new_rows';

  const headers = {
    ...getSupabaseServerHeaders(key),
    'Content-Type': 'application/json',
    Accept: 'application/json',
  };
  try {
    const claim = await fetch(`${base}/rest/v1/rpc/claim_source_refresh`, {
      method: 'POST',
      headers,
      body: JSON.stringify({ p_source_key: sourceKey, p_min_interval_seconds: 90 }),
      cache: 'no-store',
      signal: AbortSignal.timeout(2000),
    });
    if (!claim.ok) return 'unavailable';
    if (!(await claim.json())) return 'rate_limited';

    const response = await fetch(`${base}/rest/v1/rpc/ingest_hazard_batch`, {
      method: 'POST',
      headers,
      body: JSON.stringify({ p_source_key: sourceKey, p_rows: rows }),
      cache: 'no-store',
      signal: AbortSignal.timeout(3000),
    });
    if (!response.ok) return 'write_failed';
    return `persisted:${await response.json() as number}`;
  } catch {
    return 'unavailable';
  }
}

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const maxDuration = 10;

export async function GET() {
  const liveSignals: GlobalSensedSignal[] = [];
  let usgsCount = 0;
  let eonetCount = 0;
  let gdacsCount = 0;
  let usgsAvailable = false;
  let eonetAvailable = false;
  let gdacsAvailable = false;
  const sourceClockMs = Date.now();
  const gdacsParams = new URLSearchParams({
    eventlist: 'EQ;TC;FL;WF;VO;DR',
    fromdate: new Date(sourceClockMs - 7 * 86400000).toISOString().slice(0, 10),
    todate: new Date(sourceClockMs).toISOString().slice(0, 10),
    alertlevel: 'red;orange;green',
    pagesize: '20',
    pagenumber: '1',
  });
  const gdacsUrl = 'https://www.gdacs.org/gdacsapi/api/Events/geteventlist/SEARCH?' + gdacsParams.toString();
  const fetchGdacsFeed = async () => {
    const appFeed = await fetchBoundedJson(GDACS_APP_FEED_URL, {
      timeoutMs: 3500,
      maxResponseBytes: 3000000,
    });
    if (appFeed.ok && isGdacsFeatureCollection(appFeed.data)) {
      return { ...appFeed, provider: 'gdacs_app_feed' as const };
    }

    const searchFallback = await fetchBoundedJson(gdacsUrl, {
      timeoutMs: 2500,
      maxResponseBytes: 3000000,
    });
    if (searchFallback.ok && isGdacsFeatureCollection(searchFallback.data)) {
      return { ...searchFallback, provider: 'gdacs_search_fallback' as const };
    }

    const appFeedReason = appFeed.ok ? 'invalid_feature_collection' : appFeed.reason;
    const fallbackReason = searchFallback.ok ? 'invalid_feature_collection' : searchFallback.reason;
    return {
      ok: false as const,
      reason: `app_feed_${appFeedReason};search_${fallbackReason}`,
      data: null,
      provider: 'unavailable' as const,
    };
  };
  const [usgsResult, eonetResult, gdacsResult] = await Promise.all([
    fetchBoundedJson(
      'https://earthquake.usgs.gov/earthquakes/feed/v1.0/summary/4.5_day.geojson',
      { timeoutMs: 2500, maxResponseBytes: 1000000 },
    ),
    fetchBoundedJson(
      'https://eonet.gsfc.nasa.gov/api/v3/events?limit=6&status=open',
      { timeoutMs: 2500, maxResponseBytes: 1000000 },
    ),
    fetchGdacsFeed(),
  ]);

  // USGS authoritative earthquake feed (M4.5+, past 24 hours).
  if (usgsResult.ok && usgsResult.data && typeof usgsResult.data === 'object'
    && Array.isArray((usgsResult.data as { features?: unknown }).features)) {
    usgsAvailable = true;
    const features = normalizeUsgsFeatures(
      (usgsResult.data as { features: unknown[] }).features,
      Date.now(),
      8,
    );
    for (const feature of features) {
      const mag = Number(feature.magnitude.toFixed(1));
      liveSignals.push(
        enrichGlobalSignal({
          id: `usgs-${feature.id}`,
          source: 'USGS_Seismic',
          category: 'seismic',
          title: feature.title || `M ${mag} Earthquake`,
          locationName: feature.place,
          lat: feature.lat,
          lng: feature.lng,
          magnitudeOrSeverity: mag,
          severityLabel: `M${mag}`,
          publishedAtIso: feature.observedAt,
          occurredAtIso: feature.observedAt,
          observedAtIso: new Date(sourceClockMs).toISOString(),
          url: feature.url,
        }),
      );
    }
    usgsCount = features.length;
  }

  // NASA EONET open natural-hazard events. Failure is isolated from USGS.
  if (eonetResult.ok && eonetResult.data && typeof eonetResult.data === 'object'
    && Array.isArray((eonetResult.data as { events?: unknown }).events)) {
    eonetAvailable = true;
    const events = normalizeEonetEvents(
      (eonetResult.data as { events: unknown[] }).events,
      Date.now(),
      6,
    );
    for (const event of events) {
      liveSignals.push(
        enrichGlobalSignal({
          id: `eonet-${event.id}`,
          source: 'NASA_EONET',
          category: 'natural_hazard',
          title: event.title,
          // EONET geometry is not necessarily a named city or exact incident location.
          locationName: `${event.categoryTitle} event geometry`,
          lat: event.lat,
          lng: event.lng,
          // EONET does not provide a comparable severity score here; do not invent one.
          magnitudeOrSeverity: 0,
          severityLabel: 'Unrated (NASA EONET)',
          publishedAtIso: event.observedAt,
          occurredAtIso: event.observedAt,
          observedAtIso: new Date(sourceClockMs).toISOString(),
          url: event.url,
        }),
      );
    }
    eonetCount = events.length;
  }

  // GDACS supplies provider-owned Point coordinates and current alert classes.
  if (gdacsResult.ok && isGdacsFeatureCollection(gdacsResult.data)) {
    gdacsAvailable = true;
    const events = normalizeGdacsFeatures(
      (gdacsResult.data as { features: unknown[] }).features,
      sourceClockMs,
      12,
    );
    for (const event of events) {
      liveSignals.push(enrichGlobalSignal({
        id: event.id,
        source: 'GDACS',
        category: 'natural_hazard',
        title: event.title,
        locationName: event.country || 'Global event area',
        lat: event.lat,
        lng: event.lng,
        magnitudeOrSeverity: 0,
        severityLabel: event.alertLevel === 'unknown'
          ? 'GDACS alert level unavailable'
          : 'GDACS ' + event.alertLevel.toUpperCase() + ' alert',
        publishedAtIso: event.occurredAt,
        occurredAtIso: event.occurredAt,
        observedAtIso: event.observedAt,
        url: event.url,
      }));
    }
    gdacsCount = events.length;
  }

  // Read recent Supabase observations only for sources that failed live retrieval.
  // Cached records retain their original observation time and are never re-ingested.
  const cacheBase = getSupabaseServerUrl();
  const cacheKey = getSupabaseServerKey();
  const cacheKeyKind = cacheKey ? getSupabaseServerKeyKind(cacheKey) : 'missing';
  const publicCacheKey = typeof process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY === 'string'
    ? process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY.trim()
    : '';
  const elevatedCacheReady = Boolean(cacheKey &&
    (cacheKeyKind === 'secret_key' || cacheKeyKind === 'legacy_service_role_jwt'));
  const publicCacheReady = publicCacheKey.startsWith('sb_publishable_');
  const cacheReady = Boolean(cacheBase && (elevatedCacheReady || publicCacheReady));
  const mapCacheRequestHeaders = elevatedCacheReady
    ? getSupabaseServerHeaders(cacheKey!)
    : publicCacheReady
      ? { apikey: publicCacheKey }
      : null;
  const cachedRowsPromise = (!usgsAvailable || !eonetAvailable || !gdacsAvailable) && cacheReady && mapCacheRequestHeaders !== null
    ? fetchCachedHazards({
      baseUrl: cacheBase!,
      headers: mapCacheRequestHeaders,
      maxAgeMs: CACHE_MAX_AGE_MS,
      timeoutMs: 1500,
    })
    : Promise.resolve([]);
  const observedAt = new Date().toISOString();
  const usgsRows = toUsgsHazardPersistenceRows(liveSignals, observedAt);
  const eonetRows = toEonetHazardPersistenceRows(liveSignals, observedAt);
  const persistencePromise = Promise.all([
    persistHazards('usgs-earthquakes', usgsRows),
    persistHazards('nasa-eonet', eonetRows),
  ]);
  // Await the bounded cache read and persistence writes together before using either result.
  const [cachedRows, persistence] = await Promise.all([cachedRowsPromise, persistencePromise]);

  const fallbackRows = cachedRows.filter((row) =>
    (row.sourceKey === 'usgs-earthquakes' && !usgsAvailable) ||
    (row.sourceKey === 'nasa-eonet' && !eonetAvailable) ||
    (row.sourceKey === 'gdacs-global-disasters' && !gdacsAvailable));
  const cachedUsgsCount = fallbackRows.filter((row) => row.sourceKey === 'usgs-earthquakes').length;
  const cachedEonetCount = fallbackRows.filter((row) => row.sourceKey === 'nasa-eonet').length;
  const cachedGdacsCount = fallbackRows.filter((row) => row.sourceKey === 'gdacs-global-disasters').length;

  const cachedSignals: GlobalSensedSignal[] = fallbackRows.map((row) => enrichGlobalSignal({
    id: row.sourceKey === 'usgs-earthquakes'
      ? `usgs-${row.externalId}`
      : row.sourceKey === 'nasa-eonet'
        ? `eonet-${row.externalId}`
        : row.externalId,
    source: row.sourceKey === 'usgs-earthquakes'
      ? 'USGS_Seismic'
      : row.sourceKey === 'nasa-eonet'
        ? 'NASA_EONET'
        : 'GDACS',
    category: row.sourceKey === 'usgs-earthquakes' ? 'seismic' : 'natural_hazard',
    title: row.title,
    locationName: row.locationLabel,
    lat: row.latitude,
    lng: row.longitude,
    magnitudeOrSeverity: row.sourceKey === 'usgs-earthquakes' ? row.magnitude ?? 0 : 0,
    severityLabel: row.severityLabel,
    publishedAtIso: row.occurredAt,
    occurredAtIso: row.occurredAt,
    observedAtIso: row.observedAt,
    url: row.sourceUrl,
  }));

  const signals = [...liveSignals, ...cachedSignals]
    .sort((a, b) => a.ageHours - b.ageHours);



  const usgsServed = usgsAvailable || cachedUsgsCount > 0;
  const eonetServed = eonetAvailable || cachedEonetCount > 0;
  const gdacsServed = gdacsAvailable || cachedGdacsCount > 0;
  const liveSourceCount = [usgsAvailable, eonetAvailable, gdacsAvailable].filter(Boolean).length;
  const servedSourceCount = [usgsServed, eonetServed, gdacsServed].filter(Boolean).length;
  const status = liveSourceCount === 3
    ? 'ok'
    : servedSourceCount > 0
      ? 'partial'
      : 'unavailable';
  const dataMode = cachedSignals.length === 0
    ? (liveSourceCount > 0 ? 'live' : 'unavailable')
    : (liveSignals.length > 0 ? 'mixed' : 'cached');
  const oldestCacheObservation = fallbackRows
    .map((row) => Date.parse(row.observedAt))
    .filter(Number.isFinite)
    .sort((a, b) => a - b)[0];
  const cacheNote = cachedSignals.length > 0
    ? ` Upstream feeds unavailable for part of this response; ${cachedUsgsCount} cached USGS, ${cachedEonetCount} cached NASA EONET and ${cachedGdacsCount} cached GDACS records are shown from prior observations. The oldest cached observation is ${new Date(oldestCacheObservation!).toISOString()}; cached data is not live telemetry.`
    : '';

  const responseStatus = status === 'unavailable' ? 503 : 200;
  const cacheHeaders: Record<string, string> = responseStatus === 200
    ? {
        'Cache-Control': 'public, max-age=0, s-maxage=60, stale-while-revalidate=300',
        'Vercel-CDN-Cache-Control': 'public, s-maxage=60, stale-while-revalidate=300',
      }
    : { 'Cache-Control': 'no-store' };

  return NextResponse.json({
    status,
    dataMode,
    sourceStatus: {
      usgs: usgsAvailable ? 'ok' : cachedUsgsCount > 0 ? 'cached' : 'unavailable',
      nasaEonet: eonetAvailable ? 'ok' : cachedEonetCount > 0 ? 'cached' : 'unavailable',
      gdacs: gdacsAvailable ? 'ok' : cachedGdacsCount > 0 ? 'cached' : 'unavailable',
    },
    sourceErrors: { gdacs: gdacsResult.ok ? null : gdacsResult.reason },
    sourceProviders: { gdacs: gdacsResult.provider },
    fetchedAtUtc: observedAt,
    cache: {
      used: cachedSignals.length > 0,
      maxAgeMinutes: CACHE_MAX_AGE_MS / 60_000,
      oldestObservedAtUtc: oldestCacheObservation ? new Date(oldestCacheObservation).toISOString() : null,
    },
    persistence: { usgs: persistence[0], nasaEonet: persistence[1], gdacs: cachedGdacsCount > 0 ? 'cached_from_hazard_refresh' : 'live_only_not_persisted' },
    coverage: 'partial',
    coverageNote:
      'Live map observations come from source-attributed USGS, NASA EONET and current GDACS GeoJSON point feeds. GDELT and publisher RSS remain in the news/evidence layer and are not assigned guessed coordinates. Unavailable sources are shown explicitly; records without valid coordinates or timestamps are omitted.' + cacheNote,
    sources: {
      usgsCount: usgsCount + cachedUsgsCount,
      eonetCount: eonetCount + cachedEonetCount,
      gdacsCount: gdacsCount + cachedGdacsCount,
      cachedUsgsCount,
      cachedEonetCount,
      cachedGdacsCount,
      osintCount: 0,
    },
    signals,
  }, { status: responseStatus, headers: cacheHeaders });
}
