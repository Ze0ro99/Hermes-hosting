export const GDELT_REFRESH_INTERVAL_SECONDS = 240;
export const GDELT_PRIMARY_TIMEOUT_MS = 5000;
export const GDELT_FALLBACK_TIMEOUT_MS = 3000;


export const GDELT_BROAD_QUERY =
  '(earthquake OR flood OR wildfire OR hurricane OR war OR conflict OR ceasefire OR election OR sanctions OR inflation OR recession OR outbreak OR cyberattack OR ransomware OR "data breach" OR science OR space OR technology OR energy)';

export const GDELT_FALLBACK_QUERY =
  '(earthquake OR wildfire OR war OR election OR cyberattack OR outbreak)';

const CATEGORIES = new Set([
  'disasters', 'conflict', 'politics', 'economy', 'health', 'cyber', 'science', 'energy', 'other',
]);

function cleanText(value, maxLength) {
  return typeof value === 'string'
    ? value.replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, maxLength)
    : '';
}

export function classifyGdeltArticle(title) {
  const value = title.toLowerCase();
  if (/earthquake|flood|wildfire|hurricane|cyclone|volcano|tsunami|disaster|tornado|landslide/.test(value)) return 'disasters';
  if (/\bwar\b|conflict|ceasefire|missile|invasion|armed forces|military strike/.test(value)) return 'conflict';
  if (/cyber|ransomware|data breach|hacked|hackers|vulnerability|malware|cve-\d{4}-\d+/.test(value)) return 'cyber';
  if (/outbreak|epidemic|pandemic|public health|virus|vaccine|hospital|disease/.test(value)) return 'health';
  if (/election|parliament|government|diplomacy|sanction|president|minister|policy/.test(value)) return 'politics';
  if (/\boil\b|\bgas\b|electricity|power grid|renewable|solar|wind energy|energy/.test(value)) return 'energy';
  if (/inflation|central bank|market|trade|recession|economy|economic|stocks|finance|gold price/.test(value)) return 'economy';
  if (/science|space|research|technology|artificial intelligence|robot|quantum|asteroid|satellite/.test(value)) return 'science';
  return 'other';
}

function parseGdeltTimestamp(value, nowMs) {
  if (typeof value !== 'string' || !/^\d{8}T\d{6}Z$/.test(value)) return null;
  const iso = value.replace(
    /^(\d{4})(\d{2})(\d{2})T(\d{2})(\d{2})(\d{2})Z$/,
    '$1-$2-$3T$4:$5:$6Z',
  );
  const millis = Date.parse(iso);
  if (!Number.isFinite(millis) || millis > nowMs + 300000 || millis < nowMs - 8 * 86400000) return null;
  return new Date(millis).toISOString();
}

function safeHttpUrl(value) {
  try {
    const url = new URL(value);
    if (!['https:', 'http:'].includes(url.protocol) || url.username || url.password) return null;
    if (url.hostname.length > 253 || url.toString().length > 2048) return null;
    return url.toString();
  } catch {
    return null;
  }
}

export function normalizeGdeltArticles(rawArticles, now = Date.now()) {
  if (!Array.isArray(rawArticles)) return [];
  const nowMs = now instanceof Date ? now.getTime() : typeof now === 'string' ? Date.parse(now) : Number(now);
  if (!Number.isFinite(nowMs)) throw new TypeError('A valid observation clock is required');

  const unique = new Map();
  for (const raw of rawArticles) {
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) continue;
    const title = cleanText(raw.title, 500);
    const url = safeHttpUrl(raw.url);
    const observedAt = parseGdeltTimestamp(raw.seendate, nowMs);
    if (!title || !url || !observedAt) continue;

    const article = {
      id: url,
      category: classifyGdeltArticle(title),
      title,
      url,
      observedAt,
      sourceDomain: new URL(url).hostname.toLowerCase(),
      language: cleanText(raw.language, 16) || null,
      sourceCountry: cleanText(raw.sourcecountry, 80) || null,
      source: 'GDELT DOC 2.0',
    };
    const previous = unique.get(url);
    if (!previous || Date.parse(article.observedAt) > Date.parse(previous.observedAt)) {
      unique.set(url, article);
    }
  }

  return [...unique.values()]
    .sort((a, b) => Date.parse(b.observedAt) - Date.parse(a.observedAt))
    .slice(0, 50);
}

