import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const sql = readFileSync(
  new URL('../supabase/migrations/20261206183000_index_marketplace_foreign_keys.sql', import.meta.url),
  'utf8',
);

const expected = [
  ['agent_catalog_instances', 'catalog_template_id'],
  ['agent_marketplace_rental_entitlements', 'agent_id'],
  ['agent_marketplace_rental_entitlements', 'creator_pi_uid'],
  ['agent_marketplace_sales', 'agent_id'],
  ['agent_marketplace_sales', 'asset_id'],
  ['agent_marketplace_sales', 'seller_pi_uid'],
  ['creator_asset_audit', 'asset_id'],
  ['creator_asset_permissions', 'asset_id,owner_pi_uid'],
];

test('every remaining Mainnet foreign key linter warning receives a covering index', () => {
  for (const [table, columns] of expected) {
    const escapedColumns = columns.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const pattern = new RegExp(
      'create index if not exists [a-z0-9_]+\\s+on public\\.' + table +
      '\\s*\\(' + escapedColumns + '\\)',
      'i',
    );
    assert.match(sql, pattern, table + '(' + columns + ')');
  }
});

test('index migration is idempotent and data preserving', () => {
  assert.equal((sql.match(/create index if not exists/gi) || []).length, expected.length);
  assert.doesNotMatch(sql, /drop index|drop table|truncate|delete from|update public\./i);
});
