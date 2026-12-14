import {
  normalizeUsgsFeatures,
  normalizeEonetEvents,
  normalizeGdacsFeatures,
  summarizeGdacsFeatures,
  toUsgsHazardPersistenceRows,
  toEonetHazardPersistenceRows,
  toGdacsHazardPersistenceRows,
} from "./global-sense-normalization.mjs";
import { getSupabaseAdminCredential } from "./supabase-admin-key.mjs";

const USGS_URL = "https://earthquake.usgs.gov/earthquakes/feed/v1.0/summary/4.5_day.geojson";
const EONET_URL = "https://eonet.gsfc.nasa.gov/api/v3/events?limit=6&status=open";
const GDACS_URL = "https://www.gdacs.org/gdacsapi/api/events/geteventlist/SEARCH";
const GDACS_APP_FEED_URL = "https://www.gdacs.org/contentdata/xml/gdacs_app_feed.json";
const REFRESH_INTERVAL_SECONDS = 900;

function gdacsUrl(now = Date.now()) {
  const url = new URL(GDACS_URL);
  const today = new Date(now).toISOString().slice(0, 10);
  const from = new Date(now - 7 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
  url.searchParams.set("eventlist", "EQ;TC;FL;VO;WF;DR");
  url.searchParams.set("fromdate", from);
  url.searchParams.set("todate", today);
  url.searchParams.set("alertlevel", "green;orange;red");
  url.searchParams.set("pagesize", "20");
  url.searchParams.set("pagenumber", "1");
  return url.toString();
}
const CORS_HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Allow-Headers": "apikey, content-type",
  "Content-Type": "application/json; charset=utf-8",
  "Cache-Control": "no-store",
};

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: CORS_HEADERS });
}

function publishableKeys() {
  const keys = new Set<string>();
  const raw = Deno.env.get("SUPABASE_PUBLISHABLE_KEYS");
  if (raw) {
    try {
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
        for (const value of Object.values(parsed)) {
          if (typeof value === "string" && value.length > 12) keys.add(value);
        }
      }
    } catch {
      // Ignore malformed optional key dictionaries.
    }
  }
  const legacy = Deno.env.get("SUPABASE_ANON_KEY");
  if (legacy) keys.add(legacy);
  return keys;
}

function adminCredential() {
  return getSupabaseAdminCredential(
    Deno.env.get("SUPABASE_SECRET_KEYS") ?? undefined,
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? undefined,
  );
}

function adminHeaders(credential: { key: string; legacy: boolean }, hasBody = false) {
  const headers: Record<string, string> = {
    apikey: credential.key,
    Accept: "application/json",
  };
  if (credential.legacy) headers.Authorization = "Bearer " + credential.key;
  if (hasBody) headers["Content-Type"] = "application/json";
  return headers;
}

function apiUrl(base: string, path: string) {
  return new URL(path, base.endsWith("/") ? base : base + "/");
}

async function adminRequest(
  base: string,
  credential: { key: string; legacy: boolean },
  path: string,
  init: RequestInit = {},
  timeoutMs = 8000,
) {
  return await fetch(apiUrl(base, path), {
    ...init,
    headers: {
      ...adminHeaders(credential, Boolean(init.body)),
      ...(init.headers || {}),
    },
    cache: "no-store",
    signal: AbortSignal.timeout(timeoutMs),
  });
}

async function markError(
  base: string,
  credential: { key: string; legacy: boolean },
  sourceKey: string,
  code: string,
) {
  try {
    await adminRequest(
      base,
      credential,
      "rest/v1/source_registry?source_key=eq." + encodeURIComponent(sourceKey),
      {
        method: "PATCH",
        headers: { Prefer: "return=minimal" },
        body: JSON.stringify({
          last_error_at: new Date().toISOString(),
          last_error_code: code.slice(0, 80),
          updated_at: new Date().toISOString(),
        }),
      },
      3000,
    );
  } catch {
    // Preserve the primary source error.
  }
}

