import test from 'node:test';
import assert from 'node:assert/strict';
import { NASA_GIBS_IMAGERY } from '../lib/nasa-gibs-imagery.mjs';

test('NASA GIBS VIIRS NOAA-20 imagery uses the documented public Web Mercator WMTS XYZ endpoint', () => {
  assert.equal(NASA_GIBS_IMAGERY.product, 'VIIRS_NOAA20_CorrectedReflectance_TrueColor');
  assert.equal(NASA_GIBS_IMAGERY.tileMatrixSet, 'GoogleMapsCompatible_Level9');
  assert.match(NASA_GIBS_IMAGERY.tileUrl, /^https:\/\/gibs\.earthdata\.nasa\.gov\/wmts\/epsg3857\/best\//);
  assert.match(NASA_GIBS_IMAGERY.tileUrl, /\/default\/default\/GoogleMapsCompatible_Level9\/\{z\}\/\{y\}\/\{x\}\.jpeg$/);
  assert.equal(NASA_GIBS_IMAGERY.minZoom, 1);
  assert.equal(NASA_GIBS_IMAGERY.maxZoom, 9);
  assert.equal(NASA_GIBS_IMAGERY.tileSize, 256);
});

test('NASA imagery attribution is explicit and the layer has no API key dependency', () => {
  assert.match(NASA_GIBS_IMAGERY.attribution, /NASA Global Imagery Browse Services/);
  assert.match(NASA_GIBS_IMAGERY.attribution, /NOAA-20\/VIIRS/);
  assert.equal(Object.hasOwn(NASA_GIBS_IMAGERY, 'apiKey'), false);
});
