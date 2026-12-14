import { GoogleGenAI } from '@google/genai';
import { generateGeminiContentWithFallback, getGeminiErrorStatus } from './gemini-config.mjs';

export async function runGeminiSmoke({
  apiKey = process.env.GEMINI_API_KEY,
  env = process.env,
  createClient = (key) => new GoogleGenAI({ apiKey: key }),
} = {}) {
  const normalizedKey = typeof apiKey === 'string' ? apiKey.trim() : '';
  if (!normalizedKey) {
    const error = new Error('GEMINI_API_KEY_MISSING');
    error.code = 'GEMINI_API_KEY_MISSING';
    throw error;
  }

  const ai = createClient(normalizedKey);
  const { response, model, fallbackUsed } = await generateGeminiContentWithFallback(
    ai,
    {
      contents: 'Reply with exactly OK.',
      config: { maxOutputTokens: 4, temperature: 0 },
    },
    env,
  );

  if (typeof response?.text !== 'string' || !response.text.trim()) {
    const error = new Error('GEMINI_EMPTY_RESPONSE');
    error.code = 'GEMINI_EMPTY_RESPONSE';
    throw error;
  }

  return { model, fallbackUsed };
}

export function getGeminiSmokeFailureCode(error) {
  const rawCode = error && typeof error === 'object' && typeof error.code === 'string'
    ? error.code
    : '';
  if (/^[A-Z0-9_]{1,64}$/.test(rawCode)) return rawCode;
  const status = getGeminiErrorStatus(error);
  return status === null ? 'UNKNOWN' : `HTTP_${status}`;
}
