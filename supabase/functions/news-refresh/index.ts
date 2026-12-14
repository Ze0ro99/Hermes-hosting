import { getSupabaseAdminCredential } from "./supabase-admin-key.mjs";
import {
  GDELT_BROAD_QUERY,
  GDELT_FALLBACK_QUERY,
  GDELT_PRIMARY_TIMEOUT_MS,
  GDELT_FALLBACK_TIMEOUT_MS,
  GDELT_REFRESH_INTERVAL_SECONDS,
  classifyGdeltUpstreamError,
  normalizeGdeltArticles,
  normalizeRssArticles,
  normalizeWhoDiseaseOutbreakNews,
  normalizeNasaCneosFireballs,
  toGdeltPersistenceRows,
  toRssPersistenceRows,
  toWhoDiseaseOutbreakPersistenceRows,
  toNasaCneosPersistenceRows,
} from "./workbench.mjs";

const CORS_HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Allow-Headers": "apikey, content-type",
  "Content-Type": "application/json; charset=utf-8",
  "Cache-Control": "no-store",
};
const SOURCE_KEY = "gdelt-doc";
const RSS_SOURCE_KEY = "bbc-news-rss";
const BBC_RSS_FEEDS = [
  { url: "https://feeds.bbci.co.uk/news/world/rss.xml", name: "BBC News — World" },
  { url: "https://feeds.bbci.co.uk/news/technology/rss.xml", name: "BBC News — Technology" },
  { url: "https://feeds.bbci.co.uk/news/business/rss.xml", name: "BBC News — Business" },
  { url: "https://feeds.bbci.co.uk/news/science_and_environment/rss.xml", name: "BBC News — Science & Environment" },
  { url: "https://feeds.bbci.co.uk/news/health/rss.xml", name: "BBC News — Health" },
  { url: "https://feeds.bbci.co.uk/news/middle_east/rss.xml", name: "BBC News — Middle East" },
  { url: "https://www.aljazeera.com/xml/rss/all.xml", name: "Al Jazeera — World" },
  { url: "https://rss.dw.com/rdf/rss-en-all", name: "DW — English" },
  { url: "https://www.theguardian.com/world/rss", name: "The Guardian — World" },
  { url: "https://feeds.npr.org/1001/rss.xml", name: "NPR — News" },
  { url: "https://www.france24.com/en/rss", name: "France 24 — English" },
];
const MAX_BODY_BYTES = 1024;
const CACHE_WINDOW_MS = 7 * 24 * 60 * 60 * 1000;

const WHO_DON_REFRESH_INTERVAL_SECONDS = 1800;
const NASA_CNEOS_REFRESH_INTERVAL_SECONDS = 21600;
const OFFICIAL_SOURCE_TIMEOUT_MS = 10_000;
const WHO_DON_URL = "https://www.who.int/api/hubs/diseaseoutbreaknews";

function nasaCneosUrl() {
  const url = new URL("https://ssd-api.jpl.nasa.gov/fireball.api");
  url.searchParams.set("limit", "100");
  url.searchParams.set("req-loc", "true");
  url.searchParams.set("date-min", new Date(Date.now() - 365 * 86400000).toISOString().slice(0, 10));
  return url.toString();
}

async function refreshOfficialNewsSource<T extends { id: string }>(
  base: string,
  credential: { key: string; legacy: boolean },
  sourceKey: string,
  intervalSeconds: number,
  endpoint: string,
  normalize: (payload: unknown, now?: number) => T[],
  toRows: (items: T[]) => Array<Record<string, unknown>>,
) {
  try {
    const claimed = await adminRpc<boolean>(base, credential, "claim_source_refresh", {
      p_source_key: sourceKey,
      p_min_interval_seconds: intervalSeconds,
    }, 1500);
    if (claimed !== true) return;

    const response = await fetch(endpoint, {
      headers: { Accept: "application/json" },
      cache: "no-store",
      signal: AbortSignal.timeout(OFFICIAL_SOURCE_TIMEOUT_MS),
    });
    if (!response.ok) throw new Error(sourceKey.toUpperCase().replace(/-/g, "_") + "_UPSTREAM_HTTP_" + response.status);
    const raw = await response.text();
    if (raw.length > 2_000_000) throw new Error(sourceKey.toUpperCase().replace(/-/g, "_") + "_RESPONSE_TOO_LARGE");
    let payload: unknown;
    try {
      payload = JSON.parse(raw);
    } catch {
      throw new Error(sourceKey.toUpperCase().replace(/-/g, "_") + "_INVALID_JSON");
    }
    const records = normalize(payload, Date.now());
    const rows = toRows(records);
    if (rows.length === 0) throw new Error(sourceKey.toUpperCase().replace(/-/g, "_") + "_NO_VALID_RECORDS");
    await adminRpc<number>(base, credential, "ingest_news_batch", {
      p_source_key: sourceKey,
      p_rows: rows,
    }, 4500);
  } catch (error) {
    const code = error instanceof Error ? error.message.slice(0, 80) : "OFFICIAL_SOURCE_REFRESH_FAILED";
    await markSourceError(base, credential, code, sourceKey);
  }
}

