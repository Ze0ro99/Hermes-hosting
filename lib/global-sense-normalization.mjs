const MAX_FUTURE_SKEW_MS = 5 * 60 * 1000;
const DEFAULT_USGS_MAX_AGE_MS = 48 * 60 * 60 * 1000;

function cleanText(value, maxLength) {
  if (typeof value !== 'string') return '';
  return value.replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, maxLength);
}

function safeHttpUrl(value) {
  if (typeof value !== 'string' || value.length > 2048) return undefined;
  try {
    const url = new URL(value);
    if (!['http:', 'https:'].includes(url.protocol) || url.username || url.password) return undefined;
    return url.toString();
  } catch {
    return undefined;
  }
}

function validCoordinates(coordinates) {
  if (!Array.isArray(coordinates) || coordinates.length < 2) return null;
  const [lng, lat] = coordinates;
  if (
    typeof lng !== 'number' ||
    typeof lat !== 'number' ||
    !Number.isFinite(lng) ||
    !Number.isFinite(lat) ||
    lng < -180 ||
    lng > 180 ||
    lat < -90 ||
    lat > 90
  ) return null;
  return { lng, lat };
}

function parseClock(now) {
  const value = now instanceof Date ? now.getTime() : typeof now === 'string' ? Date.parse(now) : Number(now);
  if (!Number.isFinite(value)) throw new TypeError('A valid observation clock is required');
  return value;
}

function dedupeLatest(records) {
  const unique = new Map();
  for (const record of records) {
    const previous = unique.get(record.id);
    if (!previous || Date.parse(record.observedAt) > Date.parse(previous.observedAt)) {
      unique.set(record.id, record);
    }
  }
  return [...unique.values()].sort((a, b) => Date.parse(b.observedAt) - Date.parse(a.observedAt));
}

export function normalizeUsgsFeatures(rawFeatures, now = Date.now(), maxRecords = 8) {
  if (!Array.isArray(rawFeatures)) return [];
  const nowMs = parseClock(now);
  const safeLimit = Number.isInteger(maxRecords) ? Math.max(0, Math.min(maxRecords, 100)) : 8;
  const records = [];

  for (const feature of rawFeatures) {
    if (!feature || typeof feature !== 'object' || Array.isArray(feature)) continue;
    const id = cleanText(feature.id, 200);
    const properties = feature.properties;
    if (!id || !properties || typeof properties !== 'object' || Array.isArray(properties)) continue;
    const coordinates = validCoordinates(feature.geometry?.coordinates);
    const sourceTime = properties.time;
    const magnitude = properties.mag;
    if (!coordinates || typeof sourceTime !== 'number' || !Number.isFinite(sourceTime)) continue;
    if (sourceTime <= 0 || sourceTime > nowMs + MAX_FUTURE_SKEW_MS || sourceTime < nowMs - DEFAULT_USGS_MAX_AGE_MS) continue;
    if (typeof magnitude !== 'number' || !Number.isFinite(magnitude)) continue;

    const observedAt = new Date(sourceTime).toISOString();
    records.push({
      id,
      magnitude,
      place: cleanText(properties.place, 250) || 'Global Seismic Zone',
      title: cleanText(properties.title, 500) || `M ${Number(magnitude.toFixed(1))} Earthquake`,
      lat: coordinates.lat,
      lng: coordinates.lng,
      observedAt,
      url: safeHttpUrl(properties.url),
    });
  }

  return dedupeLatest(records).slice(0, safeLimit);
}

