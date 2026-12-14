import test from 'node:test';
import assert from 'node:assert/strict';
import {
  PI_CONST,
  buildDeterministicEventAnalysis,
  buildFullScenarioDossier,
  buildTrajectoryGraph,
  computeGeodesicArcs,
  computeGreatCircleKm,
  computeAstronomicalTimeContext,
  computePiTrajectoryMetrics,
  computePlatformImpactMatrix,
  computeScenarioProbabilities,
  evaluateACHMatrix,
  generateFilmBeatFromEvent,
  generateNextForecasts,
  validateEventInput,
} from './trajectory-engine';
import { SEED_EVENTS, SEMIOTIC_MARKERS } from './seed-data';

test('computeScenarioProbabilities always normalizes to 100 and reflects OSINT reliability', () => {
  const baseline = computeScenarioProbabilities([]);
  assert.equal(
    baseline.adaptation + baseline.fragmentation + baseline.fragility,
    100
  );

  const seedProbs = computeScenarioProbabilities(SEED_EVENTS);
  assert.equal(
    seedProbs.adaptation + seedProbs.fragmentation + seedProbs.fragility,
    100
  );
  assert.ok(seedProbs.resilienceIndex >= 18 && seedProbs.resilienceIndex <= 94);

  const lowRelEvent = buildDeterministicEventAnalysis(
    {
      title: 'رصد اضطراب توجيه شبكي قابل للتحقق',
      summary: 'ملاحظة عن اضطراب توجيه شبكي قابلة للمقارنة مع بيانات مستقلة، مع بقاء المصدر متوسط الموثوقية.',
      sector: 'media',
      track: 'osint',
      threatMechanism: 'bgp_spof',
      platformLayer: 'social_swarm',
      city: 'نيويورك',
      lat: 40.7128,
      lng: -74.006,
      sourceName: 'مرصد شبكي إقليمي',
      reliabilityGrade: 'B2',
      epistemicTier: 'plausible',
      spofNode: 'منصة رصد',
      parentEventId: null,
      marketImpactBps: 35,
      latencySpikeMs: 40,
      disinfoVelocity: 20,
    },
    1,
    5
  );
  const highRelEvent = { ...lowRelEvent, reliabilityGrade: 'A1' as const, epistemicTier: 'plausible' as const };

  const lowProbs = computeScenarioProbabilities([lowRelEvent]);
  const highProbs = computeScenarioProbabilities([highRelEvent]);
  assert.ok(highProbs.contagionRiskBps > lowProbs.contagionRiskBps);
  assert.equal(lowRelEvent.platformLayer, 'social_swarm');
  assert.equal(lowRelEvent.coordinates.city, 'نيويورك');
});

test('computePiTrajectoryMetrics uses Pi (3.14159...) and produces valid bounded equations & forecasts', () => {
  const probs = computeScenarioProbabilities(SEED_EVENTS.slice(0, 4));
  const metrics = computePiTrajectoryMetrics(
    SEED_EVENTS.slice(0, 4),
    SEMIOTIC_MARKERS,
    probs
  );

  assert.equal(metrics.piConstant, Number(PI_CONST.toFixed(6)));
  assert.ok(metrics.piPhaseHarmonic > 0 && metrics.piPhaseHarmonic <= 3.14);
  assert.ok(metrics.entropyBasePi > 0 && metrics.entropyBasePi <= 1.2);
  assert.ok(metrics.crossMapResonance > 0);
  assert.ok(metrics.totalGeodesicSpanKm > 0);
  assert.equal(metrics.equationSteps.length, 4);

  const forecasts = generateNextForecasts(
    SEED_EVENTS.slice(0, 4),
    probs,
    metrics
  );
  assert.equal(forecasts.length, 3);
  const forecastSum = forecasts.reduce((s, f) => s + f.probability, 0);
  assert.equal(forecastSum, 100);
  for (const fc of forecasts) {
    assert.ok(fc.projectedCoords.city.length > 0);
    assert.ok(Math.abs(fc.projectedCoords.lat) <= 90);
    assert.ok(Math.abs(fc.projectedCoords.lng) <= 180);
  }
});

test('astronomical context is derived only from full timestamps and never inferred from time-only labels', () => {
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

  assert.equal(computeAstronomicalTimeContext('08:14:02 UTC'), null);
  assert.equal(computeAstronomicalTimeContext('not-a-date'), null);

  const baseline = computePiTrajectoryMetrics(
    SEED_EVENTS.slice(0, 1),
    SEMIOTIC_MARKERS,
    computeScenarioProbabilities(SEED_EVENTS.slice(0, 1))
  );
  assert.equal(baseline.astronomicalContext, null);

  const datedEvent = { ...SEED_EVENTS[0], timestamp: '2024-03-20T03:06:00Z' };
  const datedMetrics = computePiTrajectoryMetrics(
    [datedEvent],
    SEMIOTIC_MARKERS,
    computeScenarioProbabilities([datedEvent])
  );
  assert.ok(datedMetrics.astronomicalContext);
  assert.ok(datedMetrics.equationSteps.some((step) => step.id === 'eq-astronomical-time'));
});