async function persistBatch(
  base: string,
  credential: { key: string; legacy: boolean },
  sourceKey: string,
  rows: Array<Record<string, unknown>>,
) {
  const claim = await adminRequest(
    base,
    credential,
    "rest/v1/rpc/claim_source_refresh",
    {
      method: "POST",
      body: JSON.stringify({
        p_source_key: sourceKey,
        p_min_interval_seconds: REFRESH_INTERVAL_SECONDS,
      }),
    },
    5000,
  );
  if (!claim.ok) throw new Error(sourceKey.toUpperCase() + "_REFRESH_GUARD_" + claim.status);
  if (await claim.json() !== true) return { status: "skipped", persistedCount: 0 };

  const ingest = await adminRequest(
    base,
    credential,
    "rest/v1/rpc/ingest_hazard_batch",
    {
      method: "POST",
      body: JSON.stringify({ p_source_key: sourceKey, p_rows: rows }),
    },
    10000,
  );
  if (!ingest.ok) throw new Error(sourceKey.toUpperCase() + "_INGEST_" + ingest.status);
  return { status: "ok", persistedCount: await ingest.json() as number };
}

async function refreshUsgs(base: string, credential: { key: string; legacy: boolean }) {
  const sourceKey = "usgs-earthquakes";
  try {
    const response = await fetch(USGS_URL, {
      headers: { Accept: "application/geo+json, application/json" },
      cache: "no-store",
      signal: AbortSignal.timeout(8000),
    });
    if (!response.ok) throw new Error("USGS_UPSTREAM_HTTP_" + response.status);
    const geo = await response.json() as { features?: unknown };
    const features = normalizeUsgsFeatures(geo?.features, Date.now(), 8);
    const observedAt = new Date().toISOString();
    const signals = features.map((feature: Record<string, unknown>) => {
      const magnitude = Number((feature.magnitude as number).toFixed(1));
      return {
        id: "usgs-" + String(feature.id),
        source: "USGS_Seismic",
        category: "seismic",
        title: feature.title || "M " + magnitude + " Earthquake",
        locationName: feature.place,
        lat: feature.lat,
        lng: feature.lng,
        magnitudeOrSeverity: magnitude,
        severityLabel: "M" + magnitude,
        publishedAtIso: feature.observedAt,
        url: feature.url,
      };
    });
    const rows = toUsgsHazardPersistenceRows(signals, observedAt);
    const persisted = await persistBatch(base, credential, sourceKey, rows);
    return { source: "USGS", fetchedCount: features.length, ...persisted };
  } catch (error) {
    const code = error instanceof Error ? error.message.slice(0, 80) : "USGS_REFRESH_FAILED";
    await markError(base, credential, sourceKey, code);
    return { source: "USGS", status: "unavailable", error: code, fetchedCount: 0, persistedCount: 0 };
  }
}


async function fetchGdacsCollection(url: string) {
  const response = await fetch(url, {
    headers: { Accept: "application/geo+json, application/json" },
    cache: "no-store",
    signal: AbortSignal.timeout(4500),
  });
  if (!response.ok) throw new Error("GDACS_UPSTREAM_HTTP_" + response.status);
  const raw = await response.text();
  if (raw.length > 3_000_000) throw new Error("GDACS_RESPONSE_TOO_LARGE");
  let payload: unknown;
  try {
    payload = JSON.parse(raw);
  } catch {
    throw new Error("GDACS_INVALID_JSON");
  }
  const collection = payload && typeof payload === "object" ? payload as { type?: unknown; features?: unknown } : null;
  if (collection?.type !== "FeatureCollection" || !Array.isArray(collection.features)) {
    throw new Error("GDACS_INVALID_GEOJSON");
  }
  return collection as { type: "FeatureCollection"; features: unknown[] };
}

