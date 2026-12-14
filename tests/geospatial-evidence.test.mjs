import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildGeoJsonFeatures,
  findNearbyEarthquakes,
  gradeMediaCorroboration,
  haversineKm,
  normalizeCoordinates,
  normalizeGdeltArticles,
} from '../lib/geospatial-evidence.mjs';

test('coordinate normalization rejects out-of-range and non-finite values', () => {
  assert.deepEqual(normalizeCoordinates(31.95, 35.91), { lat: 31.95, lng: 35.91 });
  assert.equal(normalizeCoordinates(91, 0), null);
  assert.equal(normalizeCoordinates(0, Infinity), null);
  assert.equal(normalizeCoordinates(null, 35.91), null);
  assert.equal(normalizeCoordinates('', 35.91), null);
});

test('haversine distance is symmetric and approximately correct', () => {
  const a = { lat: 0, lng: 0 };
  const b = { lat: 0, lng: 1 };
  assert.ok(Math.abs(haversineKm(a, b) - 111.195) < 0.2);
  assert.equal(haversineKm(a, b), haversineKm(b, a));
});

test('GDELT normalization rejects unsafe URLs and duplicate links', () => {
  const articles = normalizeGdeltArticles([
    { title: 'First report', url: 'https://www.example.com/story' },
    { title: 'Duplicate', url: 'https://www.example.com/story' },
    { title: 'Unsafe', url: 'javascript:alert(1)' },
  ]);
  assert.equal(articles.length, 1);
  assert.equal(articles[0].domain, 'example.com');
});

test('media grading does not call a single publisher corroboration', () => {
  assert.equal(gradeMediaCorroboration([{ domain: 'one.example' }]).grade, 'Speculative');
  assert.equal(gradeMediaCorroboration([{ domain: 'one.example' }, { domain: 'two.example' }]).grade, 'Plausible');
});

test('nearby USGS matching uses distance and freshness bounds', () => {
  const now = Date.parse('2026-12-03T00:00:00Z');
  const features = [
    { id: 'near', geometry: { coordinates: [35.91, 31.95] }, properties: { time: now - 60_000, title: 'M 4.5', mag: 4.5, url: 'https://earthquake.usgs.gov/near' } },
    { id: 'far', geometry: { coordinates: [50, 40] }, properties: { time: now - 60_000, title: 'Far', mag: 5, url: 'https://earthquake.usgs.gov/far' } },
    { id: 'old', geometry: { coordinates: [35.91, 31.95] }, properties: { time: now - 80 * 3_600_000, title: 'Old', mag: 4, url: 'https://earthquake.usgs.gov/old' } },
  ];
  const result = findNearbyEarthquakes(features, { lat: 31.95, lng: 35.91 }, { now });
  assert.equal(result.length, 1);
  assert.equal(result[0].id, 'near');
  assert.equal(result[0].distanceKm, 0);
});

test('GeoJSON keeps supplied locations explicitly unverified', () => {
  const data = buildGeoJsonFeatures({ location: 'Amman', coordinates: { lat: 31.95, lng: 35.91 } });
  assert.equal(data.type, 'FeatureCollection');
  assert.equal(data.features[0].properties.verified, false);
  assert.equal(data.features[0].properties.provenance, 'user-supplied');
});
