import test from 'node:test';
import assert from 'node:assert/strict';
import {
  normalizeUsgsFeatures,
  normalizeEonetEvents,
  normalizeGdacsFeatures,
  summarizeGdacsFeatures,
  classifyEonetHazard,
  toUsgsHazardPersistenceRows,
  toEonetHazardPersistenceRows,
  toGdacsHazardPersistenceRows,
} from '../lib/global-sense-normalization.mjs';

const now = Date.parse('2026-11-30T10:00:00.000Z');
const recent = '2026-11-30T09:55:00.000Z';

function usgsFeature(id, overrides = {}) {
  return {
    id,
    properties: {
      mag: 4.8,
      place: '12 km north of Example',
      time: Date.parse(recent),
      title: 'M 4.8 - Example earthquake',
      url: `https://earthquake.usgs.gov/earthquakes/eventpage/${id}`,
      ...overrides.properties,
    },
    geometry: { coordinates: [-70.5, 35.25, 10], ...overrides.geometry },
  };
}

function eonetEvent(id, overrides = {}) {
  return {
    id,
    title: 'Wildfire in Example',
    link: `https://eonet.gsfc.nasa.gov/api/v3/events/${id}`,
    categories: [{ id: 'wildfires', title: 'Wildfires' }],
    geometry: [{ date: recent, coordinates: [-120.5, 40.2] }],
    ...overrides,
  };
}

test('normalizes valid USGS GeoJSON records and converts source time to ISO', () => {
  const [record] = normalizeUsgsFeatures([usgsFeature('us7000abc')], now);
  assert.equal(record.id, 'us7000abc');
  assert.equal(record.magnitude, 4.8);
  assert.equal(record.lat, 35.25);
  assert.equal(record.lng, -70.5);
  assert.equal(record.observedAt, recent);
  assert.equal(record.url, 'https://earthquake.usgs.gov/earthquakes/eventpage/us7000abc');
});

test('rejects malformed USGS coordinates, missing values, invalid timestamps and non-finite magnitude', () => {
  const records = normalizeUsgsFeatures([
    usgsFeature('bad-lat', { geometry: { coordinates: [10, 91, 0] } }),
    usgsFeature('bad-lng', { geometry: { coordinates: [181, 20, 0] } }),
    usgsFeature('missing-time', { properties: { time: null } }),
    usgsFeature('future', { properties: { time: now + 10 * 60 * 1000 } }),
    usgsFeature('stale', { properties: { time: now - 49 * 60 * 60 * 1000 } }),
    usgsFeature('bad-mag', { properties: { mag: Number.NaN } }),
    { id: 'missing-geometry', properties: { mag: 5, time: now } },
    null,
  ], now);
  assert.deepEqual(records, []);
});

test('USGS duplicate IDs keep the newest source observation and output is bounded', () => {
  const many = Array.from({ length: 12 }, (_, index) => usgsFeature(`us7000-${index}`));
  const records = normalizeUsgsFeatures([
    usgsFeature('duplicate', { properties: { time: now - 10 * 60 * 1000, title: 'Older' } }),
    usgsFeature('duplicate', { properties: { time: now - 2 * 60 * 1000, title: 'Newer' } }),
    ...many,
  ], now, 5);
  assert.equal(records.length, 5);
  assert.equal(records[0].id, 'duplicate');
  assert.equal(records[0].title, 'Newer');
  assert.equal(records[0].observedAt, '2026-11-30T09:58:00.000Z');
});

test('USGS text is sanitized and unsafe source URLs are omitted', () => {
  const [record] = normalizeUsgsFeatures([
    usgsFeature('clean', {
      properties: {
        title: '  M 4.8\u0000\nExample   event ',
        place: '',
        url: 'https://user:pass@example.org/event',
      },
    }),
  ], now);
  assert.equal(record.title, 'M 4.8 Example event');
  assert.equal(record.place, 'Global Seismic Zone');
  assert.equal(record.url, undefined);
});

