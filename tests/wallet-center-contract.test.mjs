import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const route = await readFile(new URL('../app/api/pi/wallet/route.ts', import.meta.url), 'utf8');
const view = await readFile(new URL('../components/WalletCenter.tsx', import.meta.url), 'utf8');
const nav = await readFile(new URL('../components/GatewayNavigation.tsx', import.meta.url), 'utf8');
const page = await readFile(new URL('../app/portals/wallet/page.tsx', import.meta.url), 'utf8');
const sdk = await readFile(new URL('../lib/pi-sdk-client.ts', import.meta.url), 'utf8');

test('wallet API requires an encrypted Pi session and verifies the same UID through the Pi Platform', () => {
  assert.match(route, /openPiAppStudioSession/);
  assert.match(route, /exchangePiAccessToken/);
  assert.match(route, /identity\.user\.uid !== session\.uid/);
  assert.match(route, /PI_APP_SESSION_COOKIE/);
});

test('wallet API accesses private user-scoped ledgers through server-only Supabase credentials', () => {
  assert.match(route, /getSupabaseServerKey/);
  assert.match(route, /getSupabaseServerHeaders/);
  assert.match(route, /user_wallets/);
  assert.match(route, /pi_economy_ledger/);
  assert.match(route, /pi_subscription_payments/);
  assert.match(route, /pi_uid: owner/);
  assert.match(route, /owner_pi_uid: owner/);
  assert.match(route, /Cache-Control.*no-store/);
});

test('wallet response excludes payment IDs, transaction hashes and key material', () => {
  assert.doesNotMatch(route, /seedPhrase|privateKey|secretKey|txid|paymentId|last_payment_id/);
  assert.match(route, /transfersEnabled: false/);
  assert.match(route, /withdrawalsEnabled: false/);
  assert.match(route, /signingEnabled: false/);
});

test('wallet UI distinguishes internal PFO/PFOs accounting from Pi and offers only the existing explicit subscription checkout', () => {
  assert.match(view, /internal application accounting units/i);
  assert.match(view, /not Pi/i);
  assert.match(view, /Pi Browser/i);
  assert.match(view, /PiMonthlySubscriptionPanel/);
  assert.match(view, /copy\.noSigning/);
  assert.match(view, /copy\.noTransfers/);
});

test('Wallet is available through localized application navigation', () => {
  assert.match(nav, /href: '\/portals\/wallet'/);
  assert.match(nav, /محفظة Foresight/);
  assert.match(page, /GatewayNavigation/);
  assert.match(page, /WalletCenter/);
});


test('Pi public wallet address is opt-in, session-only, and never triggers transaction signing', () => {
  assert.match(view, /authenticate\(\['username', 'wallet_address'\]/);
  assert.match(view, /setPiWalletAddress\(address\)/);
  assert.match(view, /setPiWalletAddress\(''\)/);
  assert.match(view, /foresight:analysis-history-updated/);
  assert.match(view, /walletAddressConsent/);
  assert.doesNotMatch(view, /submitTransaction|signTransaction|localStorage\.setItem|sessionStorage\.setItem/);
  assert.match(sdk, /wallet_address\?: string/);
});