const CONFIDENCE_LEVELS = new Set(['low', 'moderate', 'high']);

function cleanText(value, maxLength) {
  if (typeof value !== 'string') return '';
  return value.replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, maxLength);
}

function cleanStringList(value, maxItems = 8, maxLength = 500) {
  if (!Array.isArray(value)) return [];
  const seen = new Set();
  const result = [];
  for (const item of value) {
    const text = cleanText(item, maxLength);
    if (!text || seen.has(text)) continue;
    seen.add(text);
    result.push(text);
    if (result.length >= maxItems) break;
  }
  return result;
}

/**
 * Attach server-owned provenance to model output.
 * Source identity and timestamps are explicitly treated as client-supplied metadata,
 * never as independently verified citations.
 */
export function buildAiAnalysisQuality(value, options = {}) {
  const assessment = value && typeof value === 'object' && !Array.isArray(value) ? value : {};
  const source = options.source && typeof options.source === 'object' ? options.source : null;
  const model = cleanText(options.model, 120) || 'unknown';
  const generatedAtUtc = cleanText(options.generatedAtUtc, 40);
  const confidenceMethod = options.confidenceMethod === 'deterministic_rules_not_a_probability'
    ? 'deterministic_rules_not_a_probability'
    : 'model_self_assessment_not_calibrated';
  const level = typeof assessment.confidenceLevel === 'string' && CONFIDENCE_LEVELS.has(assessment.confidenceLevel)
    ? assessment.confidenceLevel
    : 'low';
  const confidenceRationale = cleanText(assessment.confidenceRationale, 700) ||
    (confidenceMethod === 'deterministic_rules_not_a_probability'
      ? 'Only allow-listed input fields were passed through deterministic rules; no model inference was performed.'
      : 'The model did not provide a usable confidence rationale. Treat this analysis as low-confidence and verify its inputs independently.');
  const uncertainties = cleanStringList(assessment.uncertainties);
  if (uncertainties.length === 0) {
    uncertainties.push('The source material and event details were not independently verified by this analysis endpoint.');
  }

  return {
    model,
    generatedAtUtc,
    inputEvidenceStatus: source ? 'client_supplied_not_independently_verified' : 'client_context_not_independently_verified',
    sourceMetadata: source ? {
      name: cleanText(source.sourceName, 160) || null,
      timestamp: cleanText(source.timestamp, 80) || null,
      verification: 'not_independently_verified',
    } : null,
    citationStatus: 'no_independent_citations_returned',
    citations: [],
    modelSelfAssessmentLevel: confidenceMethod === 'deterministic_rules_not_a_probability' ? null : level,
    confidenceMethod,
    confidenceRationale,
    inferences: cleanStringList(assessment.inferences),
    uncertainties,
  };
}
