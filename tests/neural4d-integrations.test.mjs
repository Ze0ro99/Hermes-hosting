import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import {
  deriveHermesDeviceLiveness,
  HERMES_HEARTBEAT_INTERVAL_SECONDS,
  HERMES_LIVENESS_WINDOW_SECONDS,
} from '../lib/obsidian/hermes-liveness.mjs';
import {
  clearNeural4DDraft,
  readNeural4DDraft,
  saveNeural4DDraft,
  NEURAL4D_DRAFT_STORAGE_KEY,
} from '../lib/obsidian/neural4d-draft-storage.mjs';

test('Hermes liveness requires a recent signed device heartbeat', () => {
  const now = Date.parse('2026-12-09T00:00:00.000Z');
  assert.equal(HERMES_HEARTBEAT_INTERVAL_SECONDS, 300);
  assert.equal(HERMES_LIVENESS_WINDOW_SECONDS, 660);
  const fresh = deriveHermesDeviceLiveness([{ status: 'active', last_seen_at: '2026-12-08T23:55:00.000Z' }], now);
  assert.equal(fresh.status, 'live');
  assert.equal(fresh.paired, true);
  assert.equal(fresh.heartbeatAgeSeconds, 300);
  assert.equal(deriveHermesDeviceLiveness([{ status: 'active', last_seen_at: '2026-12-08T23:45:00.000Z' }], now).status, 'stale');
  assert.equal(deriveHermesDeviceLiveness([{ status: 'active', last_seen_at: null }], now).paired, false);
  assert.equal(deriveHermesDeviceLiveness([{ status: 'active', last_seen_at: '2026-12-09T00:02:00.000Z' }], now).status, 'stale');
  assert.equal(deriveHermesDeviceLiveness([{ status: 'revoked', last_seen_at: '2026-12-08T23:59:00.000Z' }], now).status, 'unpaired');
});

test('4D hand-off storage is local, bounded, versioned and expires after one day', () => {
  let value = null;
  const storage = {
    getItem(key) { return key === NEURAL4D_DRAFT_STORAGE_KEY ? value : null; },
    setItem(key, next) { if (key !== NEURAL4D_DRAFT_STORAGE_KEY) throw new Error('wrong key'); value = next; },
    removeItem(key) { if (key === NEURAL4D_DRAFT_STORAGE_KEY) value = null; },
  };
  const now = Date.parse('2026-12-09T00:00:00.000Z');
  const draft = {
    createdAt: new Date(now).toISOString(),
    sourceStatus: 'source-backed',
    sourceTimestamp: new Date(now).toISOString(),
    riskIndex: 46,
    phiPi: 1.4,
    documented: 3,
    disputed: 1,
    symbolic: 2,
    hermesPaired: true,
    hermesLastSeenAt: '2026-12-08T23:59:00.000Z',
    piMainnet: { status: 'live', ledgerSequence: 100, pulseMode: 'pi-mainnet-measured', pulseHz: 0.2 },
    recommendedAgent: 'Temporal Risk Sentinel (draft)',
    sorobanSpec: 'Monitoring Oracle concept (hash-only draft)',
    status: 'draft_only',
    caveat: 'Heuristic, draft-only.',
  };
  assert.equal(saveNeural4DDraft(storage, draft, now), true);
  assert.equal(readNeural4DDraft(storage, now).riskIndex, 46);
  assert.equal(readNeural4DDraft(storage, now).hermesLastSeenAt, '2026-12-08T23:59:00.000Z');
  assert.equal(readNeural4DDraft(storage, now + 25 * 60 * 60 * 1000), null);
  assert.equal(clearNeural4DDraft(storage), true);
  assert.equal(value, null);
});

test('Hermes status route verifies Pi identity and scopes the private query by owner UID', async () => {
  const route = await readFile(new URL('../app/api/hermes/status/route.ts', import.meta.url), 'utf8');
  assert.match(route, /openPiAppStudioSession/);
  assert.match(route, /exchangePiAccessToken/);
  assert.match(route, /identity\.user\.uid !== session\.uid/);
  assert.match(route, /getSupabaseServerHeaders/);
  assert.match(route, /hermes_runtime_devices/);
  assert.match(route, /owner_pi_uid: 'eq\.' \+ identity\.user\.uid/);
  assert.match(route, /select: 'status,last_seen_at'/);
  assert.doesNotMatch(route, /NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY/);
  assert.doesNotMatch(route, /public_key_spki_base64|signature_base64|receipt_id/);
});

test('browser Hermes indicator is private and public MCP snapshot excludes device state', async () => {
  const engine = await readFile(new URL('../components/observatory/Neural4DEngine.tsx', import.meta.url), 'utf8');
  const mcp = await readFile(new URL('../app/api/mcp/route.ts', import.meta.url), 'utf8');
  assert.match(engine, /fetch\('\/api\/hermes\/status'/);
  assert.match(engine, /status === 'live' && payload\.paired === true/);
  const start = mcp.indexOf("if (toolName === 'get_4d_observatory_snapshot')");
  const end = mcp.indexOf('const dataset = DATASETS', start);
  const snapshot = mcp.slice(start, end);
  assert.doesNotMatch(snapshot, /hermes_runtime_devices|hermes_runtime_receipts|owner_pi_uid/);
});