test('normalizes NASA EONET and selects the newest valid geometry timestamp', () => {
  const [record] = normalizeEonetEvents([
    eonetEvent('EONET_1', {
      geometry: [
        { date: '2026-11-30T08:00:00.000Z', coordinates: [-121, 39] },
        { date: '2026-11-30T09:00:00.000Z', coordinates: [-120.5, 40.2] },
        { date: '2026-11-30T11:00:00.000Z', coordinates: [-120, 41] },
      ],
    }),
  ], now);
  assert.equal(record.id, 'EONET_1');
  assert.equal(record.title, 'Wildfire in Example');
  assert.equal(record.categoryTitle, 'Wildfires');
  assert.equal(record.lat, 40.2);
  assert.equal(record.lng, -120.5);
  assert.equal(record.observedAt, '2026-11-30T09:00:00.000Z');
});

test('rejects NASA EONET events without valid title, coordinates or non-future source time', () => {
  assert.deepEqual(normalizeEonetEvents([
    eonetEvent('bad-coordinates', { geometry: [{ date: recent, coordinates: [181, 10] }] }),
    eonetEvent('future', { geometry: [{ date: '2026-11-30T11:00:00.000Z', coordinates: [10, 20] }] }),
    eonetEvent('missing-date', { geometry: [{ coordinates: [10, 20] }] }),
    eonetEvent('empty-title', { title: '  ' }),
    eonetEvent('empty-geometry', { geometry: [] }),
  ], now), []);
});

test('NASA EONET duplicate IDs keep the latest valid event geometry', () => {
  const records = normalizeEonetEvents([
    eonetEvent('same', { geometry: [{ date: '2026-11-30T08:00:00.000Z', coordinates: [1, 2] }] }),
    eonetEvent('same', { geometry: [{ date: '2026-11-30T09:00:00.000Z', coordinates: [3, 4] }] }),
  ], now);
  assert.equal(records.length, 1);
  assert.equal(records[0].lng, 3);
  assert.equal(records[0].lat, 4);
  assert.equal(records[0].observedAt, '2026-11-30T09:00:00.000Z');
});

test('classifies NASA hazard labels without assigning a numeric severity', () => {
  assert.equal(classifyEonetHazard('Wildfire detected'), 'wildfire');
  assert.equal(classifyEonetHazard('River flood alert'), 'flood');
  assert.equal(classifyEonetHazard('Cyclone approach'), 'storm');
  assert.equal(classifyEonetHazard('Volcanic activity'), 'volcano');
  assert.equal(classifyEonetHazard('Tsunami advisory'), 'tsunami');
  assert.equal(classifyEonetHazard('Drought conditions'), 'drought');
  assert.equal(classifyEonetHazard('Unknown natural event'), 'other');
});

test('USGS persistence preserves event time and independent observation time', () => {
  const [signal] = normalizeUsgsFeatures([usgsFeature('us7000abc')], now);
  const [row] = toUsgsHazardPersistenceRows([{
    id: `usgs-${signal.id}`,
    source: 'USGS_Seismic',
    title: signal.title,
    severityLabel: 'M4.8',
    magnitudeOrSeverity: signal.magnitude,
    lat: signal.lat,
    lng: signal.lng,
    locationName: signal.place,
    publishedAtIso: signal.observedAt,
    category: 'seismic',
    url: signal.url,
  }], now);
  assert.equal(row.external_id, 'us7000abc');
  assert.equal(row.occurred_at, recent);
  assert.equal(row.observed_at, '2026-11-30T10:00:00.000Z');
  assert.equal(row.properties.provider, 'USGS');
});

test('NASA persistence uses null magnitude and explicit unrated severity', () => {
  const [signal] = normalizeEonetEvents([eonetEvent('EONET_1')], now).map((record) => ({
    id: `eonet-${record.id}`,
    source: 'NASA_EONET',
    title: record.title,
    severityLabel: 'Unrated (NASA EONET)',
    magnitudeOrSeverity: 0,
    lat: record.lat,
    lng: record.lng,
    locationName: `${record.categoryTitle} event geometry`,
    publishedAtIso: record.observedAt,
    url: record.url,
  }));
  const [row] = toEonetHazardPersistenceRows([signal], now);
  assert.equal(row.external_id, 'EONET_1');
  assert.equal(row.hazard_type, 'wildfire');
  assert.equal(row.magnitude, null);
  assert.equal(row.severity_label, 'Unrated (NASA EONET)');
  assert.equal(row.occurred_at, recent);
  assert.equal(row.observed_at, '2026-11-30T10:00:00.000Z');
  assert.equal(row.properties.geometry_is_event_location, true);
});

