import { getGeminiSmokeFailureCode, runGeminiSmoke } from '../lib/gemini-smoke.mjs';

try {
  const result = await runGeminiSmoke();
  console.log(`Gemini Production API check passed: model=${result.model}, fallbackUsed=${result.fallbackUsed}`);
} catch (error) {
  // Never print SDK error objects or environment values: they can contain request details.
  console.error(`Gemini Production API check failed: ${getGeminiSmokeFailureCode(error)}`);
  process.exitCode = 1;
}
