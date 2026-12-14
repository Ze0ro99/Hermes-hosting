import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { buildGuideReply, detectGuideLocale } from '../lib/guide-assistant.mjs';

const migration = readFileSync(new URL('../supabase/migrations/20261205120000_agent_catalog_hermes_rewards.sql', import.meta.url), 'utf8');
const workbench = readFileSync(new URL('../supabase/functions/agent-workbench/index.ts', import.meta.url), 'utf8');

test('catalog migration seeds exactly 10,000 rows for each blueprint family', () => {
  assert.match(migration, /generate_series\(1, 10000\)/i);
  assert.match(migration, /'smart_contract_agent'::text/i);
  assert.match(migration, /'smart_contract'::text/i);
  assert.match(migration, /'ai_agent'::text/i);
  assert.match(migration, /unique \(catalog_kind, ordinal\)/i);
});

test('all generated catalog entries remain draft-only and cannot execute on either network', () => {
  assert.match(migration, /testnet_enabled boolean not null default false check \(testnet_enabled = false\)/i);
  assert.match(migration, /mainnet_enabled boolean not null default false check \(mainnet_enabled = false\)/i);
  assert.match(migration, /execution_mode text not null default 'draft_only' check \(execution_mode = 'draft_only'\)/i);
  assert.match(migration, /asset_signing', false/i);
  assert.match(migration, /transfer_capability', false/i);
});

test('catalog pricing and Hermes rewards default disabled until owner policy approval', () => {
  assert.match(migration, /policy_status text not null default 'awaiting_owner_approval'/i);
  assert.match(migration, /program_enabled boolean not null default false/i);
  assert.match(migration, /pfo_per_compute_unit bigint/i);
  assert.match(migration, /minimum_tasks_for_three_months integer/i);
  assert.match(migration, /pending_external_attestation/i);
});

test('Hermes receipts are idempotent, time bounded, quota limited, and provisional', () => {
  assert.match(migration, /p_receipt_id uuid/i);
  assert.match(migration, /abs\(extract\(epoch from \(now\(\) - p_occurred_at\)\)\) > 300/i);
  assert.match(migration, /HERMES_DAILY_QUOTA_EXCEEDED/i);
  assert.match(migration, /HERMES_RECEIPT_ID_REUSED/i);
  assert.match(migration, /verification_level', 'device_signature_only'/i);
  assert.match(migration, /pfo_awarded', 0/i);
});

test('Arabic guide detects Arabic and describes the 30k catalogue without claiming execution', () => {
  assert.equal(detectGuideLocale('كيف أستخدم الوكلاء؟'), 'ar');
  const reply = buildGuideReply('كيف أستخدم كتالوج الوكلاء؟');
  assert.equal(reply.locale, 'ar');
  assert.match(reply.answer, /10,000/);
  assert.match(reply.answer, /تشغيل Testnet وMainnet معطل/i);
});

test('guide clearly states A2U remains disabled and Hermes rewards are not activated', () => {
  assert.match(buildGuideReply('Are Pi payments enabled?').answer, /A2U remains disabled/i);
  assert.match(buildGuideReply('مكافآت Hermes').answer, /غير مفعلتين/i);
});

test('catalog installation is implemented as a private Pi UID-bound draft RPC', () => {
  assert.ok(workbench.includes('async function installCatalogDraft('));
  assert.ok(workbench.includes('case "catalog_install_draft":'));
  assert.ok(workbench.includes('admin.rpc("install_agent_catalog_template"'));
  assert.ok(workbench.includes('p_owner_pi_uid: uid'));
  assert.ok(workbench.includes('executionMode: instance.execution_mode'));
  assert.ok(workbench.includes('No agent or contract was executed, deployed, signed, or charged.'));
});

test('guide language detection supports Arabic, French, Indonesian, Vietnamese and English fallback', () => {
  assert.equal(detectGuideLocale('bonjour, comment utiliser le contrat'), 'fr');
  assert.equal(detectGuideLocale('bagaimana memakai agen'), 'id');
  assert.equal(detectGuideLocale('Hướng dẫn tác nhân'), 'vi');
  assert.equal(detectGuideLocale('Tell me about the app'), 'en');
});