export function toGdeltPersistenceRows(articles) {
  return articles.map((article) => ({
    external_id: article.url,
    category: CATEGORIES.has(article.category) ? article.category : 'other',
    title: article.title,
    summary: null,
    canonical_url: article.url,
    source_domain: article.sourceDomain,
    language_code: article.language,
    source_country: article.sourceCountry,
    // GDELT seendate is a feed-observation time, not the publisher's publication time.
    published_at: null,
    observed_at: article.observedAt,
    content_hash: null,
    evidence_class: 'unverified',
    metadata: {
      provider: 'GDELT DOC 2.0',
      timestamp_kind: 'feed_observation',
      classification: 'title_keyword_rules',
    },
  }));
}

export function classifyGdeltUpstreamError(status, contentType, body) {
  const text = typeof body === 'string' ? body.toLowerCase() : '';
  const type = typeof contentType === 'string' ? contentType.toLowerCase() : '';

  if (status === 429 || /rate limit|too many requests|request quota|quota exceeded/.test(text)) {
    return 'GDELT_RATE_LIMITED';
  }
  if (status === 400 || /invalid query|query syntax|query is too broad|unsupported operator/.test(text)) {
    return 'GDELT_QUERY_REJECTED';
  }
  if (type.includes('text/html') || /^\s*</.test(text)) return 'GDELT_UPSTREAM_HTML';
  return status >= 400 ? 'GDELT_UPSTREAM_HTTP_ERROR' : 'GDELT_INVALID_RESPONSE';
}


function decodeXmlEntities(value) {
  return String(value ?? "")
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1")
    .replace(/&#x([0-9a-f]+);/gi, (_, hex) => {
      const code = Number.parseInt(hex, 16);
      return Number.isSafeInteger(code) && code >= 0 && code <= 0x10ffff ? String.fromCodePoint(code) : " ";
    })
    .replace(/&#([0-9]+);/g, (_, decimal) => {
      const code = Number.parseInt(decimal, 10);
      return Number.isSafeInteger(code) && code >= 0 && code <= 0x10ffff ? String.fromCodePoint(code) : " ";
    })
    .replace(/&nbsp;/gi, " ")
    .replace(/&quot;/gi, '"')
    .replace(/&apos;/gi, "'")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&amp;/gi, "&");
}

function readRssTag(item, tag) {
  const match = item.match(new RegExp("<" + tag + "\\b[^>]*>([\\s\\S]*?)<\\/" + tag + ">", "i"));
  return match?.[1] ?? "";
}

function cleanRssField(value, maxLength) {
  const decoded = decodeXmlEntities(value).replace(/<[^>]*>/g, " ");
  return cleanText(decoded, maxLength);
}

/**
 * Parse a bounded RSS 2.0 feed without trusting HTML, URLs, or timestamps.
 * RSS publication time and our observation time are kept separate.
 */