test('persistence helpers reject malformed signal rows instead of storing them', () => {
  assert.deepEqual(toUsgsHazardPersistenceRows([{ id: 'usgs-', source: 'USGS_Seismic' }], now), []);
  assert.deepEqual(toEonetHazardPersistenceRows([{ id: 'eonet-', source: 'NASA_EONET' }], now), []);
  assert.throws(() => normalizeUsgsFeatures([], 'not-a-clock'));
});


function gdacsFeature(overrides = {}) {
  const { properties: propertyOverrides = {}, geometry: geometryOverride, ...featureOverrides } = overrides;
  return {
    type: 'Feature',
    geometry: geometryOverride || { type: 'Point', coordinates: [35.5, 31.8] },
    properties: {
      eventid: 1001234,
      episodeid: 2,
      eventtype: 'FL',
      eventname: 'Example flash flood',
      alertlevel: 'Orange',
      alertscore: 2.1,
      iscurrent: 'true',
      fromdate: '2026-11-29T08:00:00Z',
      todate: '2026-12-05T00:00:00Z',
      datemodified: '2026-12-03T06:00:00Z',
      country: 'Jordan',
      iso3: 'JOR',
      severitydata: { severity: 120, severitytext: 'Affected population', severityunit: 'people' },
      ...propertyOverrides,
    },
    ...featureOverrides,
  };
}

test('normalizes current GDACS GeoJSON events and preserves provider alert categories', () => {
  const [event] = normalizeGdacsFeatures([gdacsFeature()], Date.parse('2026-12-03T07:00:00Z'));
  assert.equal(event.eventId, '1001234');
  assert.equal(event.episodeId, '2');
  assert.equal(event.eventType, 'FL');
  assert.equal(event.hazardType, 'flood');
  assert.equal(event.alertLevel, 'orange');
  assert.equal(event.alertScore, 2.1);
  assert.equal(event.severityValue, 120);
  assert.equal(event.lat, 31.8);
  assert.equal(event.lng, 35.5);
  assert.equal(event.country, 'Jordan');
  assert.equal(event.iso3, 'JOR');
  assert.equal(event.occurredAt, '2026-11-29T08:00:00.000Z');
});

test('rejects GDACS non-current, expired, malformed and non-point features without coordinates', () => {
  const now = Date.parse('2026-12-03T07:00:00Z');
  assert.deepEqual(normalizeGdacsFeatures([
    gdacsFeature({ properties: { iscurrent: 'false' } }),
    gdacsFeature({ properties: { iscurrent: 'false', todate: '2026-12-02T00:00:00Z' } }),
    gdacsFeature({ geometry: { type: 'Polygon', coordinates: [] } }),
    gdacsFeature({ geometry: { type: 'Point', coordinates: [181, 10] } }),
    gdacsFeature({ properties: { fromdate: '2026-11-01T00:00:00Z', iscurrent: 'false' } }),
    gdacsFeature({ properties: { eventid: '' } }),
  ], now), []);
});

test('GDACS alert score and hazard-specific severity are not coerced into a universal magnitude', () => {
  const [event] = normalizeGdacsFeatures([gdacsFeature()], Date.parse('2026-12-03T07:00:00Z'));
  const [row] = toGdacsHazardPersistenceRows([event], '2026-12-03T07:01:00Z');
  assert.equal(row.hazard_type, 'flood');
  assert.equal(row.severity_label, 'GDACS ORANGE alert');
  assert.equal(row.magnitude, null);
  assert.equal(row.properties.alert_score, 2.1);
  assert.equal(row.properties.provider_severity_value, 120);
  assert.equal(row.occurred_at, '2026-11-29T08:00:00.000Z');
  assert.equal(row.observed_at, '2026-12-03T07:01:00.000Z');
  assert.equal(row.source_url, 'https://www.gdacs.org/feed_reference.aspx');
});

