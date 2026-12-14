import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const locales = ['en', 'ar', 'fr', 'id', 'vi'];
const studio = await readFile(new URL('../lib/studio-i18n.ts', import.meta.url), 'utf8');
const portal = await readFile(new URL('../components/AgentContractStudioPortal.tsx', import.meta.url), 'utf8');
const risk = await readFile(new URL('../components/RiskAgentGeneratorView.tsx', import.meta.url), 'utf8');

test('agent and contract studio fallback text and model disclaimer cover every supported locale', () => {
  for (const locale of locales) {
    assert.match(studio, new RegExp('^\\s*' + locale + ': \\{', 'm'));
  }
  assert.match(portal, /STUDIO_COPY\[locale\]/);
  assert.match(studio, /scenarioDisclaimer: 'Scenario inputs · manual assumptions only/);
  assert.match(risk, /ui\.scenarioDisclaimer/);
});

test('AI-generated scenario source and verification caveats remain explicit', () => {
  assert.match(portal, /copy\.modelSource/);
  assert.match(portal, /copy\.fallbackSummary/);
  assert.match(portal, /setError\(copy\.analysisFailed\)/);
  assert.match(portal, /copy\.unverifiedProjection/);
});