test('computeGreatCircleKm and computeGeodesicArcs accurately calculate spherical spans', () => {
  assert.equal(computeGreatCircleKm(50.1109, 8.6821, 50.1109, 8.6821), 0);

  // Frankfurt -> Suez is roughly ~2950 to 3150 km
  const frankfurtToSuez = computeGreatCircleKm(
    50.1109,
    8.6821,
    29.9668,
    32.5498
  );
  assert.ok(frankfurtToSuez > 2900 && frankfurtToSuez < 3200);

  const arcs = computeGeodesicArcs(SEED_EVENTS, 'ev-02');
  assert.equal(arcs.length, SEED_EVENTS.length - 1);
  assert.ok(arcs.some((a) => a.highlighted));
  for (const arc of arcs) {
    assert.ok(arc.distanceKm > 0);
    assert.ok(arc.piPropagationIndex >= 0);
    assert.ok(Number.isFinite(arc.propagationSpeedKmPerHour));
    assert.ok(arc.propagationSpeedKmPerHour > 0);
  }

  // Antipodal points exercise the floating-point clamp at the Haversine boundary.
  const antipodalDistance = computeGreatCircleKm(0, 0, 0, 180);
  assert.ok(antipodalDistance > 20015 && antipodalDistance < 20016);
  assert.throws(() => computeGreatCircleKm(91, 0, 0, 0), RangeError);
  assert.throws(() => computeGreatCircleKm(0, Number.NaN, 0, 0), RangeError);

  const parent = { ...SEED_EVENTS[0], id: 'geometry-parent', elapsedMinutes: 10 };
  const child = {
    ...SEED_EVENTS[1],
    id: 'geometry-child',
    parentEventId: parent.id,
    elapsedMinutes: 9,
  };
  assert.deepEqual(computeGeodesicArcs([parent, child], null), []);
});

test('computePlatformImpactMatrix aggregates all 5 platform layers cleanly', () => {
  const matrix = computePlatformImpactMatrix(SEED_EVENTS);
  assert.equal(matrix.length, 5);
  for (const layer of matrix) {
    assert.ok(layer.pressurePct >= 12 && layer.pressurePct <= 98);
    assert.ok(layer.label.length > 0);
  }
  const totalEventsInMatrix = matrix.reduce((s, l) => s + l.eventCount, 0);
  assert.equal(totalEventsInMatrix, SEED_EVENTS.length);
});

test('evaluateACHMatrix ranks hypothesis with LOWEST falsification score first', () => {
  const ranking = evaluateACHMatrix(SEED_EVENTS);
  assert.equal(ranking.length, 4);
  assert.equal(ranking[0].isMostLikely, true);
  assert.equal(ranking[0].rank, 1);
  for (let i = 1; i < ranking.length; i++) {
    assert.ok(ranking[i].falsificationScore >= ranking[i - 1].falsificationScore);
  }
  assert.equal(ranking[0].id, 'human_error');
});

test('buildTrajectoryGraph constructs causal edges, SPOFs, scenarios, and forecast horizon nodes', () => {
  const subset = SEED_EVENTS.slice(0, 4);
  const probs = computeScenarioProbabilities(subset);
  const metrics = computePiTrajectoryMetrics(subset, SEMIOTIC_MARKERS, probs);
  const forecasts = generateNextForecasts(subset, probs, metrics);

  const graph = buildTrajectoryGraph(subset, 'ev-02', forecasts);
  const scenarioNodes = graph.nodes.filter((n) => n.kind === 'scenario');
  const forecastNodes = graph.nodes.filter((n) => n.kind === 'forecast');
  const eventNodes = graph.nodes.filter((n) => n.kind === 'event');
  const spofNodes = graph.nodes.filter((n) => n.kind === 'spof');

  assert.equal(scenarioNodes.length, 3);
  assert.equal(forecastNodes.length, 3);
  assert.equal(eventNodes.length, subset.length);
  assert.ok(spofNodes.length >= 1);

  const causalEdges = graph.edges.filter((e) => e.kind === 'causal');
  assert.equal(causalEdges.length, subset.length - 1);
});

test('validateEventInput rejects incomplete event forms', () => {
  const emptyResult = validateEventInput({
    title: '',
    summary: 'قصير',
    sourceName: '',
    spofNode: '',
  });
  assert.equal(emptyResult.valid, false);
  assert.ok(emptyResult.errors.title);
  assert.ok(emptyResult.errors.summary);
  assert.ok(emptyResult.errors.sourceName);
  assert.ok(emptyResult.errors.spofNode);

  const validResult = validateEventInput({
    title: 'انقطاع كابل بحري في البحر الأحمر',
    summary: 'انخفاض السعة الدولية بنسبة 18% مع تحويل حركة المرور عبر مسارات بديلة.',
    sourceName: 'سجلات مشغلي الكابلات الدولية',
    spofNode: 'ممر الكابلات البحرية Suez-RedSea',
  });
  assert.equal(validResult.valid, true);
});

