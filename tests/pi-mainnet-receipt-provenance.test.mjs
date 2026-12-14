import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

test('Pi app receipt provenance migration publishes only sanitized exact matches', async () => {
  const sql = await readFile(
    new URL('../supabase/migrations/20261213110000_pi_chain_app_receipt_provenance.sql', import.meta.url),
    'utf8',
  );

  assert.match(sql, /revoke select on public\.pi_chain_transactions from anon, authenticated/i);
  assert.match(sql, /grant select\s*\(\s*hash,\s*paging_token,\s*ledger_sequence/i);
  assert.match(sql, /t\.signatures_sha256 is not null/i);
  assert.match(sql, /t\.signature_count > 0/i);
  assert.match(sql, /o\.transaction_successful is true/i);
  assert.match(sql, /o\.operation_type = 'payment'/i);
  assert.match(sql, /o\.asset_type = 'native'/i);
  assert.match(sql, /o\.to_account = i\.receiving_wallet_address/i);
  assert.match(sql, /o\.amount \* 10000000 = p\.amount_stroops::numeric/i);
  assert.match(sql, /grant select on public\.pi_chain_verified_app_receipts to anon, authenticated/i);
  assert.doesNotMatch(sql, /select\s+[^;]*owner_pi_uid/is);
  assert.doesNotMatch(sql, /select\s+[^;]*p\.metadata/is);
});

test('receipt provenance view grants only public SELECT access after least-privilege migration', async () => {
  const sql = await readFile(
    new URL('../supabase/migrations/20261214110000_restrict_pi_receipt_provenance_view_grants.sql', import.meta.url),
    'utf8',
  );

  assert.match(sql, /revoke all privileges on table public\.pi_chain_verified_app_receipts from anon, authenticated/i);
  assert.match(sql, /grant select on table public\.pi_chain_verified_app_receipts to anon, authenticated/i);
  assert.doesNotMatch(sql, /grant\s+(insert|update|delete|truncate|references|trigger)\s+on\s+(table\s+)?public\.pi_chain_verified_app_receipts\s+to\s+(anon|authenticated)/i);
});


test('verified app receipt view is invoker-secure and readable only by the server role', async () => {
  const hardeningSql = await readFile(
    new URL('../supabase/migrations/20261214120000_pi_receipt_view_invoker_only.sql', import.meta.url),
    'utf8',
  );
  const route = await readFile(
    new URL('../app/api/pi/mainnet-activity/route.ts', import.meta.url),
    'utf8',
  );

  assert.match(hardeningSql, /alter view public\.pi_chain_verified_app_receipts\s+set \(security_invoker = true\)/i);
  assert.match(hardeningSql, /revoke all privileges on table public\.pi_chain_verified_app_receipts\s+from public, anon, authenticated/i);
  assert.match(hardeningSql, /grant select on table public\.pi_chain_verified_app_receipts\s+to service_role/i);
  assert.match(route, /getSupabaseServerKey\(\)/);
  assert.match(route, /getSupabaseServerHeaders\(serverKey\)/);
  assert.match(route, /NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY/);
  assert.match(route, /name === 'verifiedAppReceipts'\s*\?\s*serverHeaders\s*:\s*publicHeaders/);
});

test('receipt provenance view grants service_role SELECT only', async () => {
  const sql = await readFile(
    new URL('../supabase/migrations/20261213224100_pi_receipt_view_service_role_select_only.sql', import.meta.url),
    'utf8',
  );

  assert.match(sql, /revoke all privileges on table public\.pi_chain_verified_app_receipts\s+from service_role/i);
  assert.match(sql, /grant select on table public\.pi_chain_verified_app_receipts\s+to service_role/i);
  assert.doesNotMatch(
    sql,
    /grant\s+(insert|update|delete|truncate|references|trigger|maintain)\s+on\s+(table\s+)?public\.pi_chain_verified_app_receipts\s+to\s+service_role/i,
  );
});