export function normalizeEonetEvents(rawEvents, now = Date.now(), maxRecords = 20) {
  if (!Array.isArray(rawEvents)) return [];
  const nowMs = parseClock(now);
  const safeLimit = Number.isInteger(maxRecords) ? Math.max(0, Math.min(maxRecords, 100)) : 20;
  const records = [];

  for (const event of rawEvents) {
    if (!event || typeof event !== 'object' || Array.isArray(event)) continue;
    const id = cleanText(event.id, 200);
    const title = cleanText(event.title, 500);
    if (!id || !title || !Array.isArray(event.geometry)) continue;

    const geometries = event.geometry.flatMap((item) => {
      if (!item || typeof item !== 'object' || Array.isArray(item)) return [];
      const coordinates = validCoordinates(item.coordinates);
      const dateMs = typeof item.date === 'string' ? Date.parse(item.date) : NaN;
      if (!coordinates || !Number.isFinite(dateMs) || dateMs <= 0 || dateMs > nowMs + MAX_FUTURE_SKEW_MS) return [];
      return [{ ...coordinates, observedAt: new Date(dateMs).toISOString(), dateMs }];
    }).sort((a, b) => b.dateMs - a.dateMs);

    const latest = geometries[0];
    if (!latest) continue;
    const categoryTitle = Array.isArray(event.categories)
      ? cleanText(event.categories.find((item) => item && typeof item.title === 'string')?.title, 120) || 'Natural Hazard'
      : 'Natural Hazard';

    records.push({
      id,
      title,
      categoryTitle,
      lat: latest.lat,
      lng: latest.lng,
      observedAt: latest.observedAt,
      url: safeHttpUrl(event.link),
    });
  }

  return dedupeLatest(records).slice(0, safeLimit);
}

export function classifyEonetHazard(title) {
  const value = cleanText(title, 500).toLowerCase();
  if (/wildfire|fire/.test(value)) return 'wildfire';
  if (/flood/.test(value)) return 'flood';
  if (/storm|hurricane|cyclone|typhoon/.test(value)) return 'storm';
  if (/volcano|volcanic/.test(value)) return 'volcano';
  if (/tsunami/.test(value)) return 'tsunami';
  if (/drought/.test(value)) return 'drought';
  return 'other';
}

export function toUsgsHazardPersistenceRows(signals, observedAt) {
  if (!Array.isArray(signals)) return [];
  const timestamp = new Date(parseClock(observedAt)).toISOString();
  return signals.filter((signal) => signal?.source === 'USGS_Seismic').map((signal) => ({
    external_id: cleanText(signal.id, 220).replace(/^usgs-/, ''),
    hazard_type: 'earthquake',
    title: cleanText(signal.title, 500),
    description: null,
    severity_label: cleanText(signal.severityLabel, 80),
    magnitude: signal.magnitudeOrSeverity,
    latitude: signal.lat,
    longitude: signal.lng,
    location_label: cleanText(signal.locationName, 250),
    occurred_at: signal.publishedAtIso,
    observed_at: timestamp,
    source_url: safeHttpUrl(signal.url) || 'https://earthquake.usgs.gov/',
    status: 'active',
    properties: { provider: 'USGS', signal_category: signal.category },
  })).filter((row) => row.external_id && row.title && Number.isFinite(row.magnitude) &&
    Number.isFinite(row.latitude) && Number.isFinite(row.longitude) &&
    Number.isFinite(Date.parse(row.occurred_at)));
}

export function toEonetHazardPersistenceRows(signals, observedAt) {
  if (!Array.isArray(signals)) return [];
  const timestamp = new Date(parseClock(observedAt)).toISOString();
  return signals.filter((signal) => signal?.source === 'NASA_EONET').map((signal) => ({
    external_id: cleanText(signal.id, 220).replace(/^eonet-/, ''),
    hazard_type: classifyEonetHazard(signal.title),
    title: cleanText(signal.title, 500),
    description: null,
    severity_label: cleanText(signal.severityLabel, 100) || 'Unrated (NASA EONET)',
    magnitude: null,
    latitude: signal.lat,
    longitude: signal.lng,
    location_label: cleanText(signal.locationName, 250),
    occurred_at: signal.publishedAtIso,
    observed_at: timestamp,
    source_url: safeHttpUrl(signal.url) || 'https://eonet.gsfc.nasa.gov/',
    status: 'active',
    properties: { provider: 'NASA EONET', geometry_is_event_location: true },
  })).filter((row) => row.external_id && row.title &&
    Number.isFinite(row.latitude) && Number.isFinite(row.longitude) &&
    Number.isFinite(Date.parse(row.occurred_at)));
}


