import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const migration = readFileSync(
  new URL('../supabase/migrations/20261206060000_url_inspection_rate_limit_rpc.sql', import.meta.url),
  'utf8',
);

test('URL inspection quota migration creates a private hashed-subject bucket', () => {
  assert.match(migration, /create table if not exists public\.url_inspection_rate_limits/i);
  assert.match(migration, /subject_hash text primary key/i);
  assert.match(migration, /\^\[0-9a-f\]\{64\}\$/);
  assert.match(migration, /enable row level security/i);
  assert.match(migration, /revoke all on table public\.url_inspection_rate_limits from public, anon, authenticated, service_role/i);
});

test('quota RPC is atomic, bounded, and service-role-only', () => {
  assert.match(migration, /create or replace function public\.consume_url_inspection_slot/i);
  assert.match(migration, /security definer/i);
  assert.match(migration, /set search_path = ''/i);
  assert.match(migration, /on conflict \(subject_hash\) do update/i);
  assert.match(migration, /p_limit > 100/i);
  assert.match(migration, /p_window_seconds > 3600/i);
  assert.match(migration, /revoke all on function public\.consume_url_inspection_slot[\s\S]*?from public, anon, authenticated/i);
  assert.match(migration, /grant execute on function public\.consume_url_inspection_slot[\s\S]*?to service_role/i);
});
