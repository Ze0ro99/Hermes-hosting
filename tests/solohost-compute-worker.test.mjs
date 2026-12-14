import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { generateKeyPairSync } from 'node:crypto';
import {
  ALLOWED_JOB_TYPES,
  LIMITS,
  PROTOCOL_VERSION,
  createSignedReceipt,
  executeJob,
  hashJson,
  validateJobManifest,
  verifySignedReceipt,
} from '../solohost/foresight-compute-worker/worker.mjs';

const now = Date.parse('2026-12-07T14:00:00.000Z');

function manifest(jobType, input, overrides = {}) {
  return {
    jobId: 'job-test-001',
    jobType,
    input,
    inputSha256: hashJson(input),
    issuedAtUtc: new Date(now).toISOString(),
    deadlineAtUtc: new Date(now + 120_000).toISOString(),
    maxRuntimeMs: 1500,
    ...overrides,
  };
}

test('worker exposes only the four deterministic allowlisted task types', () => {
  assert.deepEqual(ALLOWED_JOB_TYPES, [
    'sha256',
    'geo.distance_km',
    'numeric.sort',
    'matrix.multiply',
  ]);
  assert.equal(PROTOCOL_VERSION, 'foresight-local-worker-v1');
});

test('manifest validation checks exact input digest, deadline, and bounded runtime', () => {
  assert.equal(validateJobManifest(manifest('sha256', { value: 'hello Pi' }), now).jobId, 'job-test-001');
  assert.throws(() => validateJobManifest(manifest('sha256', { value: 'hello Pi' }, {
    inputSha256: '0'.repeat(64),
  }), now), /JOB_INPUT_DIGEST_MISMATCH/);
  assert.throws(() => validateJobManifest(manifest('sha256', { value: 'hello Pi' }, {
    deadlineAtUtc: new Date(now + 900_000).toISOString(),
  }), now), /JOB_DEADLINE_INVALID/);
  assert.throws(() => validateJobManifest(manifest('sha256', { value: 'hello Pi' }, {
    maxRuntimeMs: LIMITS.maxRuntimeMs + 1,
  }), now), /JOB_RUNTIME_LIMIT_INVALID/);
  assert.throws(() => validateJobManifest(manifest('shell.exec', { command: 'id' }), now), /JOB_TYPE_NOT_ALLOWED/);
});

test('SHA-256 workload returns a deterministic digest without executing supplied text', () => {
  const result = executeJob('sha256', { value: 'hello Pi' });
  assert.equal(result.digest, '714edcb8fc5cc3a55f9a304a5f0feb87406c82e541c63db3fc36f48f9bf88bba');
  assert.throws(() => executeJob('sha256', { value: 'x'.repeat(5000) }), /SHA256_INPUT_INVALID/);
  assert.throws(() => executeJob('sha256', { value: 'ok', path: '/etc/passwd' }), /SHA256_INPUT_INVALID/);
});

test('geospatial workload validates coordinates and returns bounded Haversine distance', () => {
  const result = executeJob('geo.distance_km', {
    origin: { lat: 0, lng: 0 },
    destination: { lat: 0, lng: 1 },
  });
  assert.equal(result.distanceKm, 111.195);
  assert.throws(() => executeJob('geo.distance_km', {
    origin: { lat: 91, lng: 0 },
    destination: { lat: 0, lng: 1 },
  }), /COORDINATE_INVALID/);
});

test('numeric sorting is bounded and rejects non-numeric values', () => {
  assert.deepEqual(executeJob('numeric.sort', { values: [3, -1, 2] }), { values: [-1, 2, 3] });
  assert.throws(() => executeJob('numeric.sort', { values: ['3', 2] }), /SORT_INPUT_INVALID/);
  assert.throws(() => executeJob('numeric.sort', { values: [] }), /SORT_INPUT_INVALID/);
});

test('matrix multiplication is dimension-checked and deterministic', () => {
  assert.deepEqual(executeJob('matrix.multiply', {
    left: [[1, 2], [3, 4]],
    right: [[5, 6], [7, 8]],
  }), { values: [[19, 22], [43, 50]] });
  assert.throws(() => executeJob('matrix.multiply', {
    left: [[1, 2]],
    right: [[1, 2]],
  }), /MATRIX_SHAPE_INVALID/);
  assert.throws(() => executeJob('matrix.multiply', {
    left: Array.from({ length: 13 }, () => Array(13).fill(1)),
    right: Array.from({ length: 13 }, () => Array(13).fill(1)),
  }), /MATRIX_DIMENSION_INVALID/);
  assert.throws(() => executeJob('matrix.multiply', {
    left: [[1]],
    right: [Array(13).fill(1)],
  }), /MATRIX_DIMENSION_INVALID/);
});

test('signed receipt verifies with the worker public key and detects tampering', () => {
  const pair = generateKeyPairSync('ed25519');
  const publicKeySpkiBase64 = pair.publicKey.export({ type: 'spki', format: 'der' }).toString('base64');
  const material = {
    privateKey: pair.privateKey,
    publicKeySpkiBase64,
    workerId: 'test-worker',
  };
  const job = validateJobManifest(manifest('sha256', { value: 'receipt' }), now);
  const result = executeJob(job.jobType, job.input);
  const signed = createSignedReceipt(job, result, material, {
    startedAtUtc: new Date(now).toISOString(),
    finishedAtUtc: new Date(now + 5).toISOString(),
    elapsedMs: 5,
  });
  assert.equal(verifySignedReceipt(signed.receipt, signed.signature, publicKeySpkiBase64), true);
  assert.equal(verifySignedReceipt({ ...signed.receipt, elapsedMs: 999 }, signed.signature, publicKeySpkiBase64), false);
});

test('SoloHost package is loopback-only, resource-limited, isolated, and embeds the tested worker', async () => {
  const root = new URL('../solohost/foresight-compute-worker/', import.meta.url);
  const compose = await readFile(new URL('docker-compose.yml', root), 'utf8');
  const options = await readFile(new URL('config_options.yml', root), 'utf8');
  const worker = await readFile(new URL('worker.mjs', root), 'utf8');
  assert.match(compose, /127\.0\.0\.1:19219:9219/);
  assert.match(compose, /user:\s*node/);
  assert.match(compose, /read_only:\s*true/);
  assert.match(compose, /cap_drop:\s*\n\s*-\s*ALL/);
  assert.match(compose, /foresight_worker_state:\/home\/node/);
  assert.match(compose, /FORESIGHT_WORKER_STATE_DIR=\/home\/node\/\.local\/state\/foresight-worker/);
  assert.doesNotMatch(compose, /security_opt:/);
  assert.match(compose, /memory:\s*256M/);
  assert.doesNotMatch(compose, /docker\.sock/);
  assert.doesNotMatch(compose, /network_mode:\s*host/);
  assert.match(options, /FORESIGHT_WORKER_TOKEN/);
  assert.match(options, /at least 32 characters/);
  const start = compose.indexOf("cat > /tmp/worker.mjs <<'FORESIGHT_WORKER_EOF'\n");
  const end = compose.indexOf('\n        FORESIGHT_WORKER_EOF', start);
  assert.ok(start >= 0 && end > start);
  const embedded = compose.slice(start + "cat > /tmp/worker.mjs <<'FORESIGHT_WORKER_EOF'\n".length, end)
    .split('\n')
    .map((line) => line.replace(/^        /, ''))
    .join('\n') + '\n';
  assert.equal(embedded, worker);
});
