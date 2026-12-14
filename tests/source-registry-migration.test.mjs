import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const migration = await readFile(
  new URL('../supabase/migrations/20261210110000_multi_publisher_rss_registry.sql', import.meta.url),
  'utf8',
);

test('multi-publisher RSS registry migration is idempotent for fresh and existing projects', () => {
  assert.match(migration, /insert\s+into\s+public\.source_registry/i);
  assert.match(migration, /on\s+conflict\s*\(\s*source_key\s*\)\s+do\s+update/i);
  assert.match(migration, /'bbc-news-rss'/);
  assert.match(migration, /'news'/);
  assert.match(migration, /'independent_corroboration',\s*false/i);
  assert.match(migration, /publisher_publication/);
  assert.equal((migration.match(/https:\/\//g) || []).length, 12);
  assert.doesNotMatch(migration, /\b(drop|truncate|delete)\s+(table|from)\b/i);
});

test('registry upsert preserves an operator-controlled source enabled flag', () => {
  const executableSql = migration.replace(/^\s*--.*$/gm, '');
  const conflictClause = executableSql.split(/on\s+conflict/i)[1] || '';
  assert.doesNotMatch(conflictClause, /enabled\s*=\s*excluded\.enabled/i);
  assert.match(conflictClause, /updated_at\s*=\s*now\(\)/i);
});
