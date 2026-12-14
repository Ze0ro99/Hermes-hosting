import test from 'node:test';
import assert from 'node:assert/strict';
import { computeAstronomicalTimeContext } from '../lib/astronomy.mjs';

test('solar apparent longitude and mean lunar phase are computed from full UTC timestamps', () => {
  const newMoon = computeAstronomicalTimeContext('2000-01-06T18:14:00Z');
  assert.ok(newMoon);
  assert.ok(newMoon.lunarIlluminationPct < 1);
  assert.ok(newMoon.lunarAgeDays < 0.01);
  assert.equal(newMoon.interpretation, 'timing_context_only_not_causal_evidence');

  const fullMoon = computeAstronomicalTimeContext('2000-01-21T04:40:00Z');
  assert.ok(fullMoon);
  assert.ok(fullMoon.lunarIlluminationPct > 99);

  const equinox = computeAstronomicalTimeContext('2024-03-20T03:06:00Z');
  assert.ok(equinox);
  assert.ok(equinox.solarApparentLongitudeDeg < 2 || equinox.solarApparentLongitudeDeg > 358);
});

test('time-only labels, malformed timestamps, and impossible instants are not interpreted as astronomical dates', () => {
  assert.equal(computeAstronomicalTimeContext('08:14:02 UTC'), null);
  assert.equal(computeAstronomicalTimeContext('not-a-date'), null);
  assert.equal(computeAstronomicalTimeContext('2024-02-31T12:00:00Z'), null);
});
