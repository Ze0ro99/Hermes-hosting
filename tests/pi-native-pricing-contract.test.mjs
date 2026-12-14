import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

test('Pi reality guide does not imply market-oracle pricing or fiat conversion', async () => {
  const source = await readFile(new URL('../lib/i18n-data.ts', import.meta.url), 'utf8');
  const start = source.indexOf('export const PI_REALITY_VS_MYTH_I18N');
  const end = source.indexOf('export const CONSPIRACY_MAPS_I18N', start);
  assert.ok(start >= 0 && end > start, 'Pi reality guide block must be found');

  const section = source.slice(start, end);
  assert.doesNotMatch(
    section,
    /PiRC-203|PiRC-254|PI\/USD|\bUSDT\b|0\.67|median oracle|spread circuit breaker|سعر الصرف|أوراكل السوق/i,
  );
  assert.match(section, /بوحدتها الأصلية/);
  assert.match(section, /native units/);
  assert.match(section, /unité native/);
  assert.match(section, /satuan aslinya/);
  assert.match(section, /đơn vị gốc/);
});

test('Mainnet monthly pass documentation matches the deployed ledger state', async () => {
  const source = await readFile(new URL('../docs/PI_MAINNET_MONTHLY_PASS_RELEASE.md', import.meta.url), 'utf8');
  assert.match(source, /monthly entitlement and payment-intent migrations are applied/i);
  assert.match(source, /pi_subscription_ledger_ready/);
  assert.match(source, /Production Incoming Wallet is owner-reported connected and verified/i);
  assert.match(source, /Vercel Production has the public receiving address and server API key configured/i);
  assert.match(source, /Mainnet U2A and entitlement flags are enabled/i);
  assert.match(source, /Two completed Mainnet U2A payment records and two matching active 30-day entitlements are recorded/i);
  assert.match(source, /does not by itself verify public Discover listing/i);
  assert.match(source, /Do not run another real Mainnet purchase just to repeat the test/i);
  assert.doesNotMatch(source, /PI_APP_WALLET_ADDRESS.*remains unset/i);
  assert.doesNotMatch(source, /checkout remains preview-only/i);
  assert.doesNotMatch(source, /migration has \*\*not\*\* been confirmed as applied/i);
});

test('feature readiness distinguishes verified server-ledger settlement from the current visitor session', async () => {
  const source = await readFile(new URL('../app/api/pi/feature-readiness/route.ts', import.meta.url), 'utf8');
  assert.match(source, /completedMainnetPaymentRecorded: paymentEvidence\.verified/);
  assert.match(source, /private server-ledger record created only after Pi Platform completion and transaction read-back verification/);
  assert.match(source, /does not prove the current visitor/);
  assert.match(source, /No completed, read-back-verified Mainnet U2A payment record is currently available/);
});

test('Pi identity sign-in does not request the payments scope until checkout is explicitly selected', async () => {
  const source = await readFile(new URL('../components/PiMonthlySubscriptionPanel.tsx', import.meta.url), 'utf8');
  assert.match(source, /authenticatePiSession\(includePaymentsScope = false\)/);
  assert.match(source, /includePaymentsScope \? \['username', 'payments'\] : \['username'\]/);
  assert.match(source, /await authenticatePiSession\(false\)/);
  assert.match(source, /authenticatePiSession\(true\)/);
});

test('native recurring Pi Subscriptions remain distinct from the one-time U2A pass', async () => {
  const source = await readFile(new URL('../docs/PI_SUBSCRIPTIONS_MAINNET_INTEGRATION.md', import.meta.url), 'utf8');
  assert.match(source, /native recurring Pi Subscription-contract billing on Mainnet/i);
  assert.match(source, /app-defined, one-time U2A 30-day pass/i);
  assert.match(source, /manual renewal/i);
  assert.match(source, /Mainnet U2A flags are enabled and checkout is enabled for this Premium pass/i);
  assert.match(source, /The first real Pi Browser transaction remains unverified/i);
  assert.match(source, /Native recurring subscription contract, allowance, A2U, signing and transfers remain disabled/i);
  assert.doesNotMatch(source, /Mainnet payment\/approval\/ledger flags remain off/i);
});


test('Arabic web-exploit guidance does not claim an unavailable PiRC circuit breaker', async () => {
  const source = await readFile(new URL('../lib/i18n-data.ts', import.meta.url), 'utf8');
  assert.doesNotMatch(source, /PiRC-254/);
  assert.match(source, /رفض استدعاءات MCP غير الموثقة أو غير المصرح بها/);
  assert.match(source, /تطبيق تحديد المعدل وتسجيل إشارات الشذوذ/);
});