function cleanIdentifier(value, maxLength) {
  if (typeof value === 'string') return cleanText(value, maxLength);
  if (typeof value === 'number' && Number.isSafeInteger(value) && value >= 0) return String(value);
  return '';
}

function firstDefined(object, names) {
  if (!object || typeof object !== 'object' || Array.isArray(object)) return undefined;
  for (const name of names) {
    if (Object.prototype.hasOwnProperty.call(object, name) && object[name] !== null && object[name] !== undefined) {
      return object[name];
    }
  }
  return undefined;
}

function boolValue(value) {
  if (value === true || value === 1) return true;
  if (value === false || value === 0) return false;
  if (typeof value === 'string') {
    const normalized = value.trim().toLowerCase();
    if (['true', '1', 'yes'].includes(normalized)) return true;
    if (['false', '0', 'no'].includes(normalized)) return false;
  }
  return null;
}

function parseGdacsTimestamp(value) {
  if (typeof value !== 'string') return NaN;
  const normalized = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?$/.test(value)
    ? value + 'Z'
    : value;
  return Date.parse(normalized);
}

function gdacsHazardType(value) {
  const code = cleanText(value, 8).toUpperCase();
  if (code === 'EQ') return 'earthquake';
  if (code === 'TC') return 'storm';
  if (code === 'FL') return 'flood';
  if (code === 'VO') return 'volcano';
  if (code === 'WF' || code === 'FF') return 'wildfire';
  if (code === 'DR') return 'drought';
  if (code === 'TS') return 'tsunami';
  return 'other';
}

function gdacsEventTypeName(code) {
  const names = {
    EQ: 'Earthquake',
    TC: 'Tropical cyclone',
    FL: 'Flood',
    VO: 'Volcano',
    WF: 'Wildfire',
    FF: 'Forest fire',
    DR: 'Drought',
    TS: 'Tsunami',
  };
  return names[cleanText(code, 8).toUpperCase()] || 'Natural disaster';
}

/**
 * Normalize current GDACS GeoJSON event features.
 * GDACS alert levels are preserved as provider categories; the provider's
 * alert score and hazard-specific severity values are not converted into
 * a universal magnitude or probability.
 */
