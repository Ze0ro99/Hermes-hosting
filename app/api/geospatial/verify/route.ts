import { NextRequest, NextResponse } from 'next/server';
import { createMcpRateLimiter } from '@/lib/foresight-mcp.mjs';
import {
  buildGeoJsonFeatures,
  cleanSearchText,
  findNearbyEarthquakes,
  gradeMediaCorroboration,
  normalizeCoordinates,
  normalizeGdeltArticles,
} from '@/lib/geospatial-evidence.mjs';
import { classifyCrossSourceEvidence, findNearbyEonetEvents, findNearbyFirmsDetections, findNearbyGdacsEvents } from '@/lib/geospatial-crosscheck.mjs';

export const dynamic = 'force-dynamic';
export const maxDuration = 20;

const MAX_BODY_BYTES = 8 * 1024;
const MAX_GDELT_BYTES = 512 * 1024;
const MAX_EONET_BYTES = 3 * 1024 * 1024;
const MAX_FIRMS_BYTES = 2 * 1024 * 1024;
const MAX_GDACS_BYTES = 3 * 1024 * 1024;
const TIMEOUT_MS = 9000;
const consumeGeospatialRateLimit = createMcpRateLimiter({ maxRequests: 12, windowMs: 60_000 });

function json(payload: unknown, status = 200) {
  return NextResponse.json(payload, {
    status,
    headers: { 'Cache-Control': 'private, no-store', 'X-Content-Type-Options': 'nosniff' },
  });
}

async function readBoundedJson(response: Response, maxBytes: number) {
  const declared = Number(response.headers.get('content-length') || 0);
  if (declared > maxBytes) throw new Error('UPSTREAM_RESPONSE_TOO_LARGE');
  const raw = await response.text();
  if (new TextEncoder().encode(raw).byteLength > maxBytes) throw new Error('UPSTREAM_RESPONSE_TOO_LARGE');
  return JSON.parse(raw) as Record<string, unknown>;
}

