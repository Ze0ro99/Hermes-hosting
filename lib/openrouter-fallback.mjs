const DEFAULT_OPENROUTER_FREE_MODEL = 'openrouter/free';
const FREE_MODEL_PATTERN = /^(?:openrouter\/free|[a-z0-9][a-z0-9._-]*\/[a-z0-9][a-z0-9._-]*:free)$/i;

export function getOpenRouterFallbackConfig(env = process.env) {
  if (env.OPENROUTER_FALLBACK_ENABLED !== 'true') return null;
  const apiKey = typeof env.OPENROUTER_API_KEY === 'string' ? env.OPENROUTER_API_KEY.trim() : '';
  const configuredModel = typeof env.OPENROUTER_FALLBACK_MODEL === 'string'
    ? env.OPENROUTER_FALLBACK_MODEL.trim()
    : '';
  const model = configuredModel || DEFAULT_OPENROUTER_FREE_MODEL;

  if (!apiKey || apiKey === 'YOUR_OPENROUTER_API_KEY' || !FREE_MODEL_PATTERN.test(model)) return null;
  return { apiKey, model };
}

export async function generateOpenRouterFallback({
  apiKey,
  model = DEFAULT_OPENROUTER_FREE_MODEL,
  systemInstruction,
  prompt,
  fetchImpl = fetch,
  timeoutMs = 8000,
}) {
  if (typeof apiKey !== 'string' || !apiKey.trim()) throw new Error('OPENROUTER_NOT_CONFIGURED');
  if (typeof model !== 'string' || !FREE_MODEL_PATTERN.test(model)) throw new Error('OPENROUTER_PAID_MODEL_REJECTED');
  if (typeof systemInstruction !== 'string' || typeof prompt !== 'string') {
    throw new Error('OPENROUTER_INVALID_PROMPT');
  }

  const response = await fetchImpl('https://openrouter.ai/api/v1/chat/completions', {
    method: 'POST',
    headers: {
      Authorization: 'Bearer ' + apiKey,
      'Content-Type': 'application/json',
      'HTTP-Referer': 'https://foresight-paths-mainnet.vercel.app',
      'X-OpenRouter-Title': 'Foresight Paths',
    },
    body: JSON.stringify({
      model,
      messages: [
        { role: 'system', content: systemInstruction },
        { role: 'user', content: prompt },
      ],
      response_format: { type: 'json_object' },
      temperature: 0.2,
      max_tokens: 4096,
      stream: false,
    }),
    signal: AbortSignal.timeout(Math.max(1000, Math.min(15000, timeoutMs))),
    cache: 'no-store',
  });

  if (!response.ok) {
    const error = new Error('OPENROUTER_HTTP_' + response.status);
    error.status = response.status;
    throw error;
  }

  const payload = await response.json();
  const content = payload?.choices?.[0]?.message?.content;
  if (typeof content !== 'string' || !content.trim()) throw new Error('OPENROUTER_EMPTY_RESPONSE');

  const resolvedModel = typeof payload.model === 'string' && payload.model.length <= 160
    ? payload.model
    : model;
  if (!FREE_MODEL_PATTERN.test(resolvedModel)) throw new Error('OPENROUTER_PAID_RESPONSE_REJECTED');

  return { text: content, model: resolvedModel };
}

export function isValidEventAnalysisPayload(value) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return false;
  const strings = [
    'title', 'summary', 'technicalDetails', 'sector', 'track',
    'threatMechanism', 'platformLayer', 'sourceName', 'reliabilityGrade', 'spofNode', 'redTeamCounter',
  ];
  if (strings.some((key) => typeof value[key] !== 'string')) return false;
  const numbers = ['latencySpikeMs', 'marketImpactBps', 'disinfoVelocity'];
  if (numbers.some((key) => typeof value[key] !== 'number' || !Number.isFinite(value[key]))) return false;

  const coordinates = value.coordinates;
  if (!coordinates || typeof coordinates !== 'object'
    || typeof coordinates.lat !== 'number' || !Number.isFinite(coordinates.lat)
    || typeof coordinates.lng !== 'number' || !Number.isFinite(coordinates.lng)
    || typeof coordinates.city !== 'string'
    || typeof coordinates.regionCode !== 'string'
    || typeof coordinates.asnOrHub !== 'string') return false;

  const delta = value.scenarioDelta;
  if (!delta || typeof delta !== 'object'
    || ['adaptation', 'fragmentation', 'fragility'].some((key) => typeof delta[key] !== 'number' || !Number.isFinite(delta[key]))) return false;

  const ach = value.achEvidence;
  const hypotheses = ['human_error', 'infra_failure', 'cyber_attack', 'disinfo_cascade'];
  if (!ach || typeof ach !== 'object' || hypotheses.some((key) => {
    const item = ach[key];
    return !item || typeof item !== 'object'
      || typeof item.polarity !== 'string'
      || typeof item.weight !== 'number' || !Number.isFinite(item.weight)
      || typeof item.note !== 'string';
  })) return false;

  const evidence = value.evidenceAssessment;
  if (!evidence || typeof evidence !== 'object'
    || !['low', 'moderate', 'high'].includes(evidence.confidenceLevel)
    || typeof evidence.confidenceRationale !== 'string'
    || !Array.isArray(evidence.inferences) || !evidence.inferences.every((item) => typeof item === 'string')
    || !Array.isArray(evidence.uncertainties) || !evidence.uncertainties.every((item) => typeof item === 'string')) return false;

  const scene = value.filmScene;
  const sceneFields = ['act', 'location', 'title', 'protagonists', 'groundedReality', 'dramaticConflict', 'dialogueExcerpt'];
  return Boolean(scene && typeof scene === 'object' && sceneFields.every((key) => typeof scene[key] === 'string'));
}


export function isValidProjectRoadmapPayload(value) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return false;
  if (typeof value.executiveSummary !== 'string') return false;
  if (!Array.isArray(value.priorityFixes) || !Array.isArray(value.productIdeas)
    || !Array.isArray(value.architectureNotes) || !Array.isArray(value.caveats)) return false;
  if (!value.priorityFixes.every((item) => item && typeof item === 'object' && !Array.isArray(item)
    && typeof item.title === 'string'
    && typeof item.reason === 'string'
    && ['high', 'medium', 'low'].includes(item.priority)
    && Array.isArray(item.steps) && item.steps.every((step) => typeof step === 'string'))) return false;
  if (!value.productIdeas.every((item) => item && typeof item === 'object' && !Array.isArray(item)
    && typeof item.name === 'string'
    && typeof item.problem === 'string'
    && typeof item.benefit === 'string'
    && ['high', 'medium', 'low'].includes(item.priority)
    && ['low', 'medium', 'high'].includes(item.complexity)
    && Array.isArray(item.features) && item.features.every((feature) => typeof feature === 'string'))) return false;
  return value.architectureNotes.every((item) => typeof item === 'string')
    && value.caveats.every((item) => typeof item === 'string');
}
