export const DEFAULT_GEMINI_MODEL = 'gemini-3.8-flash';
export const DEFAULT_GEMINI_FALLBACK_MODEL = 'gemini-3.5-flash-lite';

const MODEL_ID_PATTERN = /^gemini-[a-z0-9][a-z0-9._-]*$/i;
const RETRYABLE_HTTP_STATUSES = new Set([404, 408, 429, 500, 502, 503, 504]);
const RETRYABLE_STATUS_NAMES = new Set([
  'DEADLINE_EXCEEDED',
  'NOT_FOUND',
  'RESOURCE_EXHAUSTED',
  'UNAVAILABLE',
]);

export function getGeminiModel(env = process.env) {
  const configured = typeof env.GEMINI_MODEL === 'string' ? env.GEMINI_MODEL.trim() : '';
  return configured && MODEL_ID_PATTERN.test(configured)
    ? configured
    : DEFAULT_GEMINI_MODEL;
}

export function getGeminiFallbackModel(env = process.env) {
  const configured = typeof env.GEMINI_FALLBACK_MODEL === 'string'
    ? env.GEMINI_FALLBACK_MODEL.trim()
    : '';
  const candidate = configured && MODEL_ID_PATTERN.test(configured)
    ? configured
    : DEFAULT_GEMINI_FALLBACK_MODEL;
  if (candidate !== getGeminiModel(env)) return candidate;
  return DEFAULT_GEMINI_MODEL !== getGeminiModel(env)
    ? DEFAULT_GEMINI_MODEL
    : DEFAULT_GEMINI_FALLBACK_MODEL;
}

export function getGeminiModelCandidates(env = process.env) {
  return [...new Set([getGeminiModel(env), getGeminiFallbackModel(env)])];
}

export function getGeminiErrorStatus(error) {
  if (!error || typeof error !== 'object') return null;
  const value = error.status ?? error.statusCode ?? error.code;
  const numeric = typeof value === 'number' ? value
    : typeof value === 'string' && /^\d{3}$/.test(value) ? Number(value)
    : null;
  return Number.isInteger(numeric) && numeric >= 100 && numeric <= 599 ? numeric : null;
}

export function isRetryableGeminiError(error) {
  const status = getGeminiErrorStatus(error);
  if (status !== null) return RETRYABLE_HTTP_STATUSES.has(status);
  if (!error || typeof error !== 'object') return false;
  const code = typeof error.code === 'string' ? error.code.toUpperCase() : '';
  const statusName = typeof error.status === 'string' ? error.status.toUpperCase() : '';
  return RETRYABLE_STATUS_NAMES.has(code) || RETRYABLE_STATUS_NAMES.has(statusName);
}

/**
 * Retry a structured Gemini request once with a configured free-tier fallback.
 * Authentication/permission (401/403), malformed-request and safety failures are
 * deliberately not retried. The API key remains server-side and is never logged.
 */
export async function generateGeminiContentWithFallback(ai, request, env = process.env) {
  const models = getGeminiModelCandidates(env);
  let lastError;

  for (let index = 0; index < models.length; index += 1) {
    const model = models[index];
    try {
      const response = await ai.models.generateContent({ ...request, model });
      return { response, model, fallbackUsed: index > 0 };
    } catch (error) {
      lastError = error;
      if (index === models.length - 1 || !isRetryableGeminiError(error)) {
        throw error;
      }
    }
  }

  throw lastError ?? new Error('No Gemini model is configured.');
}
