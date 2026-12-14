const CATEGORY_LABELS = Object.freeze({
  disasters: 'Disasters & Emergencies',
  conflict: 'Conflict & Security',
  politics: 'Politics & Diplomacy',
  economy: 'Economy & Markets',
  health: 'Health & Outbreaks',
  cyber: 'Cybersecurity',
  science: 'Science & Technology',
  energy: 'Energy & Infrastructure',
  other: 'Other News',
});

const REQUESTED_CATEGORIES = Object.keys(CATEGORY_LABELS).filter((category) => category !== 'other');
const ALLOWED_PERSISTENCE = new Set([
  'served_stale_cache',
  'served_cache',
  'cache_empty',
  'skipped_source_unavailable',
  'no_new_articles',
  'write_failed',
  'not_configured',
]);

function cleanText(value, maxLength) {
  if (typeof value !== 'string') return '';
  return value.replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, maxLength);
}

function safeHttpUrl(value) {
  if (typeof value !== 'string' || value.length > 2048) return null;
  try {
    const url = new URL(value);
    if (!['https:', 'http:'].includes(url.protocol) || url.username || url.password) return null;
    if (!url.hostname || url.hostname.length > 253) return null;
    return url;
  } catch {
    return null;
  }
}

function validObservedAt(value, nowMs) {
  if (typeof value !== 'string' || value.length > 64) return null;
  const timestamp = Date.parse(value);
  if (!Number.isFinite(timestamp) || timestamp > nowMs + 300000 || timestamp < nowMs - 8 * 86400000) return null;
  return new Date(timestamp).toISOString();
}

/**
 * Publisher publication dates may legitimately be much older than our
 * observation window (for example, an archived WHO bulletin). Keep historical
 * dates intact; only reject invalid values and implausible future timestamps.
 */
function validPublishedAt(value, nowMs) {
  if (typeof value !== 'string' || value.length > 64) return null;
  const timestamp = Date.parse(value);
  if (!Number.isFinite(timestamp) || timestamp > nowMs + 300000 || timestamp < 0) return null;
  return new Date(timestamp).toISOString();
}

function normalizeArticle(article, nowMs) {
  if (!article || typeof article !== 'object' || Array.isArray(article)) return null;
  const title = cleanText(article.title, 500);
  const url = safeHttpUrl(article.url);
  const observedAt = validObservedAt(article.observedAt, nowMs);
  if (!title || !url || !observedAt) return null;

  const category = Object.hasOwn(CATEGORY_LABELS, article.category) ? article.category : 'other';
  const language = cleanText(article.language, 16);
  const sourceCountry = cleanText(article.sourceCountry, 80);
  const rawSource = cleanText(article.source, 80);
  const source = !rawSource
    ? 'GDELT DOC 2.0'
    : rawSource === 'GDELT DOC 2.0' || rawSource === 'Cached source feed' || ['BBC News', 'Al Jazeera', 'DW —', 'The Guardian', 'NPR —', 'France 24 —'].some((publisher) => rawSource.startsWith(publisher))
      ? rawSource
      : 'Unknown source';
  const publishedAt = validPublishedAt(article.publishedAt, nowMs);
  const summary = cleanText(article.summary, 1200);
  return {
    id: url.toString(),
    category,
    categoryLabel: CATEGORY_LABELS[category],
    title,
    summary: summary || null,
    url: url.toString(),
    publishedAt,
    observedAt,
    sourceDomain: url.hostname.toLowerCase(),
    language: language || null,
    sourceCountry: sourceCountry || null,
    source,
  };
}

function safeCode(value) {
  return typeof value === 'string' && /^[A-Za-z0-9_:-]{1,80}$/.test(value) ? value : null;
}

function normalizePersistence(value) {
  if (typeof value !== 'string') return 'unknown';
  if (ALLOWED_PERSISTENCE.has(value)) return value;
  if (/^persisted:\d{1,8}$/.test(value)) return value;
  return 'unknown';
}

/**
 * Convert the trusted shape of the Supabase news-refresh Edge Function response
 * into the stable /api/news contract consumed by the existing UI.
 * Untrusted article fields are validated again at this boundary.
 *
 * fetchedAtUtc is the response-generation time. Observation freshness is
 * calculated separately from the newest validated article observedAt value,
 * so a cache hit cannot be mistaken for a fresh upstream observation.
 */
