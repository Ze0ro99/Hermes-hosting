/**
 * Styling overlays for OpenFreeMap's OpenMapTiles administrative boundary layer.
 * OpenMapTiles uses Natural Earth country borders at low zooms and OSM
 * administrative boundaries at higher zooms.
 */
const countryFilter = [
  'all',
  ['==', ['get', 'admin_level'], 2],
  ['!=', ['get', 'maritime'], 1],
  ['!=', ['get', 'disputed'], 1],
  ['!', ['has', 'claimed_by']],
];

const subdivisionFilter = [
  'all',
  ['==', ['typeof', ['get', 'admin_level']], 'number'],
  ['>=', ['get', 'admin_level'], 3],
  ['<=', ['get', 'admin_level'], 4],
  ['!=', ['get', 'maritime'], 1],
  ['!=', ['get', 'disputed'], 1],
  ['!', ['has', 'claimed_by']],
];

const disputedFilter = [
  'all',
  ['!=', ['get', 'maritime'], 1],
  ['==', ['get', 'disputed'], 1],
];

/**
 * Ordered bottom-to-top. Insert in reverse order with a fixed beforeId
 * so the casing remains beneath the country stroke.
 */
export const WORLD_BOUNDARY_LAYERS = [
  {
    id: 'fp-world-country-boundary-casing',
    type: 'line',
    source: 'openmaptiles',
    'source-layer': 'boundary',
    filter: countryFilter,
    minzoom: 0,
    paint: {
      'line-color': '#10243E',
      'line-width': ['interpolate', ['linear'], ['zoom'], 0, 1.05, 3, 1.45, 6, 2.15, 10, 2.7],
      'line-opacity': 0.88,
      'line-blur': 0.15,
    },
  },
  {
    id: 'fp-world-country-boundaries',
    type: 'line',
    source: 'openmaptiles',
    'source-layer': 'boundary',
    filter: countryFilter,
    minzoom: 0,
    paint: {
      'line-color': '#0E7490',
      'line-width': ['interpolate', ['linear'], ['zoom'], 0, 0.5, 3, 0.82, 6, 1.15, 10, 1.45],
      'line-opacity': 0.98,
    },
  },
  {
    id: 'fp-world-administrative-subdivisions',
    type: 'line',
    source: 'openmaptiles',
    'source-layer': 'boundary',
    filter: subdivisionFilter,
    minzoom: 5,
    paint: {
      'line-color': '#64748B',
      'line-width': ['interpolate', ['linear'], ['zoom'], 5, 0.35, 8, 0.7, 12, 1],
      'line-opacity': 0.58,
    },
  },
  {
    id: 'fp-world-disputed-boundaries',
    type: 'line',
    source: 'openmaptiles',
    'source-layer': 'boundary',
    filter: disputedFilter,
    minzoom: 1,
    paint: {
      'line-color': '#D97706',
      'line-width': ['interpolate', ['linear'], ['zoom'], 1, 0.7, 6, 1.15, 10, 1.5],
      'line-dasharray': [2, 1.6],
      'line-opacity': 0.92,
    },
  },
];

export function hasOpenMapTilesVectorSource(style) {
  return style?.sources?.openmaptiles?.type === 'vector';
}

export function getWorldBoundaryLayerIds() {
  return WORLD_BOUNDARY_LAYERS.map((layer) => layer.id);
}