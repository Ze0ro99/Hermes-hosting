import test from 'node:test';
import assert from 'node:assert/strict';
import {
  generateOpenRouterFallback,
  getOpenRouterFallbackConfig,
  isValidEventAnalysisPayload,
  isValidProjectRoadmapPayload,
} from '../lib/openrouter-fallback.mjs';

test('OpenRouter fallback is opt-in and disabled by default', () => {
  assert.equal(getOpenRouterFallbackConfig({ OPENROUTER_API_KEY: 'secret' }), null);
  assert.equal(getOpenRouterFallbackConfig({ OPENROUTER_FALLBACK_ENABLED: 'true' }), null);
});

test('OpenRouter fallback accepts only an explicit free router or :free model', () => {
  assert.deepEqual(
    getOpenRouterFallbackConfig({
      OPENROUTER_FALLBACK_ENABLED: 'true',
      OPENROUTER_API_KEY: 'test-key',
    }),
    { apiKey: 'test-key', model: 'openrouter/free' },
  );
  assert.equal(
    getOpenRouterFallbackConfig({
      OPENROUTER_FALLBACK_ENABLED: 'true',
      OPENROUTER_API_KEY: 'test-key',
      OPENROUTER_FALLBACK_MODEL: 'anthropic/claude-sonnet',
    }),
    null,
  );
});

test('OpenRouter fallback sends one non-streaming JSON-only free-model request', async () => {
  let request;
  const result = await generateOpenRouterFallback({
    apiKey: 'test-key',
    systemInstruction: 'system',
    prompt: 'prompt',
    fetchImpl: async (url, init) => {
      request = { url, init, body: JSON.parse(init.body) };
      return {
        ok: true,
        json: async () => ({
          model: 'nvidia/nemotron-3-ultra:free',
          choices: [{ message: { content: '{"ok":true}' } }],
        }),
      };
    },
  });

  assert.equal(request.url, 'https://openrouter.ai/api/v1/chat/completions');
  assert.equal(request.init.method, 'POST');
  assert.equal(request.body.model, 'openrouter/free');
  assert.deepEqual(request.body.response_format, { type: 'json_object' });
  assert.equal(request.body.stream, false);
  assert.equal(result.text, '{"ok":true}');
  assert.equal(result.model, 'nvidia/nemotron-3-ultra:free');
});

test('OpenRouter fallback rejects paid model identifiers before making a request', async () => {
  await assert.rejects(
    generateOpenRouterFallback({
      apiKey: 'test-key',
      model: 'openai/gpt-5',
      systemInstruction: 'system',
      prompt: 'prompt',
      fetchImpl: async () => { throw new Error('network should not be called'); },
    }),
    /OPENROUTER_PAID_MODEL_REJECTED/,
  );
});

test('OpenRouter analysis payload validation rejects incomplete or malformed JSON objects', () => {
  assert.equal(isValidEventAnalysisPayload(null), false);
  assert.equal(isValidEventAnalysisPayload({ title: 'incomplete' }), false);
});
test('OpenRouter fallback rejects a paid model returned by the upstream router', async () => {
  await assert.rejects(
    generateOpenRouterFallback({
      apiKey: 'test-key',
      systemInstruction: 'system',
      prompt: 'prompt',
      fetchImpl: async () => ({
        ok: true,
        json: async () => ({
          model: 'anthropic/claude-sonnet',
          choices: [{ message: { content: '{"ok":true}' } }],
        }),
      }),
    }),
    /OPENROUTER_PAID_RESPONSE_REJECTED/,
  );
});


const validProjectRoadmap = {
  executiveSummary: 'A bounded passive review.',
  priorityFixes: [{
    title: 'Enable HTTPS',
    reason: 'The scan reported HTTP.',
    priority: 'high',
    steps: ['Configure TLS', 'Redirect HTTP'],
  }],
  productIdeas: [{
    name: 'Improve onboarding',
    problem: 'Users need clearer setup steps.',
    benefit: 'Fewer setup errors.',
    priority: 'medium',
    complexity: 'low',
    features: ['Guided checklist'],
  }],
  architectureNotes: ['Keep payment actions server-authorized.'],
  caveats: ['A passive scan is not a source-code audit.'],
};

test('project-roadmap validator accepts the complete roadmap schema', () => {
  assert.equal(isValidProjectRoadmapPayload(validProjectRoadmap), true);
});

test('project-roadmap validator rejects incomplete nested fields and invalid enums', () => {
  assert.equal(isValidProjectRoadmapPayload(null), false);
  assert.equal(isValidProjectRoadmapPayload({ ...validProjectRoadmap, priorityFixes: [{ title: 'Missing steps' }] }), false);
  assert.equal(isValidProjectRoadmapPayload({
    ...validProjectRoadmap,
    productIdeas: [{ ...validProjectRoadmap.productIdeas[0], priority: 'critical' }],
  }), false);
});
