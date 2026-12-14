import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const migration = readFileSync(new URL('../supabase/migrations/20261208195500_revoke_creator_rights_trigger_rpcs.sql', import.meta.url), 'utf8');
const original = readFileSync(new URL('../supabase/migrations/20261206150000_agent_marketplace_pfo_sales.sql', import.meta.url), 'utf8');

for (const name of [
  'invalidate_creator_asset_on_agent_snapshot_change',
  'disable_agent_sale_on_transfer_consent_revocation',
]) {
  test('trigger-only SECURITY DEFINER function ' + name + ' is not exposed as an RPC', () => {
    const functionDefinition = new RegExp('create or replace function public\\.' + name + '\\(', 'i');
    const revokeStatement = new RegExp('revoke all on function public\\.' + name + '\\(\\) from public, anon, authenticated', 'i');

    // The historical marketplace migration defines the trigger function. The
    // idempotent follow-up migration revokes direct PostgREST/RPC execution.
    assert.match(original, functionDefinition);
    assert.match(migration, revokeStatement);
  });
}