export function normalizeGdacsFeatures(rawFeatures, now = Date.now(), maxRecords = 100) {
  if (!Array.isArray(rawFeatures)) return [];
  const nowMs = parseClock(now);
  const safeLimit = Number.isInteger(maxRecords) ? Math.max(0, Math.min(maxRecords, 100)) : 100;
  const records = [];

  for (const feature of rawFeatures) {
    if (!feature || typeof feature !== 'object' || Array.isArray(feature)) continue;
    const properties = feature.properties;
    if (!properties || typeof properties !== 'object' || Array.isArray(properties)) continue;
    const eventId = cleanIdentifier(firstDefined(properties, ['eventid', 'eventId', 'event_id', 'eventID']), 80);
    const eventType = cleanText(firstDefined(properties, ['eventtype', 'eventType', 'event_type']), 8).toUpperCase();
    const episodeId = cleanIdentifier(firstDefined(properties, ['episodeid', 'episodeId', 'episode_id']), 80);
    const current = boolValue(firstDefined(properties, ['iscurrent', 'isCurrent', 'is_current']));
    if (!eventId || !/^[A-Z]{2}$/.test(eventType) || current !== true) continue;

    let coordinates = null;
    if (feature.geometry?.type === 'Point') {
      coordinates = validCoordinates(feature.geometry.coordinates);
    } else if (!feature.geometry && Array.isArray(properties.coordinates)) {
      coordinates = validCoordinates(properties.coordinates);
    }
    if (!coordinates) continue;

    const fromRaw = firstDefined(properties, ['fromdate', 'fromDate', 'from_date']);
    const toRaw = firstDefined(properties, ['todate', 'toDate', 'to_date']);
    const fromMs = parseGdacsTimestamp(fromRaw);
    const toMs = parseGdacsTimestamp(toRaw);
    const modifiedRaw = firstDefined(properties, ['datemodified', 'dateModified', 'date_modified']);
    const modifiedMs = parseGdacsTimestamp(modifiedRaw);
    const eventMs = Number.isFinite(fromMs) ? fromMs : modifiedMs;
    if (!Number.isFinite(eventMs) || eventMs <= 0 || eventMs > nowMs + MAX_FUTURE_SKEW_MS) continue;
    // GDACS iscurrent identifies the latest active episode. Do not interpret
    // todate as an end time for instantaneous events such as earthquakes:
    // their todate commonly equals fromdate even while iscurrent remains true.
    // The upstream query is time-bounded and current-state is provider-owned.

    const rawAlert = cleanText(firstDefined(properties, ['alertlevel', 'alertLevel', 'alert_level']), 24);
    const alertLevel = ['green', 'orange', 'red'].includes(rawAlert.toLowerCase())
      ? rawAlert.toLowerCase()
      : 'unknown';
    const alertScoreRaw = firstDefined(properties, ['alertscore', 'alertScore', 'alert_score']);
    const alertScore = typeof alertScoreRaw === 'number' && Number.isFinite(alertScoreRaw)
      && alertScoreRaw >= 0 && alertScoreRaw <= 3 ? alertScoreRaw : null;
    const severity = firstDefined(properties, ['severitydata', 'severityData', 'severity_data']);
    const severityObject = severity && typeof severity === 'object' && !Array.isArray(severity) ? severity : {};
    const severityValueRaw = firstDefined(severityObject, ['severity', 'value']);
    const severityValue = typeof severityValueRaw === 'number' && Number.isFinite(severityValueRaw)
      ? severityValueRaw : null;
    const severityText = cleanText(firstDefined(severityObject, ['severitytext', 'severityText', 'text']), 120);
    const severityUnit = cleanText(firstDefined(severityObject, ['severityunit', 'severityUnit', 'unit']), 40);
    const eventName = cleanText(firstDefined(properties, ['name', 'title', 'eventname', 'eventName']), 400);
    const country = cleanText(firstDefined(properties, ['country', 'countries', 'location']), 180);
    const iso3 = cleanText(firstDefined(properties, ['iso3', 'iso_3']), 3).toUpperCase() || null;
    const description = cleanText(firstDefined(properties, ['description', 'summary', 'comment']), 1200) || null;
    const rawUrl = firstDefined(properties, ['reporturl', 'reportUrl', 'link', 'url', 'detailsUrl']);
    const nestedUrl = rawUrl && typeof rawUrl === 'object' && !Array.isArray(rawUrl)
      ? firstDefined(rawUrl, ['report', 'details', 'geometry'])
      : undefined;
    const url = safeHttpUrl(rawUrl) || safeHttpUrl(nestedUrl)
      || 'https://www.gdacs.org/feed_reference.aspx';
    const externalId = 'gdacs-' + eventId + (episodeId ? '-' + episodeId : '');
    const title = eventName || gdacsEventTypeName(eventType) + ' alert ' + eventId;
    const record = {
      id: externalId,
      eventId,
      episodeId: episodeId || null,
      eventType,
      hazardType: gdacsHazardType(eventType),
      eventTypeName: gdacsEventTypeName(eventType),
      title,
      description,
      alertLevel,
      alertScore,
      severityValue,
      severityText: severityText || null,
      severityUnit: severityUnit || null,
      country: country || null,
      iso3,
      lat: coordinates.lat,
      lng: coordinates.lng,
      occurredAt: new Date(eventMs).toISOString(),
      endAt: Number.isFinite(toMs) ? new Date(toMs).toISOString() : null,
      observedAt: Number.isFinite(modifiedMs) ? new Date(modifiedMs).toISOString() : new Date(nowMs).toISOString(),
      url,
    };
    records.push(record);
  }

  return dedupeLatest(records).slice(0, safeLimit);
}