export function normalizeRssArticles(xml, now = Date.now(), sourceName = "BBC News", sourceCountry = null) {
  if (typeof xml !== "string" || xml.length === 0 || xml.length > 1_000_000) return [];
  const nowMs = now instanceof Date ? now.getTime() : typeof now === "string" ? Date.parse(now) : Number(now);
  if (!Number.isFinite(nowMs)) throw new TypeError("A valid observation clock is required");

  const items = [...xml.matchAll(/<item\b[^>]*>([\s\S]*?)<\/item>/gi)].slice(0, 100);
  const unique = new Map();
  for (const match of items) {
    const item = match[1];
    const title = cleanRssField(readRssTag(item, "title"), 500);
    const url = safeHttpUrl(decodeXmlEntities(readRssTag(item, "link")).trim());
    const publishedRaw = cleanRssField(readRssTag(item, "pubDate"), 120);
    const publishedMs = Date.parse(publishedRaw);
    if (!title || !url || !Number.isFinite(publishedMs) || publishedMs > nowMs + 300_000 || publishedMs < nowMs - 8 * 86_400_000) continue;

    const article = {
      id: url,
      category: classifyGdeltArticle(title),
      title,
      summary: cleanRssField(readRssTag(item, "description"), 1200) || null,
      url,
      publishedAt: new Date(publishedMs).toISOString(),
      observedAt: new Date(nowMs).toISOString(),
      sourceDomain: new URL(url).hostname.toLowerCase(),
      language: "en",
      sourceCountry,
      source: sourceName,
      provider: "BBC News RSS",
    };
    const previous = unique.get(url);
    if (!previous || Date.parse(article.publishedAt) > Date.parse(previous.publishedAt)) unique.set(url, article);
  }

  return [...unique.values()]
    .sort((a, b) => Date.parse(b.publishedAt) - Date.parse(a.publishedAt))
    .slice(0, 50);
}

export function toRssPersistenceRows(articles) {
  return articles.map((article) => ({
    external_id: article.url,
    category: CATEGORIES.has(article.category) ? article.category : "other",
    title: article.title,
    summary: article.summary || null,
    canonical_url: article.url,
    source_domain: article.sourceDomain,
    language_code: article.language || "en",
    source_country: article.sourceCountry || null,
    published_at: article.publishedAt,
    observed_at: article.observedAt,
    content_hash: null,
    evidence_class: "unverified",
    metadata: {
      provider: article.provider || "BBC News RSS",
      source_name: article.source || "BBC News",
      timestamp_kind: "publisher_publication",
      classification: "title_keyword_rules",
    },
  }));
}


function cleanOfficialText(value, maxLength) {
  if (typeof value !== 'string') return '';
  const decoded = value
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
    .replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, ' ')
    .replace(/<[^>]*>/g, ' ')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&quot;/gi, '"')
    .replace(/&apos;/gi, "'")
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&amp;/gi, '&')
    .replace(/&#(\d+);/g, (_, digits) => {
      const code = Number.parseInt(digits, 10);
      return Number.isSafeInteger(code) && code >= 0 && code <= 0x10ffff ? String.fromCodePoint(code) : ' ';
    })
    .replace(/&#x([0-9a-f]+);/gi, (_, digits) => {
      const code = Number.parseInt(digits, 16);
      return Number.isSafeInteger(code) && code >= 0 && code <= 0x10ffff ? String.fromCodePoint(code) : ' ';
    });
  return cleanText(decoded, maxLength);
}

/**
 * Normalize WHO Disease Outbreak News records.
 * This is authoritative publisher reporting, not an exhaustive outbreak census
 * and not a diagnosis or a complete epidemiological dataset.
 */
