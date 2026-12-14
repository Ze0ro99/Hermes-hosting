import test from 'node:test';
import assert from 'node:assert/strict';
import { buildAiAnalysisQuality } from '../lib/ai-analysis-quality.mjs';

test('labels client-provided source metadata as unverified and does not invent citations', () => {
  const quality = buildAiAnalysisQuality({
    confidenceLevel: 'moderate',
    confidenceRationale: 'The event description is internally consistent but lacks corroboration.',
    inferences: ['A service disruption may have affected regional traffic.'],
    uncertainties: ['No independent telemetry was provided.'],
  }, {
    model: 'gemini-3.8-flash',
    generatedAtUtc: '2026-11-30T12:00:00.000Z',
    source: { sourceName: 'Client-provided feed label', timestamp: '2026-11-30T11:00:00Z' },
  });

  assert.equal(quality.model, 'gemini-3.8-flash');
  assert.equal(quality.generatedAtUtc, '2026-11-30T12:00:00.000Z');
  assert.equal(quality.inputEvidenceStatus, 'client_supplied_not_independently_verified');
  assert.deepEqual(quality.sourceMetadata, {
    name: 'Client-provided feed label',
    timestamp: '2026-11-30T11:00:00Z',
    verification: 'not_independently_verified',
  });
  assert.equal(quality.citationStatus, 'no_independent_citations_returned');
  assert.deepEqual(quality.citations, []);
  assert.equal(quality.modelSelfAssessmentLevel, 'moderate');
  assert.equal(quality.confidenceMethod, 'model_self_assessment_not_calibrated');
});

test('labels simulated context as unverified and supplies a default uncertainty', () => {
  const quality = buildAiAnalysisQuality({}, {
    model: 'gemini-3.8-flash',
    generatedAtUtc: '2026-11-30T12:00:00.000Z',
  });

  assert.equal(quality.inputEvidenceStatus, 'client_context_not_independently_verified');
  assert.equal(quality.sourceMetadata, null);
  assert.equal(quality.modelSelfAssessmentLevel, 'low');
  assert.match(quality.confidenceRationale, /low-confidence/);
  assert.equal(quality.uncertainties.length, 1);
  assert.deepEqual(quality.inferences, []);
  assert.deepEqual(quality.citations, []);
});

test('bounds lists, removes duplicates/control characters, and rejects unknown confidence levels', () => {
  const quality = buildAiAnalysisQuality({
    confidenceLevel: 'certain',
    confidenceRationale: '  rationale\u0000 with   gaps ',
    inferences: ['same', 'same', ...Array.from({ length: 12 }, (_, i) => `inference ${i}`)],
    uncertainties: Array.from({ length: 14 }, (_, i) => `uncertainty ${i}`),
  }, {
    model: 'gemini-3.8-flash',
    generatedAtUtc: '2026-11-30T12:00:00.000Z',
  });

  assert.equal(quality.modelSelfAssessmentLevel, 'low');
  assert.equal(quality.inferences.length, 8);
  assert.equal(quality.inferences[0], 'same');
  assert.equal(quality.uncertainties.length, 8);
  assert.equal(quality.confidenceRationale, 'rationale with gaps');
});


test('records deterministic rule provenance without claiming model self-assessment', () => {
  const quality = buildAiAnalysisQuality({
    confidenceLevel: 'low',
    confidenceRationale: 'Only allow-listed values were passed through.',
    inferences: [],
    uncertainties: ['Inputs are not independently verified.'],
  }, {
    model: 'deterministic-rules-v1',
    generatedAtUtc: '2026-12-07T00:00:00.000Z',
    confidenceMethod: 'deterministic_rules_not_a_probability',
  });

  assert.equal(quality.model, 'deterministic-rules-v1');
  assert.equal(quality.confidenceMethod, 'deterministic_rules_not_a_probability');
  assert.equal(quality.modelSelfAssessmentLevel, null);
  assert.deepEqual(quality.citations, []);
  assert.deepEqual(quality.inferences, []);
});