export function normalizeNewsRefreshPayload(payload, now = Date.now()) {
  const nowMs = now instanceof Date ? now.getTime() : Number(now);
  if (!Number.isFinite(nowMs) || !payload || typeof payload !== 'object' || Array.isArray(payload)) return null;
  if (!Array.isArray(payload.articles)) return null;

  const articles = [...new Map(
    payload.articles
      .map((article) => normalizeArticle(article, nowMs))
      .filter(Boolean)
      .map((article) => [article.url, article]),
  ).values()]
    .sort((a, b) => Date.parse(b.publishedAt || b.observedAt) - Date.parse(a.publishedAt || a.observedAt))
    .slice(0, 50);

  const fetchedAt = typeof payload.fetchedAtUtc === 'string' ? Date.parse(payload.fetchedAtUtc) : NaN;
  const fetchedAtUtc = Number.isFinite(fetchedAt) && fetchedAt <= nowMs + 300000
    ? new Date(fetchedAt).toISOString()
    : new Date(nowMs).toISOString();
  const latestObservedAtMs = articles.reduce(
    (latest, article) => Math.max(latest, Date.parse(article.observedAt)),
    0,
  );
  const latestObservedAtUtc = latestObservedAtMs > 0
    ? new Date(latestObservedAtMs).toISOString()
    : null;
  const observationAgeSeconds = latestObservedAtMs > 0
    ? Math.max(0, Math.floor((nowMs - latestObservedAtMs) / 1000))
    : null;
  const observationFreshness = observationAgeSeconds === null
    ? 'unavailable'
    : observationAgeSeconds <= 15 * 60
      ? 'fresh'
      : observationAgeSeconds <= 60 * 60
        ? 'aging'
        : 'stale';
  const sourceError = safeCode(payload.sourceError);
  const categoryCounts = Object.fromEntries(
    Object.keys(CATEGORY_LABELS).map((category) => [
      category,
      articles.filter((article) => article.category === category).length,
    ]),
  );

  const status = payload.status === 'ok' || payload.status === 'partial' || payload.status === 'unavailable'
    ? payload.status
    : articles.length > 0 ? 'partial' : 'unavailable';
  const fallbackProvider = typeof payload.fallbackProvider === 'string' && payload.fallbackProvider.startsWith('Multi-publisher RSS')
    ? 'Multi-publisher RSS'
    : payload.fallbackProvider === 'BBC News RSS' ? 'BBC News RSS' : null;
  const persistence = normalizePersistence(payload.persistence);
  const servedFromCache = persistence === 'served_cache' ||
    persistence === 'served_stale_cache' || payload.staleFallback === true;
  const source = fallbackProvider || (servedFromCache ? 'Cached source feed' : 'GDELT DOC 2.0');
  const note = fallbackProvider === 'Multi-publisher RSS'
    ? 'GDELT was unavailable; these items came from multiple publisher RSS feeds (BBC, Al Jazeera, DW, The Guardian, NPR and France 24). Feeds can fail or vary in coverage; publisher publication time and our observation time are shown separately. Publisher count does not prove independent corroboration; open original sources to verify facts.'
    : fallbackProvider === 'BBC News RSS'
      ? 'GDELT was unavailable; these items came from BBC News RSS. Publisher publication time and our observation time are shown separately. Topic labels are preliminary; open the original publisher to verify facts.'
      : payload.staleFallback === true
        ? 'The upstream refresh failed; these items were served from previously ingested records. The observation timestamp reflects the last stored observation, not this response time. Publisher publication time remains separate; open original sources to verify facts.'
        : persistence === 'served_cache'
          ? 'The shared refresh interval prevented a new upstream request; these items were served from previously ingested records. The observation timestamp reflects the last stored observation, not this response time. Publisher publication time remains separate; open original sources to verify facts.'
          : 'GDELT indexes global news but is not exhaustive or a guaranteed real-time wire service. Its timestamp is a feed observation time, not necessarily the publisher publication time. Categories are preliminary title-keyword labels; open the original publisher to verify facts.';

  return {
    fetchedAtUtc,
    latestObservedAtUtc,
    observationAgeSeconds,
    observationFreshness,
    source,
    fallbackProvider,
    coverage: 'partial',
    status,
    persistence,
    classificationMethod: 'edge_function_normalized_title_keywords',
    categoriesRequested: REQUESTED_CATEGORIES,
    categoriesWithoutResults: REQUESTED_CATEGORIES.filter((category) => categoryCounts[category] === 0),
    categoryCounts,
    categoriesUnavailable: status === 'unavailable' ? REQUESTED_CATEGORIES : [],
    sourceError,
    sourceCauseCode: safeCode(payload.sourceCauseCode),
    sourceHttpStatus: Number.isInteger(payload.sourceHttpStatus) &&
      payload.sourceHttpStatus >= 100 && payload.sourceHttpStatus <= 599
      ? payload.sourceHttpStatus
      : null,
    staleFallback: payload.staleFallback === true,
    articles,
    note,
  };
}

export function createUnavailableNewsPayload(code, now = Date.now()) {
  return normalizeNewsRefreshPayload({
    fetchedAtUtc: new Date(now instanceof Date ? now.getTime() : now).toISOString(),
    status: 'unavailable',
    persistence: 'skipped_source_unavailable',
    sourceError: safeCode(code) ?? 'NEWS_REFRESH_UNAVAILABLE',
    articles: [],
  }, now);
}