export async function POST(request: NextRequest) {
  const forwardedFor = request.headers.get('x-forwarded-for') || '';
  const clientKey = forwardedFor.split(',')[0]?.trim() || request.headers.get('x-real-ip') || 'unknown';
  const rateLimit = consumeGeospatialRateLimit(clientKey);
  if (!rateLimit.allowed) {
    return json({ error: 'RATE_LIMITED', retryAfterSeconds: rateLimit.retryAfterSeconds }, 429);
  }

  const declaredLength = Number(request.headers.get('content-length') || 0);
  if (declaredLength > MAX_BODY_BYTES) return json({ error: 'REQUEST_TOO_LARGE' }, 413);

  let body: Record<string, unknown>;
  try {
    const raw = await request.text();
    if (new TextEncoder().encode(raw).byteLength > MAX_BODY_BYTES) return json({ error: 'REQUEST_TOO_LARGE' }, 413);
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return json({ error: 'INVALID_REQUEST' }, 400);
    body = parsed as Record<string, unknown>;
  } catch {
    return json({ error: 'INVALID_JSON' }, 400);
  }

  const title = cleanSearchText(body.title, 180);
  const location = cleanSearchText(body.location, 120);
  const eventType = cleanSearchText(body.eventType, 40).toLowerCase() || 'other';
  if (title.length < 4 || location.length < 2) return json({ error: 'TITLE_AND_LOCATION_REQUIRED' }, 400);
  const coordinates = body.latitude === undefined && body.longitude === undefined
    ? null
    : normalizeCoordinates(body.latitude as number | string, body.longitude as number | string);
  if ((body.latitude !== undefined || body.longitude !== undefined) && !coordinates) {
    return json({ error: 'INVALID_COORDINATES' }, 400);
  }

  const query = [title, location].join(' ').slice(0, 260);
  const params = new URLSearchParams({
    query,
    mode: 'ArtList',
    format: 'json',
    maxrecords: '12',
    sort: 'DateDesc',
    timespan: '3d',
  });

  let mediaArticles: ReturnType<typeof normalizeGdeltArticles> = [];
  let mediaStatus: 'ok' | 'unavailable' = 'unavailable';
  try {
    const response = await fetch('https://api.gdeltproject.org/api/v2/doc/doc?' + params.toString(), {
      headers: { Accept: 'application/json' },
      signal: AbortSignal.timeout(TIMEOUT_MS),
      next: { revalidate: 300 },
    });
    if (response.ok) {
      const payload = await readBoundedJson(response, MAX_GDELT_BYTES);
      mediaArticles = normalizeGdeltArticles(payload.articles);
      mediaStatus = 'ok';
    }
  } catch {
    // An unavailable upstream is surfaced explicitly; never fabricate a fallback.
  }

  let earthquakeMatches: ReturnType<typeof findNearbyEarthquakes> = [];
  let usgsStatus: 'not_applicable' | 'ok' | 'unavailable' = 'not_applicable';
  if (eventType === 'earthquake' && coordinates) {
    try {
      const response = await fetch('https://earthquake.usgs.gov/earthquakes/feed/v1.0/summary/all_week.geojson', {
        headers: { Accept: 'application/geo+json, application/json' },
        signal: AbortSignal.timeout(TIMEOUT_MS),
        next: { revalidate: 60 },
      });
      if (response.ok) {
        const payload = await readBoundedJson(response, 4 * 1024 * 1024);
        earthquakeMatches = findNearbyEarthquakes(payload.features, coordinates);
        usgsStatus = 'ok';
      } else {
        usgsStatus = 'unavailable';
      }
    } catch {
      usgsStatus = 'unavailable';
    }
  }

  let eonetMatches: ReturnType<typeof findNearbyEonetEvents> = [];
  let eonetStatus: 'not_applicable' | 'ok' | 'unavailable' = 'not_applicable';
  const eonetTerms: Record<string, string[]> = {
    fire: ['wildfire', 'fire'], wildfire: ['wildfire', 'fire'], flood: ['flood'],
    storm: ['storm'], volcano: ['volcano'], earthquake: ['earthquake'],
    landslide: ['landslide'], drought: ['drought'],
  };
  if (coordinates && Object.prototype.hasOwnProperty.call(eonetTerms, eventType) && eventType !== 'earthquake') {
    try {
      const response = await fetch('https://eonet.gsfc.nasa.gov/api/v3/events?status=open&limit=100', {
        headers: { Accept: 'application/json' },
        signal: AbortSignal.timeout(TIMEOUT_MS),
        next: { revalidate: 300 },
      });
      if (response.ok) {
        const payload = await readBoundedJson(response, MAX_EONET_BYTES);
        eonetMatches = findNearbyEonetEvents(payload.events, coordinates, { terms: eonetTerms[eventType], radiusKm: 150, maxAgeDays: 30 });
        eonetStatus = 'ok';
      } else eonetStatus = 'unavailable';
    } catch { eonetStatus = 'unavailable'; }
  }

  let firmsMatches: ReturnType<typeof findNearbyFirmsDetections> = [];
  let firmsStatus: 'not_applicable' | 'not_configured' | 'ok' | 'unavailable' = 'not_applicable';
  const firmsKey = (process.env.NASA_FIRMS_MAP_KEY || process.env.FIRMS_MAP_KEY || '').trim();
  if ((eventType === 'fire' || eventType === 'wildfire') && coordinates) {
    if (!firmsKey) {
      firmsStatus = 'not_configured';
    } else if (/^[A-Za-z0-9_-]{8,128}$/.test(firmsKey)) {
      const delta = 0.5;
      const west = Math.max(-180, coordinates.lng - delta);
      const east = Math.min(180, coordinates.lng + delta);
      const south = Math.max(-90, coordinates.lat - delta);
      const north = Math.min(90, coordinates.lat + delta);
      const bbox = [west, south, east, north].join(',');
      try {
        const response = await fetch('https://firms.modaps.eosdis.nasa.gov/api/area/csv/' +
          encodeURIComponent(firmsKey) + '/VIIRS_SNPP_NRT/' + bbox + '/1', {
          headers: { Accept: 'text/csv' },
          signal: AbortSignal.timeout(TIMEOUT_MS),
          next: { revalidate: 300 },
        });
        if (response.ok) {
          const raw = await response.text();
          if (new TextEncoder().encode(raw).byteLength <= MAX_FIRMS_BYTES) {
            firmsMatches = findNearbyFirmsDetections(raw, coordinates, { radiusKm: 60, maxAgeHours: 48 });
            firmsStatus = 'ok';
          } else firmsStatus = 'unavailable';
        } else firmsStatus = 'unavailable';
      } catch { firmsStatus = 'unavailable'; }
    } else firmsStatus = 'unavailable';
  }


  let gdacsMatches: ReturnType<typeof findNearbyGdacsEvents> = [];
  let gdacsStatus: 'not_applicable' | 'ok' | 'unavailable' = 'not_applicable';
  if (coordinates) {
    const eventCodes: Record<string, string[]> = {
      earthquake: ['EQ'],
      storm: ['TC'], cyclone: ['TC'], hurricane: ['TC'], typhoon: ['TC'],
      flood: ['FL'], fire: ['WF'], wildfire: ['WF'], volcano: ['VO'], drought: ['DR'],
    };
    const requestedTypes = eventCodes[eventType] || ['EQ', 'TC', 'FL', 'VO', 'DR', 'WF'];
    const now = Date.now();
    const fromDate = new Date(now - 30 * 86_400_000).toISOString().slice(0, 10);
    const toDate = new Date(now).toISOString().slice(0, 10);
    const gdacsParams = new URLSearchParams({
      eventlist: requestedTypes.join(';'),
      fromdate: fromDate,
      todate: toDate,
      alertlevel: 'red;orange;green',
      pagesize: '100',
      pagenumber: '1',
    });
    try {
      const response = await fetch(
        'https://www.gdacs.org/gdacsapi/api/Events/geteventlist/SEARCH?' + gdacsParams.toString(),
        {
          headers: { Accept: 'application/geo+json, application/json' },
          signal: AbortSignal.timeout(TIMEOUT_MS),
          next: { revalidate: 300 },
        },
      );
      if (response.ok) {
        const payload = await readBoundedJson(response, MAX_GDACS_BYTES);
        gdacsMatches = findNearbyGdacsEvents(payload, coordinates, {
          radiusKm: 150,
          maxAgeDays: 30,
          eventTypes: requestedTypes,
        });
        gdacsStatus = 'ok';
      } else {
        gdacsStatus = 'unavailable';
      }
    } catch {
      gdacsStatus = 'unavailable';
    }
  }

  const mediaEvidence = gradeMediaCorroboration(mediaArticles);
  const allGeoMatches = [...earthquakeMatches, ...eonetMatches, ...firmsMatches, ...gdacsMatches];
  const geoEvidence = classifyCrossSourceEvidence({
    mediaDomains: mediaEvidence.distinctPublisherDomains,
    directGeoMatches: allGeoMatches.length,
    sourcesAvailable: [usgsStatus, eonetStatus, firmsStatus, gdacsStatus].filter((status) => status === 'ok').length,
  });

  const geojson = buildGeoJsonFeatures({ location, coordinates }, earthquakeMatches);
  for (const match of [...eonetMatches, ...firmsMatches, ...gdacsMatches]) {
    geojson.features.push({
      type: 'Feature',
      id: match.id,
      geometry: { type: 'Point', coordinates: [match.coordinates.lng, match.coordinates.lat] },
      properties: {
        kind: match.kind,
        label: match.title,
        distanceKm: match.distanceKm,
        occurredAt: match.occurredAt,
        magnitude: match.magnitude,
        sourceUrl: match.url,
        provenance: match.kind,
        verified: true,
      },
    });
  }

  const requiredSourceStatuses = [
    mediaStatus,
    ...(eventType === 'earthquake' && coordinates ? [usgsStatus] : []),
    ...(eonetStatus !== 'not_applicable' ? [eonetStatus] : []),
    ...(firmsStatus === 'ok' || firmsStatus === 'unavailable' ? [firmsStatus] : []),
    ...(coordinates ? [gdacsStatus] : []),
  ];
  const availableSourceCount = requiredSourceStatuses.filter((status) => status === 'ok').length;
  const overallStatus = availableSourceCount === requiredSourceStatuses.length
    ? 'ok'
    : availableSourceCount > 0 ? 'partial' : 'unavailable';

  return json({
    status: overallStatus,
    generatedAt: new Date().toISOString(),
    query: { title, location, eventType, coordinates },
    location: {
      coordinates,
      provenance: coordinates ? 'user_supplied_unverified' : 'not_provided',
      note: coordinates
        ? 'Coordinates were supplied by the requester and have not been independently geocoded or verified.'
        : 'No coordinates were supplied. The service deliberately does not invent coordinates or call a public geocoder automatically.',
    },
    evidence: {
      media: { ...mediaEvidence, articles: mediaArticles },
      geospatial: { grade: geoEvidence.grade, explanation: geoEvidence.explanation, matches: allGeoMatches },
    },
    sources: {
      gdelt: { status: mediaStatus, url: 'https://api.gdeltproject.org/api/v2/doc/doc' },
      usgs: { status: usgsStatus, url: 'https://earthquake.usgs.gov/earthquakes/feed/v1.0/summary/all_day.geojson' },
      nasaEonet: { status: eonetStatus, url: 'https://eonet.gsfc.nasa.gov/api/v3/events' },
      acled: { status: 'not_configured', note: 'Requires an approved myACLED account and API authentication.' },
      nasaFirms: { status: firmsStatus, url: firmsStatus === 'not_configured' ? 'https://firms.modaps.eosdis.nasa.gov/api/map_key/' : 'https://firms.modaps.eosdis.nasa.gov/map/' },
      gdacs: { status: gdacsStatus, url: 'https://www.gdacs.org/gdacsapi/api/Events/geteventlist/SEARCH', note: 'Free official GDACS GeoJSON feed; current point matches only, bounded to 100 records and 30 days.' },
    },
    map: {
      format: 'GeoJSON',
      data: geojson,
      layers: [
        { id: 'reported-location', label: 'Reported location', provenance: 'user supplied', verified: false },
        { id: 'usgs-earthquakes', label: 'USGS earthquakes', provenance: 'USGS', verified: true },
        { id: 'nasa-eonet', label: 'NASA EONET events', provenance: 'NASA EONET', verified: true },
        { id: 'nasa-firms', label: 'NASA FIRMS thermal detections', provenance: 'NASA FIRMS', verified: true },
        { id: 'gdacs-events', label: 'GDACS disaster event points', provenance: 'GDACS', verified: true },
      ],
    },
    limitations: [
      'Media coverage is not independent confirmation; outlets may share syndicated or upstream reporting.',
      'A nearby hazard is contextual evidence, not proof of the entire news claim or causation.',
      'Documented applies only to the matched USGS seismic observation, not the submitted headline as a whole.',
      'Missing coordinates or unavailable sources remain explicitly unresolved.',
    ],
  });
}
