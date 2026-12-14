import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const panel = await readFile(new URL('../components/PiMonthlySubscriptionPanel.tsx', import.meta.url), 'utf8');

test('an expired browser session requires Pi sign-in before checkout is offered', () => {
  assert.match(panel, /async function authenticatePiSession\(includePaymentsScope = false\)/);
  assert.match(panel, /async function signInAndRefresh\(\)/);
  assert.match(
    panel,
    /state\?\.authenticated === true \? buyMonthlyPass\(\) : signInAndRefresh\(\)/
  );
  assert.match(
    panel,
    /state\?\.authenticated !== true \? copy\.signIn : active \? copy\.renew : copy\.subscribe/
  );
  assert.match(
    panel,
    /disabled=\{busy \|\| refreshing \|\| \(state\?\.authenticated === true && state\.paymentsReady !== true\)\}/
  );
});

test('membership recheck verifies the Pi session and refreshes the entitlement without opening checkout', () => {
  const signInStart = panel.indexOf('async function signInAndRefresh()');
  const purchaseStart = panel.indexOf('async function buyMonthlyPass()', signInStart);
  assert.ok(signInStart >= 0 && purchaseStart > signInStart);

  const signInBlock = panel.slice(signInStart, purchaseStart);
  assert.match(signInBlock, /await authenticatePiSession\(false\)/);
  assert.doesNotMatch(signInBlock, /'payments'/);
  assert.match(signInBlock, /const current = await refresh\(\)/);
  assert.doesNotMatch(signInBlock, /createPayment/);

  const authStart = panel.indexOf('async function authenticatePiSession(includePaymentsScope = false)');
  const authEnd = panel.indexOf('async function signInAndRefresh()', authStart);
  const authBlock = panel.slice(authStart, authEnd);
  assert.ok(authEnd > authStart);
  assert.match(authBlock, /window\.Pi\.authenticate\(includePaymentsScope \? \['username', 'payments'\] : \['username'\]/);
  assert.match(authBlock, /fetch\('\/api\/pi\/auth'/);
  assert.match(authBlock, /completeInterruptedPayment\(incompletePayment as PaymentRecord, token\)/);
  assert.match(authBlock, /return \{ accessToken, recoveredIncomplete: Boolean\(incompletePayment\) \}/);
});

test('the server rechecks entitlement and checkout readiness before a new wallet payment', () => {
  const purchaseStart = panel.indexOf('async function buyMonthlyPass()');
  const checkoutStart = panel.indexOf('window.Pi!.createPayment', purchaseStart);
  assert.ok(purchaseStart >= 0 && checkoutStart > purchaseStart);

  const guardBlock = panel.slice(purchaseStart, checkoutStart);
  assert.match(guardBlock, /authenticatePiSession\(true\)/);
  assert.match(guardBlock, /const current = await refresh\(\)/);
  assert.match(guardBlock, /current\?\.authenticated !== true \|\| current\.status === 'ledger_unavailable'/);
  assert.match(guardBlock, /current\.paymentsReady !== true/);
  assert.match(guardBlock, /current\.active === true && \(recoveredIncomplete \|\| !renewalRequested\)/);
  assert.match(guardBlock, /setMessage\(copy\.active\);[\s\S]*?return;/);
});

test('refresh returns the freshly fetched entitlement to checkout guards', () => {
  assert.match(
    panel,
    /const payload = await response\.json\(\)\.catch\(\(\) => \(\{\}\)\) as PaymentEntitlement;[\s\S]*?return payload;/
  );
});