async function refreshSupplementalOfficialSources(
  base: string,
  credential: { key: string; legacy: boolean },
) {
  await Promise.all([
    refreshOfficialNewsSource(
      base, credential, "who-disease-outbreak-news",
      WHO_DON_REFRESH_INTERVAL_SECONDS, WHO_DON_URL,
      normalizeWhoDiseaseOutbreakNews, toWhoDiseaseOutbreakPersistenceRows,
    ),
    refreshOfficialNewsSource(
      base, credential, "nasa-cneos-fireballs",
      NASA_CNEOS_REFRESH_INTERVAL_SECONDS, nasaCneosUrl(),
      normalizeNasaCneosFireballs, toNasaCneosPersistenceRows,
    ),
  ]);
}

const CATEGORIES = new Set([
  "disasters", "conflict", "politics", "economy", "health", "cyber", "science", "energy", "other",
]);
type NewsArticle = ReturnType<typeof normalizeGdeltArticles>[number];

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: CORS_HEADERS });
}

function parseNamedKeys(raw: string | undefined) {
  if (!raw) return [];
  try {
    const value = JSON.parse(raw);
    return value && typeof value === "object" && !Array.isArray(value)
      ? Object.values(value).filter((item): item is string => typeof item === "string" && item.length > 12)
      : [];
  } catch {
    return [];
  }
}

function getPublishableKeys() {
  return new Set([
    ...parseNamedKeys(Deno.env.get("SUPABASE_PUBLISHABLE_KEYS")),
    Deno.env.get("SUPABASE_ANON_KEY") || "",
  ].filter(Boolean));
}

function getAdminCredential() {
  return getSupabaseAdminCredential(
    Deno.env.get("SUPABASE_SECRET_KEYS") ?? undefined,
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? undefined,
  );
}

function getAdminHeaders(credential: { key: string; legacy: boolean }) {
  const headers: Record<string, string> = {
    apikey: credential.key,
    Accept: "application/json",
  };
  // Legacy service_role keys are JWTs. New sb_secret keys are not JWTs and
  // must be sent only in apikey, never as Authorization: Bearer.
  if (credential.legacy) headers.Authorization = "Bearer " + credential.key;
  return headers;
}

function apiUrl(base: string, path: string) {
  return new URL(path, base.endsWith("/") ? base : base + "/");
}

async function adminRpc<T>(
  base: string,
  credential: { key: string; legacy: boolean },
  name: string,
  body: Record<string, unknown>,
  timeoutMs = 8000,
): Promise<T> {
  const response = await fetch(apiUrl(base, "rest/v1/rpc/" + name), {
    method: "POST",
    headers: {
      ...getAdminHeaders(credential),
      "Content-Type": "application/json",
    },
    body: JSON.stringify(body),
    cache: "no-store",
    signal: AbortSignal.timeout(timeoutMs),
  });
  if (!response.ok) throw new Error("RPC_" + name.toUpperCase() + "_" + response.status);
  return await response.json() as T;
}

function safeStoredUrl(value: unknown) {
  if (typeof value !== "string" || value.length > 2048) return null;
  try {
    const url = new URL(value);
    if (!["https:", "http:"].includes(url.protocol) || url.username || url.password) return null;
    return url.toString();
  } catch {
    return null;
  }
}

