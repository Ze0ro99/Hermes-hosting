import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const migration = await readFile(
  new URL("../supabase/migrations/20261207101500_hermes_device_pairing_and_signed_heartbeat.sql", import.meta.url),
  "utf8",
);
const normalized = migration.replace(/\s+/g, " ").toLowerCase();
const count = (pattern) => (migration.match(pattern) || []).length;

test("Hermes migration is one transaction and each RPC is declared exactly once", () => {
  assert.equal(count(/^begin;$/gim), 1);
  assert.equal(count(/^commit;$/gim), 1);
  assert.equal(count(/create table if not exists public\.hermes_device_pairing_codes/gi), 1);
  const signatures = [
    "create_hermes_device_pairing_code(text, text, timestamptz)",
    "consume_hermes_device_pairing_code(text, text, text)",
    "revoke_hermes_runtime_device(text, uuid)",
    "record_hermes_runtime_heartbeat(text, uuid, uuid, text, timestamptz, text)",
  ];
  for (const signature of signatures) {
    const functionName = signature.slice(0, signature.indexOf("("));
    assert.equal(count(new RegExp("create or replace function public\\." + functionName + "\\s*\\(", "gi")), 1);
    assert.ok(normalized.includes("revoke all on function public." + signature + " from public, anon, authenticated;"));
    assert.ok(normalized.includes("grant execute on function public." + signature + " to service_role;"));
  }
  assert.doesNotMatch(migration, /create or replace function public\.record_hermes_runtime_receipt/i);
});

test("pairing codes remain private and enforce expiry, uniqueness, and device caps", () => {
  assert.match(migration, /enable row level security/i);
  assert.match(migration, /revoke all on table public\.hermes_device_pairing_codes from public, anon, authenticated/i);
  assert.match(migration, /grant all on table public\.hermes_device_pairing_codes to service_role/i);
  assert.ok(migration.includes("p_code_hash !~ '^[0-9a-f]{64}$'"));
  assert.ok(migration.includes("p_public_key_spki_base64 !~ '^[A-Za-z0-9+/]{59}=$'"));
  assert.match(migration, /interval '31 minutes'/i);
  assert.match(migration, /v_active_count >= 3/);
  assert.match(migration, /consumed_at is not null/i);
  assert.match(migration, /hashtextextended/i);
});

test("the signed-heartbeat RPC is rate-limited and cannot award PFO or run compute", () => {
  assert.match(migration, /function public\.record_hermes_runtime_heartbeat/i);
  assert.match(migration, /'heartbeat', 0,[\s\S]*?'device_signature_only', 'not_rewardable'/i);
  assert.match(migration, /interval '1 minute'/i);
  assert.match(migration, /'pfo_awarded', 0/i);
  assert.doesNotMatch(migration, /hermes_reward_ledger|program_enabled\s*=\s*true|settle_hermes_attested_receipt/i);
});