test('GDACS persistence rejects missing coordinates and malformed source timestamps', () => {
  assert.deepEqual(toGdacsHazardPersistenceRows([{
    id: 'gdacs-bad', eventType: 'EQ', title: 'Bad', alertLevel: 'red',
    lat: null, lng: null, occurredAt: 'not-a-date',
  }], '2026-12-03T07:01:00Z'), []);
});


test('GDACS diagnostics distinguish an empty provider response from rejected source features', () => {
  const empty = summarizeGdacsFeatures([], 0);
  assert.equal(empty.upstreamFeatureCount, 0);
  assert.equal(empty.normalizedEventCount, 0);
  assert.equal(empty.rejectedFeatureCount, 0);
  assert.deepEqual(empty.sampleFeatures, []);

  const rejected = summarizeGdacsFeatures([{
    type: 'Feature',
    geometry: { type: 'MultiPolygon', coordinates: [] },
    properties: { eventid: 1234, eventtype: 'EQ', iscurrent: 'true', name: 'Example' },
  }], 0);
  assert.equal(rejected.upstreamFeatureCount, 1);
  assert.equal(rejected.normalizedEventCount, 0);
  assert.equal(rejected.rejectedFeatureCount, 1);
  assert.equal(rejected.sampleFeatures[0].geometryType, 'MultiPolygon');
  assert.equal(rejected.sampleFeatures[0].selectedProperties.eventid, '1234');
  assert.equal(rejected.sampleFeatures[0].selectedProperties.iscurrent, 'true');
  assert.equal(rejected.sampleFeatures[0].coordinateShape, 'none');
});


test('retains current instantaneous GDACS earthquakes when provider todate equals fromdate', () => {
  const raw = {
    type: 'Feature',
    bbox: [-102.7044, -35.7254, -102.7044, -35.7254],
    geometry: { type: 'Point', coordinates: [-102.7044, -35.7254] },
    properties: {
      eventtype: 'EQ',
      eventid: 1580692,
      episodeid: 1750363,
      eventname: '',
      name: 'Earthquake in Southeast Of Easter Island',
      description: 'Earthquake in Southeast Of Easter Island',
      url: {
        geometry: 'https://www.gdacs.org/gdacsapi/api/polygons/getgeometry?eventtype=EQ&eventid=1580692&episodeid=1750363',
        report: 'https://www.gdacs.org/report.aspx?eventid=1580692&episodeid=1750363&eventtype=EQ',
        details: 'https://www.gdacs.org/gdacsapi/api/events/geteventdata?eventtype=EQ&eventid=1580692',
      },
      alertlevel: 'Green',
      alertscore: 1,
      iscurrent: 'true',
      country: 'Southeast Of Easter Island',
      fromdate: '2026-12-03T02:57:05',
      todate: '2026-12-03T02:57:05',
      datemodified: '2026-12-03T05:02:10',
      iso3: '',
      severitydata: { severity: 5.6, severitytext: 'Magnitude 5.6M, Depth:10km', severityunit: 'M' },
    },
  };
  const [event] = normalizeGdacsFeatures([raw], Date.parse('2026-12-03T05:39:38Z'));
  assert.equal(event.eventId, '1580692');
  assert.equal(event.episodeId, '1750363');
  assert.equal(event.title, 'Earthquake in Southeast Of Easter Island');
  assert.equal(event.alertLevel, 'green');
  assert.equal(event.lat, -35.7254);
  assert.equal(event.lng, -102.7044);
  assert.equal(event.occurredAt, '2026-12-03T02:57:05.000Z');
  assert.equal(event.observedAt, '2026-12-03T05:02:10.000Z');
  assert.equal(event.endAt, '2026-12-03T02:57:05.000Z');
  assert.equal(event.url, 'https://www.gdacs.org/report.aspx?eventid=1580692&episodeid=1750363&eventtype=EQ');
});