async function loadCachedNews(
  base: string,
  credential: { key: string; legacy: boolean },
) {
  const params = new URLSearchParams({
    select: "category,title,canonical_url,language_code,source_country,published_at,observed_at",
    observed_at: "gte." + new Date(Date.now() - CACHE_WINDOW_MS).toISOString(),
    order: "observed_at.desc",
    limit: "50",
  });
  const response = await fetch(apiUrl(base, "rest/v1/news_items?" + params.toString()), {
    headers: getAdminHeaders(credential),
    cache: "no-store",
    signal: AbortSignal.timeout(1000),
  });
  if (!response.ok) throw new Error("NEWS_CACHE_READ_" + response.status);
  const rows = await response.json();
  if (!Array.isArray(rows)) return [];

  return rows.flatMap((row: Record<string, unknown>) => {
    const title = typeof row.title === "string" ? row.title.trim().slice(0, 500) : "";
    const url = safeStoredUrl(row.canonical_url);
    const date = typeof row.observed_at === "string" ? Date.parse(row.observed_at) : NaN;
    if (!title || !url || !Number.isFinite(date) || date > Date.now() + 300000) return [];
    const category = typeof row.category === "string" && CATEGORIES.has(row.category) ? row.category : "other";
    return [{
      id: url,
      category,
      title,
      url,
      publishedAt: typeof row.published_at === "string" && Number.isFinite(Date.parse(row.published_at)) ? new Date(row.published_at).toISOString() : null,
      observedAt: new Date(date).toISOString(),
      sourceDomain: new URL(url).hostname.toLowerCase(),
      language: typeof row.language_code === "string" ? row.language_code : null,
      sourceCountry: typeof row.source_country === "string" ? row.source_country : null,
      source: "Cached source feed",
    }];
  });
}

type GdeltFetchResult = {
  articles: ReturnType<typeof normalizeGdeltArticles>;
  error: string | null;
  causeCode: string | null;
  httpStatus: number | null;
};

async function fetchGdeltArticles(
  query: string,
  maxRecords: string,
  timeoutMs: number,
): Promise<GdeltFetchResult> {
  const params = new URLSearchParams({
    query,
    mode: "ArtList",
    format: "json",
    maxrecords: maxRecords,
    sort: "DateDesc",
    timespan: "7d",
  });

  try {
    const response = await fetch("https://api.gdeltproject.org/api/v2/doc/doc?" + params.toString(), {
      headers: { Accept: "application/json" },
      cache: "no-store",
      signal: AbortSignal.timeout(timeoutMs),
    });
    const contentType = response.headers.get("content-type") || "";
    const raw = await response.text();
    if (!response.ok) {
      return {
        articles: [],
        error: classifyGdeltUpstreamError(response.status, contentType, raw),
        causeCode: null,
        httpStatus: response.status,
      };
    }

    try {
      const payload = JSON.parse(raw) as { articles?: unknown[] };
      if (!payload || !Array.isArray(payload.articles)) throw new TypeError("missing articles");
      return {
        articles: normalizeGdeltArticles(payload.articles),
        error: null,
        causeCode: null,
        httpStatus: response.status,
      };
    } catch {
      return {
        articles: [],
        error: classifyGdeltUpstreamError(response.status, contentType, raw),
        causeCode: null,
        httpStatus: response.status,
      };
    }
  } catch (error) {
    const details = error as Error & { cause?: { code?: string } };
    return {
      articles: [],
      error: "GDELT_" + (error instanceof Error ? error.name : "UPSTREAM_ERROR"),
      causeCode: typeof details.cause?.code === "string" ? details.cause.code.slice(0, 80) : null,
      httpStatus: null,
    };
  }
}


async function fetchMultiPublisherRssArticles() {
  const settled = await Promise.allSettled(BBC_RSS_FEEDS.map(async (feed) => {
    const response = await fetch(feed.url, {
      headers: { Accept: "application/rss+xml, application/xml, text/xml;q=0.9" },
      cache: "no-store",
      signal: AbortSignal.timeout(2800),
    });
    if (!response.ok) throw new Error("NEWS_RSS_HTTP_" + response.status);
    const xml = await response.text();
    if (xml.length > 1_000_000) throw new Error("NEWS_RSS_RESPONSE_TOO_LARGE");
    return normalizeRssArticles(xml, Date.now(), feed.name, null);
  }));

  const unique = new Map<string, ReturnType<typeof normalizeRssArticles>[number]>();
  for (const result of settled) {
    if (result.status !== "fulfilled") continue;
    for (const article of result.value) {
      const previous = unique.get(article.url);
      if (!previous || Date.parse(article.publishedAt) > Date.parse(previous.publishedAt)) unique.set(article.url, article);
    }
  }
  return [...unique.values()]
    .sort((a, b) => Date.parse(b.publishedAt) - Date.parse(a.publishedAt))
    .slice(0, 50);
}

