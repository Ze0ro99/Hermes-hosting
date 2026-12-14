import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { buildPiAnalysisHistoryPayload } from '../lib/pi-private-analysis-history.mjs';

test('analysis history allow-list stores bounded report fields and omits raw coordinates', () => {
  const result = buildPiAnalysisHistoryPayload({
    title: 'A'.repeat(400),
    summary: 'Bounded summary; api_key=sk-0123456789abcdefghijkl; contact owner@example.test; coordinates 31.9500, 35.9100',
    technicalDetails: 'Technical notes',
    sourceName: 'Example source',
    coordinates: {
      city: 'Amman',
      regionCode: 'JO',
      asnOrHub: 'Example edge',
      lat: 31.95,
      lng: 35.91,
      walletSeed: 'must never be stored'
    },
    evidenceAssessment: {
      confidenceLevel: 'medium',
      confidenceRationale: 'The public evidence is incomplete.',
      inferences: Array.from({ length: 30 }, (_, i) => `Inference ${i}`),
      uncertainties: ['Unconfirmed source']
    },
    achEvidence: {
      human_error: { polarity: 'supporting', weight: 40, note: 'A bounded note' },
      private_secret: { polarity: 'secret', weight: 100, note: 'must not pass through' }
    },
    scenarioDelta: { adaptation: 12, fragmentation: 0, fragility: -5 },
    prompt: 'raw user prompt',
    accessToken: 'private token',
    walletPrivateKey: 'private key'
  });

  assert.equal(result.title.length, 240);
  assert.ok(result.summary.includes('credential redacted'));
  assert.ok(result.summary.includes('email redacted'));
  assert.ok(result.summary.includes('coordinates redacted'));
  assert.equal(result.summary.includes('sk-0123456789'), false);
  assert.equal(result.summary.includes('owner@example.test'), false);
  assert.equal(result.summary.includes('31.9500'), false);
  assert.equal(result.summary.includes('35.9100'), false);
  assert.equal(result.coordinates.city, 'Amman');
  assert.equal(result.coordinates.regionCode, 'JO');
  assert.equal('lat' in result.coordinates, false);
  assert.equal('lng' in result.coordinates, false);
  assert.equal('prompt' in result, false);
  assert.equal('accessToken' in result, false);
  assert.equal('walletPrivateKey' in result, false);
  assert.equal('private_secret' in result.achEvidence, false);
  assert.equal(result.evidenceAssessment.inferences.length, 20);
  assert.equal(result.achEvidence.human_error.weight, 40);
});

test('analysis history uses only the verified session UID after entitlement checks', async () => {
  const route = await readFile(new URL('../app/api/analyze-event/route.ts', import.meta.url), 'utf8');
  const historyRoute = await readFile(new URL('../app/api/pi/analysis-history/route.ts', import.meta.url), 'utf8');
  const migration = await readFile(new URL('../supabase/migrations/20261206200000_private_pi_analysis_history.sql', import.meta.url), 'utf8');

  assert.ok(route.indexOf('verifiedUid !== session.uid') < route.indexOf('getPiMonthlyEntitlement(session.uid)'));
  assert.ok(route.indexOf('getPiMonthlyEntitlement(session.uid)') < route.indexOf('persistPiAnalysisHistory({'));
  assert.match(route, /uid: session\.uid/);
  assert.match(route, /rawBody,/);
  assert.match(historyRoute, /verifiedUid !== session\.uid/);
  assert.match(historyRoute, /getPiMonthlyEntitlement\(session\.uid\)/);
  assert.match(historyRoute, /listPiAnalysisHistory\(\{ uid: session\.uid, limit \}\)/);

  assert.match(migration, /create schema if not exists private/i);
  assert.match(migration, /enable row level security/i);
  assert.match(migration, /revoke all on schema private from public, anon, authenticated/i);
  assert.match(migration, /grant usage on schema private to service_role/i);
  assert.match(migration, /grant select, insert on table private\.pi_user_analysis_history to service_role/i);
  assert.match(migration, /interval '30 days'/i);
  assert.match(migration, /create or replace function public\.prune_pi_user_analysis_history/i);
  assert.match(migration, /cron\.schedule/);
  assert.match(migration, /prune-pi-user-analysis-history/);
  assert.match(migration, /revoke all on function public\.record_pi_user_analysis_history[\s\S]*from public, anon, authenticated/i);
  assert.match(migration, /grant execute on function public\.record_pi_user_analysis_history[\s\S]*to service_role/i);
});

test('private history UI is localized and refreshes after Pi authentication and analysis save', async () => {
  const panel = await readFile(new URL('../components/AnalysisHistoryPanel.tsx', import.meta.url), 'utf8');
  const workspace = await readFile(new URL('../components/ResearchWorkspace.tsx', import.meta.url), 'utf8');
  const subscription = await readFile(new URL('../components/PiMonthlySubscriptionPanel.tsx', import.meta.url), 'utf8');

  assert.match(panel, /fetch\('\/api\/pi\/analysis-history\?limit=20'/);
  assert.match(panel, /foresight:analysis-history-updated/);
  for (const locale of ['en:', 'ar:', 'fr:', 'id:', 'vi:']) assert.ok(panel.includes(locale));
  assert.match(workspace, /<AnalysisHistoryPanel locale=\{locale\} \/>/);
  assert.equal((workspace.match(/foresight:analysis-history-updated/g) || []).length, 3);
  assert.match(subscription, /window\.dispatchEvent\(new Event\('foresight:analysis-history-updated'\)\)/);
});
