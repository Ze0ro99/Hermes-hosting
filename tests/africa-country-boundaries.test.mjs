import test from 'node:test';
import assert from 'node:assert/strict';
import { AFRICA_COUNTRY_BOUNDARIES } from '../lib/africa-country-boundaries.mjs';

test('Africa map includes the complete Natural Earth regional feature set', () => {
  assert.equal(AFRICA_COUNTRY_BOUNDARIES.length, 57);
  assert.equal(new Set(AFRICA_COUNTRY_BOUNDARIES.map((country) => country.mapCode)).size, 57);
});

test('Africa mainland, major countries, and offshore island features are present', () => {
  const byCode = new Map(AFRICA_COUNTRY_BOUNDARIES.map((country) => [country.mapCode, country]));
  for (const code of ['DZA', 'EGY', 'NGA', 'COD', 'KEN', 'ZAF', 'MDG', 'MUS', 'SYC', 'SHN', 'SAH', 'SOL']) {
    assert.ok(byCode.has(code), `missing Africa map feature: ${code}`);
  }
});

test('every Africa boundary has localized names and a valid SVG path', () => {
  for (const country of AFRICA_COUNTRY_BOUNDARIES) {
    assert.ok(country.nameEn.trim());
    assert.ok(country.nameAr.trim());
    assert.ok(country.nameFr.trim());
    assert.ok(country.nameId.trim());
    assert.ok(country.nameVi.trim());
    assert.match(country.path, /^M\s-?\d/);
    assert.match(country.path, /Z(?:\sM\s|\s*$)/);
    const values = country.path.match(/-?\d+(?:\.\d+)?/g)?.map(Number) ?? [];
    assert.ok(values.length >= 8);
    assert.ok(values.every(Number.isFinite));
    for (let i = 0; i < values.length; i += 2) {
      assert.ok(values[i] >= 0 && values[i] <= 1200, `x outside map canvas for ${country.mapCode}`);
      assert.ok(values[i + 1] >= 0 && values[i + 1] <= 580, `y outside map canvas for ${country.mapCode}`);
    }
  }
});

test('disputed or non-ISO cartographic features do not masquerade as ISO codes', () => {
  const somaliland = AFRICA_COUNTRY_BOUNDARIES.find((country) => country.mapCode === 'SOL');
  assert.ok(somaliland);
  assert.equal(somaliland.isoA3, null);
});