async function refreshGdacs(base: string, credential: { key: string; legacy: boolean }) {
  const sourceKey = "gdacs-global-disasters";
  try {
    let collection: { type: "FeatureCollection"; features: unknown[] };
    let provider: "gdacs_app_feed" | "gdacs_search_fallback";
    try {
      collection = await fetchGdacsCollection(GDACS_APP_FEED_URL);
      provider = "gdacs_app_feed";
    } catch {
      // Keep the bounded SEARCH endpoint as a secondary provider path.
      collection = await fetchGdacsCollection(gdacsUrl());
      provider = "gdacs_search_fallback";
    }
    const events = normalizeGdacsFeatures(collection.features, Date.now(), 20);
    const diagnostics = summarizeGdacsFeatures(collection.features, events.length);
    const observedAt = new Date().toISOString();
    const rows = toGdacsHazardPersistenceRows(events, observedAt);
    // An empty, valid GeoJSON FeatureCollection is a healthy feed result.
    // The empty batch still claims the source refresh and updates last_success_at.
    const persisted = await persistBatch(base, credential, sourceKey, rows);
    return {
      source: "GDACS",
      provider,
      ...persisted,
      status: events.length === 0 ? "empty" : (persisted.status || "ok"),
      fetchedCount: events.length,
      ...diagnostics,
    };
  } catch (error) {
    const code = error instanceof Error ? error.message.slice(0, 80) : "GDACS_REFRESH_FAILED";
    await markError(base, credential, sourceKey, code);
    return { source: "GDACS", status: "unavailable", error: code, fetchedCount: 0, persistedCount: 0 };
  }
}

async function refreshEonet(base: string, credential: { key: string; legacy: boolean }) {
  const sourceKey = "nasa-eonet";
  try {
    const response = await fetch(EONET_URL, {
      headers: { Accept: "application/json" },
      cache: "no-store",
      signal: AbortSignal.timeout(8000),
    });
    if (!response.ok) throw new Error("EONET_UPSTREAM_HTTP_" + response.status);
    const payload = await response.json() as { events?: unknown };
    const events = normalizeEonetEvents(payload?.events, Date.now(), 6);
    const observedAt = new Date().toISOString();
    const signals = events.map((event: Record<string, unknown>) => ({
      id: "eonet-" + String(event.id),
      source: "NASA_EONET",
      category: "natural_hazard",
      title: event.title,
      locationName: String(event.categoryTitle || "Natural hazard") + " event geometry",
      lat: event.lat,
      lng: event.lng,
      magnitudeOrSeverity: 0,
      severityLabel: "Unrated (NASA EONET)",
      publishedAtIso: event.observedAt,
      url: event.url,
    }));
    const rows = toEonetHazardPersistenceRows(signals, observedAt);
    const persisted = await persistBatch(base, credential, sourceKey, rows);
    return { source: "NASA EONET", fetchedCount: events.length, ...persisted };
  } catch (error) {
    const code = error instanceof Error ? error.message.slice(0, 80) : "EONET_REFRESH_FAILED";
    await markError(base, credential, sourceKey, code);
    return { source: "NASA EONET", status: "unavailable", error: code, fetchedCount: 0, persistedCount: 0 };
  }
}

Deno.serve(async (request: Request) => {
  if (request.method === "OPTIONS") return new Response(null, { status: 204, headers: CORS_HEADERS });
  if (request.method !== "POST") return json({ ok: false, error: "Method not allowed." }, 405);
  const providedKey = request.headers.get("apikey") || "";
  if (!providedKey || !publishableKeys().has(providedKey)) {
    return json({ ok: false, error: "A valid project publishable API key is required." }, 401);
  }

  const base = Deno.env.get("SUPABASE_URL")?.trim() || "";
  if (!/^https:\/\/[a-z0-9-]+\.supabase\.co$/i.test(base)) {
    return json({ ok: false, error: "Supabase project URL is unavailable." }, 503);
  }
  const credential = adminCredential();
  if (!credential) return json({ ok: false, error: "Admin persistence is unavailable." }, 503);

  const [usgs, eonet, gdacs] = await Promise.all([
    refreshUsgs(base, credential),
    refreshEonet(base, credential),
    refreshGdacs(base, credential),
  ]);
  const results = [usgs, eonet, gdacs];
  const successes = results.filter((result) => result.status === "ok" || result.status === "skipped" || result.status === "empty").length;
  return json({
    status: successes === 3 ? "ok" : successes > 0 ? "partial" : "unavailable",
    fetchedAtUtc: new Date().toISOString(),
    sources: { usgs, eonet, gdacs },
    coverageNote: "Events are stored only when source-attributed records include valid current-status, time and coordinates. GDACS alert levels are kept as provider labels; no universal severity score or forecast is invented.",
  }, successes > 0 ? 200 : 503);
});
