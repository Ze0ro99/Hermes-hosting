import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const worker = await readFile(new URL('../cloudflare-worker.ts', import.meta.url), 'utf8');

test('OpenNext custom entrypoint forwards HTTP fetch and exports scheduled()', () => {
  assert.match(worker, /from ["']\.\/\.open-next\/worker\.js["']/);
  assert.match(worker, /fetch:\s*handler\.fetch/);
  assert.match(worker, /export\s+async\s+function\s+scheduled\s*\(/);
  assert.match(worker, /context\.waitUntil\(refreshAll/);
});

test('Cron refresh skips sandbox and calls the existing application refresh routes', () => {
  assert.match(worker, /env\.PI_SANDBOX_MODE === "true"/);
  assert.match(worker, /env\.PI_MAINNET_APP_ENABLED !== "true"/);
  assert.match(worker, /WORKER_SELF_REFERENCE/);
  assert.match(worker, /["']\/api\/news["']/);
  assert.match(worker, /["']\/api\/global-sense["']/);
  assert.doesNotMatch(worker, /SUPABASE_SECRET_KEY|PI_APP_SESSION_SECRET|GEMINI_API_KEY/);
});
