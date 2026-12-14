import test from 'node:test';
import assert from 'node:assert/strict';
import {
  WORLD_BOUNDARY_LAYERS,
  getWorldBoundaryLayerIds,
  hasOpenMapTilesVectorSource,
} from '../lib/world-boundary-style.mjs';

test('global boundary overlays use the OpenFreeMap OpenMapTiles vector boundary layer', () => {
  assert.equal(WORLD_BOUNDARY_LAYERS.length, 4);
  for (const layer of WORLD_BOUNDARY_LAYERS) {
    assert.equal(layer.type, 'line');
    assert.equal(layer.source, 'openmaptiles');
    assert.equal(layer['source-layer'], 'boundary');
    assert.ok(Array.isArray(layer.filter));
  }
});

test('country borders cover admin level 2 from world zoom while retaining status metadata', () => {
  const country = WORLD_BOUNDARY_LAYERS.find((layer) => layer.id === 'fp-world-country-boundaries');
  assert.equal(country.minzoom, 0);
  assert.ok(JSON.stringify(country.filter).includes('admin_level'));
  assert.ok(JSON.stringify(country.filter).includes('maritime'));
  assert.ok(JSON.stringify(country.filter).includes('claimed_by'));
  assert.ok(WORLD_BOUNDARY_LAYERS.some((layer) => layer.id === 'fp-world-disputed-boundaries'));
});

test('subnational boundaries are enabled only at detailed zoom levels', () => {
  const subdivisions = WORLD_BOUNDARY_LAYERS.find((layer) => layer.id === 'fp-world-administrative-subdivisions');
  assert.equal(subdivisions.minzoom, 5);
  assert.ok(JSON.stringify(subdivisions.filter).includes('admin_level'));
});

test('boundary layer IDs remain stable for safe MapLibre initialization', () => {
  assert.deepEqual(getWorldBoundaryLayerIds(), [
    'fp-world-country-boundary-casing',
    'fp-world-country-boundaries',
    'fp-world-administrative-subdivisions',
    'fp-world-disputed-boundaries',
  ]);
});

test('map initialization guards against styles without the OpenMapTiles vector source', () => {
  assert.equal(hasOpenMapTilesVectorSource({ sources: { openmaptiles: { type: 'vector' } } }), true);
  assert.equal(hasOpenMapTilesVectorSource({ sources: { openmaptiles: { type: 'raster' } } }), false);
  assert.equal(hasOpenMapTilesVectorSource({ sources: {} }), false);
  assert.equal(hasOpenMapTilesVectorSource(null), false);
});