export function normalizeWhoDiseaseOutbreakNews(payload, now = Date.now()) {
  const rawItems = Array.isArray(payload?.value)
    ? payload.value
    : Array.isArray(payload)
      ? payload
      : [];
  const nowMs = now instanceof Date ? now.getTime() : typeof now === 'string' ? Date.parse(now) : Number(now);
  if (!Number.isFinite(nowMs)) throw new TypeError('A valid observation clock is required');

  const unique = new Map();
  for (const raw of rawItems) {
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) continue;
    const title = cleanOfficialText(raw.UseOverrideTitle === true ? raw.OverrideTitle : raw.Title, 500);
    const urlName = cleanOfficialText(raw.UrlName, 160);
    const publishedRaw = raw.PublicationDateAndTime || raw.PublicationDate;
    const publishedMs = typeof publishedRaw === 'string' ? Date.parse(publishedRaw) : NaN;
    if (!title || !/^[A-Za-z0-9_-]{1,160}$/.test(urlName) || !Number.isFinite(publishedMs)) continue;
    if (publishedMs > nowMs + 300000 || publishedMs < nowMs - 10 * 365 * 86400000) continue;

    const url = safeHttpUrl('https://www.who.int/emergencies/disease-outbreak-news/item/' + urlName);
    if (!url) continue;
    const recordId = cleanOfficialText(raw.DonId, 120) || cleanOfficialText(raw.Id, 80) || urlName;
    const summary = cleanOfficialText(raw.Summary, 1200) || cleanOfficialText(raw.Overview, 1200) || null;
    const article = {
      id: 'who-don-' + recordId,
      category: 'health',
      title,
      summary,
      url,
      publishedAt: new Date(publishedMs).toISOString(),
      observedAt: new Date(nowMs).toISOString(),
      sourceDomain: 'www.who.int',
      language: 'en',
      sourceCountry: null,
      source: 'WHO Disease Outbreak News',
      metadata: {
        provider: 'World Health Organization Disease Outbreak News',
        source_key: 'who-disease-outbreak-news',
        who_record_id: recordId,
        url_name: urlName,
        timestamp_kind: 'publisher_publication',
        publisher_record: true,
        coverage_limit: 'WHO Disease Outbreak News is not an exhaustive list of all events WHO is responding to.',
        clinical_use: 'situational_awareness_only',
      },
    };
    const previous = unique.get(article.id);
    if (!previous || Date.parse(article.publishedAt) > Date.parse(previous.publishedAt)) {
      unique.set(article.id, article);
    }
  }

  return [...unique.values()]
    .sort((a, b) => Date.parse(b.publishedAt) - Date.parse(a.publishedAt))
    .slice(0, 50);
}

export function toWhoDiseaseOutbreakPersistenceRows(articles) {
  return articles.map((article) => ({
    external_id: article.id,
    category: 'health',
    title: article.title,
    summary: article.summary,
    canonical_url: article.url,
    source_domain: 'www.who.int',
    language_code: 'en',
    source_country: null,
    published_at: article.publishedAt,
    observed_at: article.observedAt,
    content_hash: null,
    evidence_class: 'unverified',
    metadata: article.metadata,
  }));
}

function parseFiniteNumber(value) {
  if (typeof value !== 'string' && typeof value !== 'number') return null;
  if (typeof value === 'string' && value.trim() === '') return null;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
}

/**
 * Normalize NASA/JPL CNEOS atmospheric fireball catalog rows.
 * The catalog does not establish UAP or extraterrestrial origin.
 */