async function markSourceError(
  base: string,
  credential: { key: string; legacy: boolean },
  code: string,
  sourceKey = SOURCE_KEY,
) {
  try {
    const params = new URLSearchParams({ source_key: "eq." + sourceKey });
    await fetch(apiUrl(base, "rest/v1/source_registry?" + params.toString()), {
      method: "PATCH",
      headers: {
        ...getAdminHeaders(credential),
        "Content-Type": "application/json",
        Prefer: "return=minimal",
      },
      body: JSON.stringify({
        last_error_at: new Date().toISOString(),
        last_error_code: code.slice(0, 80),
        updated_at: new Date().toISOString(),
      }),
      cache: "no-store",
      signal: AbortSignal.timeout(500),
    });
  } catch {
    // Source diagnostics must never replace the primary request result.
  }
}

async function fallback(
  base: string,
  credential: { key: string; legacy: boolean },
  sourceError: string,
  sourceCauseCode: string | null = null,
  sourceHttpStatus: number | null = null,
) {
  let articles: NewsArticle[] = [];
  try {
    articles = await loadCachedNews(base, credential);
  } catch {
    // Return an explicit unavailable state; never synthesize records.
  }
  return json({
    fetchedAtUtc: new Date().toISOString(),
    status: articles.length > 0 ? "partial" : "unavailable",
    persistence: articles.length > 0 ? "served_stale_cache" : "skipped_source_unavailable",
    sourceError,
    sourceCauseCode,
    sourceHttpStatus,
    staleFallback: articles.length > 0,
    articles,
  }, articles.length > 0 ? 200 : 503);
}

