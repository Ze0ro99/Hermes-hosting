import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const migration = readFileSync(
  new URL('../supabase/migrations/20261206180000_restrict_creator_asset_trigger_function_execute.sql', import.meta.url),
  'utf8',
);
const source = readFileSync(
  new URL('../supabase/migrations/20261206150000_agent_marketplace_pfo_sales.sql', import.meta.url),
  'utf8',
);

test('creator asset SECURITY DEFINER helpers are attached only as database triggers', () => {
  assert.match(source, /create trigger creator_asset_snapshot_changed[\s\S]*?execute function public\.invalidate_creator_asset_on_agent_snapshot_change\(\)/i);
  assert.match(source, /create trigger creator_asset_transfer_consent_revoked[\s\S]*?execute function public\.disable_agent_sale_on_transfer_consent_revocation\(\)/i);
});

test('trigger functions are not directly executable by anon or authenticated RPC callers', () => {
  for (const fn of [
    'disable_agent_sale_on_transfer_consent_revocation',
    'invalidate_creator_asset_on_agent_snapshot_change',
  ]) {
    const escaped = fn.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    assert.match(
      migration,
      new RegExp('revoke all on function public\\.' + escaped + '\\(\\)\\s+from public, anon, authenticated', 'i'),
    );
    assert.match(
      migration,
      new RegExp('grant execute on function public\\.' + escaped + '\\(\\)\\s+to service_role', 'i'),
    );
  }
});

test('the ACL migration does not alter trigger bodies, tables, data, or enable financial operations', () => {
  assert.doesNotMatch(migration, /drop trigger|create trigger|drop table|truncate|delete from|update public\./i);
  assert.doesNotMatch(migration, /program_enabled\s*=\s*true|enable.*payment|enable.*payout/i);
});
