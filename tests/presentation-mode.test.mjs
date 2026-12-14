import test from 'node:test';
import assert from 'node:assert/strict';
import { getMapPresentation } from '../lib/presentation-mode.mjs';

test('Simple Mode shows source-derived live events and forecasts, never seeded workspace data', () => {
  const input = {
    events: [{ id: 'seed-event' }, { id: 'authored-event' }],
    forecasts: [{ id: 'workspace-forecast' }],
    geodesicArcs: [{ id: 'workspace-arc' }],
    liveEvents: [{ id: 'usgs-event' }, { id: 'nasa-event' }],
    liveForecasts: [{ id: 'live-forecast' }],
  };

  assert.deepEqual(getMapPresentation('simple', input), {
    events: input.liveEvents,
    forecasts: input.liveForecasts,
    geodesicArcs: [],
  });
});

test('Pro Mode preserves the supplied scenario workspace', () => {
  const input = {
    events: [{ id: 'demo-event' }],
    forecasts: [{ id: 'demo-forecast' }],
    geodesicArcs: [{ id: 'demo-arc' }],
    liveEvents: [{ id: 'live-event' }],
    liveForecasts: [{ id: 'live-forecast' }],
  };
  const actual = getMapPresentation('pro', input);

  assert.equal(actual.events, input.events);
  assert.equal(actual.forecasts, input.forecasts);
  assert.equal(actual.geodesicArcs, input.geodesicArcs);
});

test('Unknown presentation modes fail closed', () => {
  assert.deepEqual(getMapPresentation('preview', {
    events: [{ id: 'unexpected' }],
    liveEvents: [{ id: 'unexpected-live' }],
    liveForecasts: [{ id: 'unexpected-forecast' }],
  }), {
    events: [],
    forecasts: [],
    geodesicArcs: [],
  });
});

test('Missing or malformed collections produce safe empty arrays in Simple Mode', () => {
  assert.deepEqual(getMapPresentation('simple', {
    events: [{ id: 'seed-event' }],
    forecasts: [{ id: 'workspace-forecast' }],
    liveEvents: null,
    liveForecasts: 'not-an-array',
  }), {
    events: [],
    forecasts: [],
    geodesicArcs: [],
  });
});

test('Missing or malformed collections produce safe empty arrays in Pro Mode', () => {
  assert.deepEqual(getMapPresentation('pro', {
    events: null,
    forecasts: 'not-an-array',
  }), {
    events: [],
    forecasts: [],
    geodesicArcs: [],
  });
});
