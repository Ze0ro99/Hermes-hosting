const MAX_COORDINATE_LAT = 90;
const MAX_COORDINATE_LNG = 180;

export function cleanSearchText(value, maxLength = 180) {
  if (typeof value !== 'string') return '';
  return value.replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, maxLength);
}

export function normalizeCoordinates(lat, lng) {
  if ((typeof lat !== 'number' && typeof lat !== 'string') || (typeof lng !== 'number' && typeof lng !== 'string')) return null;
  if ((typeof lat === 'string' && !lat.trim()) || (typeof lng === 'string' && !lng.trim())) return null;
  const latitude = typeof lat === 'number' ? lat : Number(lat);
  const longitude = typeof lng === 'number' ? lng : Number(lng);
  if (!Number.isFinite(latitude) || !Number.isFinite(longitude) ||
      latitude < -MAX_COORDINATE_LAT || latitude > MAX_COORDINATE_LAT ||
      longitude < -MAX_COORDINATE_LNG || longitude > MAX_COORDINATE_LNG) return null;
  return { lat: latitude, lng: longitude };
}

export function haversineKm(a, b) {
  const coordsA = normalizeCoordinates(a?.lat, a?.lng);
  const coordsB = normalizeCoordinates(b?.lat, b?.lng);
  if (!coordsA || !coordsB) return null;
  const radians = (degrees) => degrees * Math.PI / 180;
  const dLat = radians(coordsB.lat - coordsA.lat);
  const dLng = radians(coordsB.lng - coordsA.lng);
  const h = Math.sin(dLat / 2) ** 2 +
    Math.cos(radians(coordsA.lat)) * Math.cos(radians(coordsB.lat)) *
    Math.sin(dLng / 2) ** 2;
  return 6371.0088 * 2 * Math.atan2(Math.sqrt(h), Math.sqrt(1 - h));
}

function safeArticleUrl(value) {
  if (typeof value !== 'string' || value.length > 2048) return null;
  try {
    const url = new URL(value);
    if (!['http:', 'https:'].includes(url.protocol) || url.username || url.password) return null;
    return url.toString();
  } catch { return null; }
}

export function normalizeGdeltArticles(rawArticles, maxRecords = 12) {
  if (!Array.isArray(rawArticles)) return [];
  const records = [];
  const seen = new Set();
  for (const item of rawArticles) {
    if (!item || typeof item !== 'object') continue;
    const url = safeArticleUrl(item.url);
    const title = cleanSearchText(item.title, 500);
    if (!url || !title || seen.has(url)) continue;
    seen.add(url);
    const parsed = new URL(url);
    records.push({
      title,
      url,
      domain: parsed.hostname.toLowerCase().replace(/^www\./, ''),
      language: cleanSearchText(item.language, 40) || null,
      sourceCountry: cleanSearchText(item.sourcecountry, 80) || null,
      observedAt: typeof item.seendate === 'string' ? item.seendate : null,
    });
    if (records.length >= Math.max(1, Math.min(30, maxRecords))) break;
  }
  return records;
}

export function gradeMediaCorroboration(articles) {
  const domains = new Set((Array.isArray(articles) ? articles : []).map((item) => item?.domain).filter(Boolean));
  return {
    grade: domains.size >= 2 ? 'Plausible' : 'Speculative',
    distinctPublisherDomains: domains.size,
    explanation: domains.size >= 2
      ? 'Multiple publisher domains report related material. This is media corroboration only; syndication and shared upstream reporting have not been ruled out.'
      : 'Fewer than two distinct publisher domains were found. The claim remains uncorroborated by this media search.',
  };
}

export function findNearbyEarthquakes(features, coordinates, options = {}) {
  const center = normalizeCoordinates(coordinates?.lat, coordinates?.lng);
  if (!center || !Array.isArray(features)) return [];
  const radiusKm = Number.isFinite(options.radiusKm) ? Math.max(1, Math.min(500, options.radiusKm)) : 75;
  const maxAgeHours = Number.isFinite(options.maxAgeHours) ? Math.max(1, Math.min(168, options.maxAgeHours)) : 48;
  const now = Number.isFinite(options.now) ? options.now : Date.now();
  return features.flatMap((feature) => {
    const point = normalizeCoordinates(feature?.geometry?.coordinates?.[1], feature?.geometry?.coordinates?.[0]);
    const properties = feature?.properties;
    const timestamp = Number(properties?.time);
    if (!point || !properties || !Number.isFinite(timestamp) || timestamp <= 0 ||
        timestamp > now + 5 * 60_000 || now - timestamp > maxAgeHours * 3_600_000) return [];
    const distanceKm = haversineKm(center, point);
    if (distanceKm === null || distanceKm > radiusKm) return [];
    return [{
      id: cleanSearchText(feature.id, 160),
      title: cleanSearchText(properties.title, 400),
      place: cleanSearchText(properties.place, 250),
      magnitude: typeof properties.mag === 'number' && Number.isFinite(properties.mag) ? properties.mag : null,
      occurredAt: new Date(timestamp).toISOString(),
      distanceKm: Math.round(distanceKm * 10) / 10,
      url: safeArticleUrl(properties.url),
      coordinates: point,
    }];
  }).sort((a, b) => a.distanceKm - b.distanceKm);
}

export function buildGeoJsonFeatures(event, earthquakes = []) {
  const features = [];
  const center = normalizeCoordinates(event?.coordinates?.lat, event?.coordinates?.lng);
  if (center) {
    features.push({
      type: 'Feature',
      id: 'reported-event-location',
      geometry: { type: 'Point', coordinates: [center.lng, center.lat] },
      properties: {
        kind: 'reported-event-location',
        label: event.location,
        provenance: 'user-supplied',
        verified: false,
      },
    });
  }
  for (const quake of earthquakes) {
    features.push({
      type: 'Feature',
      id: quake.id || 'usgs-' + features.length,
      geometry: { type: 'Point', coordinates: [quake.coordinates.lng, quake.coordinates.lat] },
      properties: {
        kind: 'usgs-earthquake',
        label: quake.title,
        magnitude: quake.magnitude,
        distanceKm: quake.distanceKm,
        occurredAt: quake.occurredAt,
        sourceUrl: quake.url,
        provenance: 'USGS',
        verified: true,
      },
    });
  }
  return { type: 'FeatureCollection', features };
}