export function normalizeNasaCneosFireballs(payload, now = Date.now(), windowDays = 365) {
  if (!payload || typeof payload !== 'object' || Array.isArray(payload)) return [];
  if (payload.signature?.version !== '1.2' || payload.signature?.source !== 'NASA/JPL Fireball Data API') return [];
  if (!Array.isArray(payload.fields) || !Array.isArray(payload.data)) return [];

  const nowMs = now instanceof Date ? now.getTime() : typeof now === 'string' ? Date.parse(now) : Number(now);
  if (!Number.isFinite(nowMs)) throw new TypeError('A valid observation clock is required');
  const safeWindowDays = Number.isInteger(windowDays) ? Math.max(1, Math.min(windowDays, 3650)) : 365;
  const minimumMs = nowMs - safeWindowDays * 86400000;
  const fields = payload.fields;
  const indexes = Object.fromEntries([
    'date', 'lat', 'lat-dir', 'lon', 'lon-dir', 'alt', 'energy', 'impact-e',
  ].map((field) => [field, fields.indexOf(field)]));
  if (indexes.date < 0 || indexes.energy < 0 || indexes['impact-e'] < 0) return [];

  const unique = new Map();
  for (const row of payload.data.slice(0, 500)) {
    if (!Array.isArray(row) || row.length < fields.length) continue;
    const dateRaw = row[indexes.date];
    if (typeof dateRaw !== 'string' || !/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/.test(dateRaw)) continue;
    const observedAt = new Date(dateRaw.replace(' ', 'T') + 'Z');
    const observedMs = observedAt.getTime();
    if (!Number.isFinite(observedMs) || observedMs > nowMs + 300000 || observedMs < minimumMs) continue;

    const energy = parseFiniteNumber(row[indexes.energy]);
    const impactEnergyKt = parseFiniteNumber(row[indexes['impact-e']]);
    if (energy === null || energy <= 0 || impactEnergyKt === null || impactEnergyKt < 0) continue;

    const lat = indexes.lat >= 0 ? parseFiniteNumber(row[indexes.lat]) : null;
    const lon = indexes.lon >= 0 ? parseFiniteNumber(row[indexes.lon]) : null;
    const latDir = indexes['lat-dir'] >= 0 ? row[indexes['lat-dir']] : null;
    const lonDir = indexes['lon-dir'] >= 0 ? row[indexes['lon-dir']] : null;
    if (lat === null || lon === null || typeof latDir !== 'string' || typeof lonDir !== 'string') continue;
    const normalizedLatDir = latDir.toUpperCase();
    const normalizedLonDir = lonDir.toUpperCase();
    if (lat < 0 || lat > 90 || lon < 0 || lon > 180
      || !['N', 'S'].includes(normalizedLatDir)
      || !['E', 'W'].includes(normalizedLonDir)) continue;
    const latitude = normalizedLatDir === 'S' ? -lat : lat;
    const longitude = normalizedLonDir === 'W' ? -lon : lon;

    const altitudeKm = indexes.alt >= 0 ? parseFiniteNumber(row[indexes.alt]) : null;
    const dateKey = dateRaw.replace(/[^0-9]/g, '');
    const externalId = 'nasa-cneos-' + dateKey + '-' + energy.toString().replace('.', '_');
    const article = {
      id: externalId,
      category: 'science',
      title: 'Atmospheric fireball observation — ' + dateRaw.slice(0, 10),
      summary: 'NASA/JPL CNEOS catalog record at peak brightness. Approximate total radiated energy: '
        + energy + ' × 10^10 joules; estimated impact energy: ' + impactEnergyKt
        + ' kilotons. This atmospheric fireball record is not a UAP determination and is not evidence of extraterrestrial origin.',
      url: 'https://cneos.jpl.nasa.gov/fireballs/',
      publishedAt: null,
      observedAt: observedAt.toISOString(),
      sourceDomain: 'cneos.jpl.nasa.gov',
      language: 'en',
      sourceCountry: null,
      source: 'NASA/JPL CNEOS Fireball Data API',
      metadata: {
        provider: 'NASA/JPL CNEOS Fireball Data API',
        source_key: 'nasa-cneos-fireballs',
        event_kind: 'atmospheric_fireball',
        timestamp_kind: 'peak_brightness_utc',
        latitude,
        longitude,
        altitude_km: altitudeKm,
        total_radiated_energy_1e10_j: energy,
        estimated_impact_energy_kt: impactEnergyKt,
        dataset_version: '1.2',
        interpretation_limit: 'Atmospheric fireball catalog records are not UAP evidence or evidence of extraterrestrial origin.',
      },
    };
    if (!unique.has(article.id)) unique.set(article.id, article);
  }

  return [...unique.values()]
    .sort((a, b) => Date.parse(b.observedAt) - Date.parse(a.observedAt))
    .slice(0, 50);
}

export function toNasaCneosPersistenceRows(articles) {
  return articles.map((article) => ({
    external_id: article.id,
    category: 'science',
    title: article.title,
    summary: article.summary,
    canonical_url: article.url,
    source_domain: 'cneos.jpl.nasa.gov',
    language_code: 'en',
    source_country: null,
    published_at: null,
    observed_at: article.observedAt,
    content_hash: null,
    evidence_class: 'unverified',
    metadata: article.metadata,
  }));
}
