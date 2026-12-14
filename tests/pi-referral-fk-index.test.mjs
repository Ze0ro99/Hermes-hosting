import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

test('referral-code foreign key receives an additive supporting index', async () => {
  const sql = await readFile(
    new URL('../supabase/migrations/20261208210000_pi_referral_fk_index.sql', import.meta.url),
    'utf8',
  );
  assert.match(sql, /create index if not exists pi_referrals_referral_code_idx/i);
  assert.match(sql, /on public\.pi_referrals\s*\(referral_code\)/i);
  assert.doesNotMatch(sql, /drop\s+(table|index|constraint)|truncate|delete\s+from/i);
});
