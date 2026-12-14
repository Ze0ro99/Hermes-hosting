import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const migration = await readFile(
  new URL('../supabase/migrations/20261210141700_gdacs_hazard_source_registry.sql', import.meta.url),
  'utf8',
);

test('GDACS hazard source is registered idempotently for fresh and existing projects', () => {
  const sql = migration.replace(/^\s*--.*$/gm, '');
  assert.match(sql, /insert\s+into\s+public\.source_registry/i);
  assert.match(sql, /'gdacs-global-disasters'/);
  assert.match(sql, /'hazard'/);
  assert.match(sql, /'www\.gdacs\.org'/);
  assert.match(sql, /on\s+conflict\s*\(\s*source_key\s*\)\s+do\s+update/i);
  assert.match(sql, /provider-owned\s+Point coordinates/i);
  assert.match(sql, /'EQ'.*'TC'.*'FL'.*'VO'.*'WF'.*'DR'/s);
  assert.doesNotMatch(sql, /\b(drop|truncate|delete)\s+(table|from)\b/i);
});

test('GDACS upsert preserves the operator-controlled enabled flag', () => {
  const sql = migration.replace(/^\s*--.*$/gm, '');
  const conflictClause = sql.split(/on\s+conflict/i)[1] || '';
  assert.doesNotMatch(conflictClause, /enabled\s*=\s*excluded\.enabled/i);
  assert.match(conflictClause, /updated_at\s*=\s*now\(\)/i);
});
