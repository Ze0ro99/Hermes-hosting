import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const migration = await readFile(
  new URL('../supabase/migrations/20261210143000_public_recent_map_hazards_rpc.sql', import.meta.url),
  'utf8',
);

test('public map RPC exposes only bounded source-attributed hazard fields', () => {
  const sql = migration.replace(/^\s*--.*$/gm, '');
  assert.match(sql, /security\s+invoker/i);
  assert.doesNotMatch(sql, /security\s+definer/i);
  assert.match(sql, /set\s+search_path\s*=\s*''/i);
  assert.match(sql, /h\.observed_at\s*>=\s*now\(\)\s*-\s*interval\s+'6 hours'/i);
  assert.match(sql, /limit\s+50/i);
  assert.match(sql, /usgs-earthquakes/);
  assert.match(sql, /nasa-eonet/);
  assert.match(sql, /gdacs-global-disasters/);
  assert.match(sql, /h\.latitude\s+between\s+-90\s+and\s+90/i);
  assert.match(sql, /h\.longitude\s+between\s+-180\s+and\s+180/i);
  assert.match(sql, /revoke\s+all\s+on\s+function/i);
  assert.match(sql, /grant\s+execute\s+on\s+function.*to\s+anon,\s*authenticated/i);
  assert.doesNotMatch(sql, /\b(drop|truncate|delete)\s+(table|from)\b/i);
  assert.doesNotMatch(sql, /wallet|payment|ledger|user_email|email_address/i);
});