export function toGdacsHazardPersistenceRows(events, observedAt) {
  if (!Array.isArray(events)) return [];
  const timestamp = new Date(parseClock(observedAt)).toISOString();
  return events.map((event) => ({
    external_id: cleanText(event.id, 220),
    hazard_type: gdacsHazardType(event.eventType),
    title: cleanText(event.title, 500),
    description: cleanText(event.description, 1200) || null,
    severity_label: event.alertLevel === 'unknown'
      ? 'GDACS alert level unavailable'
      : 'GDACS ' + event.alertLevel.toUpperCase() + ' alert',
    magnitude: null,
    latitude: event.lat,
    longitude: event.lng,
    location_label: cleanText(event.country, 180) || 'Global event area',
    occurred_at: event.occurredAt,
    observed_at: timestamp,
    source_url: safeHttpUrl(event.url) || 'https://www.gdacs.org/feed_reference.aspx',
    status: 'active',
    properties: {
      provider: 'GDACS',
      event_id: event.eventId,
      episode_id: event.episodeId,
      event_type: event.eventType,
      alert_level: event.alertLevel,
      alert_score: event.alertScore,
      provider_severity_value: event.severityValue,
      provider_severity_text: event.severityText,
      provider_severity_unit: event.severityUnit,
      country: event.country,
      iso3: event.iso3,
      event_end_at: event.endAt,
      is_current: true,
      interpretation_limit: 'GDACS alert categories are provider-defined and are not a universal probability, magnitude, or forecast.',
    },
  })).filter((row) => row.external_id && row.title &&
    Number.isFinite(row.latitude) && Number.isFinite(row.longitude) &&
    Number.isFinite(Date.parse(row.occurred_at)));
}


export function summarizeGdacsFeatures(features, normalizedCount) {
  const safeFeatures = Array.isArray(features) ? features : [];
  const allowed = [
    'eventid', 'event_id', 'eventId',
    'eventtype', 'event_type', 'eventType',
    'episodeid', 'episode_id', 'episodeId',
    'name', 'eventname', 'event_name', 'eventName',
    'iscurrent', 'is_current', 'isCurrent',
    'alertlevel', 'alert_level', 'alertLevel',
    'fromdate', 'from_date', 'fromDate',
    'todate', 'to_date', 'toDate',
    'datemodified', 'date_modified', 'dateModified',
    'country', 'iso3',
    'reportUrl', 'reporturl', 'detailsUrl',
  ];
  const samples = safeFeatures.slice(0, 3).map((feature) => {
    const properties = feature?.properties && typeof feature.properties === 'object'
      && !Array.isArray(feature.properties) ? feature.properties : {};
    const selected = {};
    for (const key of allowed) {
      if (Object.prototype.hasOwnProperty.call(properties, key)) {
        const value = properties[key];
        selected[key] = typeof value === 'string' || typeof value === 'number' || typeof value === 'boolean'
          ? String(value).slice(0, 180)
          : value === null ? null : Array.isArray(value) ? '[array]' : '[object]';
      }
    }
    return {
      geometryType: typeof feature?.geometry?.type === 'string' ? feature.geometry.type : 'none',
      propertyKeys: Object.keys(properties).slice(0, 60),
      selectedProperties: selected,
      coordinateShape: Array.isArray(feature?.geometry?.coordinates)
        ? feature.geometry.coordinates.length === 0
          ? 'none'
          : Array.isArray(feature.geometry.coordinates[0])
            ? Array.isArray(feature.geometry.coordinates[0][0]) ? 'nested-3d' : 'nested-2d'
            : 'flat'
        : 'none',
    };
  });
  return {
    upstreamFeatureCount: safeFeatures.length,
    normalizedEventCount: Number.isSafeInteger(normalizedCount) && normalizedCount >= 0 ? normalizedCount : 0,
    rejectedFeatureCount: Math.max(0, safeFeatures.length - (Number.isSafeInteger(normalizedCount) && normalizedCount >= 0 ? normalizedCount : 0)),
    sampleFeatures: samples,
  };
}