Deno.serve(async (request: Request) => {
  if (request.method === "OPTIONS") return new Response(null, { status: 204, headers: CORS_HEADERS });
  if (request.method !== "POST") return json({ ok: false, error: "Method not allowed." }, 405);

  const providedKey = request.headers.get("apikey") || "";
  if (!providedKey || !getPublishableKeys().has(providedKey)) {
    return json({ ok: false, error: "A valid project publishable API key is required." }, 401);
  }

  const declaredLength = Number(request.headers.get("content-length") || "0");
  if (declaredLength > MAX_BODY_BYTES) return json({ ok: false, error: "Request is too large." }, 413);
  const body = await request.text();
  if (new TextEncoder().encode(body).length > MAX_BODY_BYTES) return json({ ok: false, error: "Request is too large." }, 413);
  if (body.trim() && body.trim() !== "{}") return json({ ok: false, error: "This endpoint accepts no source, URL, or query overrides." }, 400);

  const base = Deno.env.get("SUPABASE_URL")?.trim();
  const credential = getAdminCredential();
  if (!base || !/^https:\/\/[a-z0-9-]+\.supabase\.co$/i.test(base) || !credential) {
    return json({ ok: false, error: "The source-ingestion service is not configured." }, 503);
  }

  // Refresh official health and atmospheric-observation sources independently.
  // A failure in either supplemental feed must not block the GDELT/BBC news path.
  await refreshSupplementalOfficialSources(base, credential);

  try {
    const claimed = await adminRpc<boolean>(base, credential, "claim_source_refresh", {
      p_source_key: SOURCE_KEY,
      p_min_interval_seconds: GDELT_REFRESH_INTERVAL_SECONDS,
    }, 1000);
    if (claimed !== true) {
      let articles = [];
      try {
        articles = await loadCachedNews(base, credential);
      } catch {
        return fallback(base, credential, "GDELT_CACHE_READ_UNAVAILABLE");
      }
      return json({
        fetchedAtUtc: new Date().toISOString(),
        status: articles.length > 0 ? "ok" : "unavailable",
        persistence: articles.length > 0 ? "served_cache" : "cache_empty",
        sourceError: articles.length > 0 ? null : "GDELT_CACHE_EMPTY",
        sourceCauseCode: null,
        sourceHttpStatus: null,
        staleFallback: false,
        articles,
      });
    }
  } catch {
    return fallback(base, credential, "GDELT_REFRESH_GUARD_UNAVAILABLE");
  }

  const primary = await fetchGdeltArticles(GDELT_BROAD_QUERY, "30", GDELT_PRIMARY_TIMEOUT_MS);
  let selected = primary;
  let secondary: GdeltFetchResult | null = null;

  if (primary.error || primary.articles.length === 0) {
    secondary = await fetchGdeltArticles(GDELT_FALLBACK_QUERY, "20", GDELT_FALLBACK_TIMEOUT_MS);
    if (!secondary.error && secondary.articles.length > 0) {
      selected = secondary;
    } else if (primary.error && secondary.error) {
      selected = secondary;
    } else if (primary.error && !secondary.error) {
      selected = secondary;
    }
  }

  const gdeltError = secondary?.error || primary.error || (selected.articles.length === 0 ? "GDELT_EMPTY_RESULT" : null);
  let rssUsed = false;
  if ((primary.error && secondary?.error) || selected.articles.length === 0) {
    const rssArticles = await fetchMultiPublisherRssArticles();
    if (rssArticles.length > 0) {
      selected = { articles: rssArticles, error: null, causeCode: null, httpStatus: 200 };
      rssUsed = true;
      if (gdeltError) await markSourceError(base, credential, gdeltError);
    } else if (primary.error && secondary?.error) {
      const code = secondary.error || primary.error;
      await markSourceError(base, credential, code);
      return await fallback(
        base,
        credential,
        code + "_AND_MULTI_PUBLISHER_RSS_UNAVAILABLE",
        secondary.causeCode || primary.causeCode,
        secondary.httpStatus ?? primary.httpStatus,
      );
    }
  }

  const responseStatus = rssUsed ? 200 : (selected.httpStatus ?? primary.httpStatus ?? 0);
  const articles = selected.articles;
  const persistenceSourceKey = rssUsed ? RSS_SOURCE_KEY : SOURCE_KEY;
  const rows = rssUsed ? toRssPersistenceRows(articles) : toGdeltPersistenceRows(articles);

  try {
    const persisted = await adminRpc<number>(base, credential, "ingest_news_batch", {
      p_source_key: persistenceSourceKey,
      p_rows: rows,
    }, 2500);
    if (articles.length === 0) {
      let cached: NewsArticle[] = [];
      try {
        cached = await loadCachedNews(base, credential);
      } catch {
        // An empty fresh result remains explicit; no placeholder data is added.
      }
      return json({
        fetchedAtUtc: new Date().toISOString(),
        status: cached.length > 0 ? "partial" : "unavailable",
        persistence: cached.length > 0 ? "served_stale_cache" : "no_new_articles",
        sourceError: gdeltError,
        sourceCauseCode: null,
        sourceHttpStatus: responseStatus,
        fallbackProvider: null,
        staleFallback: cached.length > 0,
        articles: cached,
      });
    }
    return json({
      fetchedAtUtc: new Date().toISOString(),
      status: rssUsed ? "partial" : "ok",
      persistence: "persisted:" + String(persisted),
      sourceError: rssUsed ? gdeltError : null,
      sourceCauseCode: null,
      sourceHttpStatus: responseStatus,
      fallbackProvider: rssUsed ? "Multi-publisher RSS (BBC, Al Jazeera, DW, Guardian, NPR, France 24)" : null,
      staleFallback: false,
      articles,
    });
  } catch {
    await markSourceError(base, credential, rssUsed ? "MULTI_PUBLISHER_RSS_PERSIST_FAILED" : "GDELT_PERSIST_FAILED", persistenceSourceKey);
    return json({
      fetchedAtUtc: new Date().toISOString(),
      status: articles.length > 0 ? "partial" : "unavailable",
      persistence: "write_failed",
      sourceError: rssUsed ? "BBC_RSS_PERSIST_FAILED" : "GDELT_PERSIST_FAILED",
      sourceCauseCode: null,
      sourceHttpStatus: responseStatus,
      fallbackProvider: rssUsed ? "BBC News RSS" : null,
      staleFallback: false,
      articles,
    });
  }
});