test('generateFilmBeatFromEvent assigns Acts I/II/III and preserves grounded details', () => {
  const probs = computeScenarioProbabilities(SEED_EVENTS.slice(0, 3));
  const beat = generateFilmBeatFromEvent(SEED_EVENTS[2], probs, 3);
  assert.equal(beat.act, 'II');
  assert.equal(beat.linkedEventId, 'ev-03');
  assert.ok(beat.groundedReality.includes('B2'));
});

test('buildFullScenarioDossier constructs complete 3-stage scenario for both news events and forecasts', () => {
  const subset = SEED_EVENTS.slice(0, 4);
  const probs = computeScenarioProbabilities(subset);
  const metrics = computePiTrajectoryMetrics(subset, SEMIOTIC_MARKERS, probs);
  const forecasts = generateNextForecasts(subset, probs, metrics);
  const rankings = evaluateACHMatrix(subset);

  const eventDossier = buildFullScenarioDossier(
    { kind: 'event', id: 'ev-02' },
    subset,
    forecasts,
    probs,
    rankings,
    metrics
  );
  assert.ok(eventDossier);
  assert.equal(eventDossier.kind, 'event');
  assert.equal(eventDossier.stages.length, 3);
  assert.ok(eventDossier.filmScene.dialogueExcerpt.length > 10);

  const forecastDossier = buildFullScenarioDossier(
    { kind: 'forecast', id: forecasts[0].id },
    subset,
    forecasts,
    probs,
    rankings,
    metrics
  );
  assert.ok(forecastDossier);
  assert.equal(forecastDossier.kind, 'forecast');
  assert.equal(forecastDossier.stages.length, 3);
  assert.equal(forecastDossier.filmScene.act, 'III');
});


test('only documented and plausible events contribute to scenario weights', () => {
  const base = buildDeterministicEventAnalysis({
    title: 'Verified BGP routing incident',
    summary: 'A source-backed BGP routing incident with independently checkable records.',
    sector: 'telecom',
    track: 'osint',
    threatMechanism: 'bgp_spof',
    platformLayer: 'cloud_routing',
    city: 'Amman',
    lat: 31.95,
    lng: 35.91,
    sourceName: 'Public incident report',
    reliabilityGrade: 'A1',
    epistemicTier: 'documented',
    spofNode: 'regional route',
    parentEventId: null,
    marketImpactBps: 80,
    latencySpikeMs: 240,
    disinfoVelocity: 20,
  }, 99, 1);

  const documented = computeScenarioProbabilities([{ ...base, epistemicTier: 'documented' }]);
  const plausible = computeScenarioProbabilities([{ ...base, epistemicTier: 'plausible' }]);
  const symbolic = computeScenarioProbabilities([{ ...base, epistemicTier: 'symbolic' }]);
  const speculative = computeScenarioProbabilities([{ ...base, epistemicTier: 'speculative' }]);
  const disputed = computeScenarioProbabilities([{ ...base, epistemicTier: 'disputed' }]);
  const unclassified = computeScenarioProbabilities([{ ...base, epistemicTier: undefined as never }]);
  const baseline = computeScenarioProbabilities([]);

  assert.equal(documented.evidenceBackedEventCount, 1);
  assert.equal(plausible.evidenceBackedEventCount, 1);
  assert.equal(documented.excludedNonEmpiricalEventCount, 0);
  assert.equal(documented.isCalibrated, false);
  assert.equal(symbolic.evidenceBackedEventCount, 0);
  assert.equal(speculative.evidenceBackedEventCount, 0);
  assert.equal(disputed.evidenceBackedEventCount, 0);
  assert.equal(unclassified.evidenceBackedEventCount, 0);
  assert.equal(symbolic.excludedNonEmpiricalEventCount, 1);
  assert.equal(speculative.excludedNonEmpiricalEventCount, 1);
  assert.equal(disputed.excludedNonEmpiricalEventCount, 1);
  assert.equal(unclassified.excludedNonEmpiricalEventCount, 1);

  assert.equal(symbolic.adaptation, baseline.adaptation);
  assert.equal(symbolic.fragmentation, baseline.fragmentation);
  assert.equal(symbolic.fragility, baseline.fragility);
  assert.equal(symbolic.contagionRiskBps, 0);
  assert.equal(symbolic.disinfoPressure, 0);
  assert.equal(symbolic.resilienceIndex, baseline.resilienceIndex);

  assert.equal(documented.adaptation, plausible.adaptation);
  assert.equal(documented.fragmentation, plausible.fragmentation);
  assert.equal(documented.fragility, plausible.fragility);
  assert.ok(documented.contagionRiskBps > baseline.contagionRiskBps);
});


test('scenario evidence documentation distinguishes model weights from calibrated forecasts', () => {
  assert.match(computeScenarioProbabilities([]).isCalibrated === false ? 'false' : 'true', /false/);
  assert.equal(computeScenarioProbabilities([]).evidenceBackedEventCount, 0);
  assert.equal(computeScenarioProbabilities([]).excludedNonEmpiricalEventCount, 0);
});
