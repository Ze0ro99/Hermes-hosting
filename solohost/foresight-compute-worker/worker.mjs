import {
  createHash,
  createPrivateKey,
  createPublicKey,
  generateKeyPairSync,
  sign,
  timingSafeEqual,
  verify,
} from 'node:crypto';
import { createServer } from 'node:http';
import {
  appendFile,
  chmod,
  mkdir,
  readFile,
  writeFile,
} from 'node:fs/promises';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

export const PROTOCOL_VERSION = 'foresight-local-worker-v1';
export const ALLOWED_JOB_TYPES = Object.freeze([
  'sha256',
  'geo.distance_km',
  'numeric.sort',
  'matrix.multiply',
]);
export const LIMITS = Object.freeze({
  bodyBytes: 16 * 1024,
  inputBytes: 12 * 1024,
  maxRuntimeMs: 2000,
  maxFutureDeadlineMs: 5 * 60 * 1000,
  maxIssuedAgeMs: 5 * 60 * 1000,
  maxMatrixDimension: 12,
  maxSortItems: 2048,
  maxReceiptRecords: 500,
});

function isRecord(value) {
  return Boolean(value && typeof value === 'object' && !Array.isArray(value));
}

function finiteNumber(value, min, max) {
  return typeof value === 'number' && Number.isFinite(value) && value >= min && value <= max;
}

function fail(code) {
  const error = new Error(code);
  error.code = code;
  throw error;
}

export function hashJson(value) {
  return createHash('sha256').update(JSON.stringify(value)).digest('hex');
}

export function validateJobManifest(manifest, now = Date.now()) {
  if (!isRecord(manifest)) fail('JOB_MANIFEST_MUST_BE_OBJECT');
  const allowedFields = new Set([
    'jobId',
    'jobType',
    'input',
    'inputSha256',
    'issuedAtUtc',
    'deadlineAtUtc',
    'maxRuntimeMs',
  ]);
  if (Object.keys(manifest).some((key) => !allowedFields.has(key))) {
    fail('JOB_MANIFEST_HAS_UNSUPPORTED_FIELDS');
  }
  if (typeof manifest.jobId !== 'string' ||
      !/^[A-Za-z0-9][A-Za-z0-9._:-]{0,79}$/.test(manifest.jobId)) {
    fail('JOB_ID_INVALID');
  }
  if (!ALLOWED_JOB_TYPES.includes(manifest.jobType)) fail('JOB_TYPE_NOT_ALLOWED');
  if (!isRecord(manifest.input)) fail('JOB_INPUT_MUST_BE_OBJECT');
  if (Buffer.byteLength(JSON.stringify(manifest.input), 'utf8') > LIMITS.inputBytes) {
    fail('JOB_INPUT_TOO_LARGE');
  }
  if (typeof manifest.inputSha256 !== 'string' ||
      !/^[a-f0-9]{64}$/.test(manifest.inputSha256) ||
      hashJson(manifest.input) !== manifest.inputSha256) {
    fail('JOB_INPUT_DIGEST_MISMATCH');
  }
  const issuedAt = Date.parse(manifest.issuedAtUtc);
  const deadlineAt = Date.parse(manifest.deadlineAtUtc);
  if (!Number.isFinite(issuedAt) || issuedAt > now + 60_000 ||
      now - issuedAt > LIMITS.maxIssuedAgeMs) {
    fail('JOB_ISSUED_AT_INVALID_OR_STALE');
  }
  if (!Number.isFinite(deadlineAt) || deadlineAt <= now ||
      deadlineAt > now + LIMITS.maxFutureDeadlineMs) {
    fail('JOB_DEADLINE_INVALID');
  }
  if (!Number.isSafeInteger(manifest.maxRuntimeMs) ||
      manifest.maxRuntimeMs < 1 ||
      manifest.maxRuntimeMs > LIMITS.maxRuntimeMs) {
    fail('JOB_RUNTIME_LIMIT_INVALID');
  }
  return {
    jobId: manifest.jobId,
    jobType: manifest.jobType,
    input: manifest.input,
    inputSha256: manifest.inputSha256,
    issuedAtUtc: new Date(issuedAt).toISOString(),
    deadlineAtUtc: new Date(deadlineAt).toISOString(),
    maxRuntimeMs: manifest.maxRuntimeMs,
  };
}

function validateCoordinate(value) {
  if (!isRecord(value) ||
      !finiteNumber(value.lat, -90, 90) ||
      !finiteNumber(value.lng, -180, 180)) {
    fail('COORDINATE_INVALID');
  }
  return { lat: value.lat, lng: value.lng };
}

function multiplyMatrices(left, right) {
  if (!Array.isArray(left) || !Array.isArray(right) ||
      left.length < 1 || right.length < 1 ||
      left.length > LIMITS.maxMatrixDimension ||
      right.length > LIMITS.maxMatrixDimension ||
      !left.every(Array.isArray) || !right.every(Array.isArray)) {
    fail('MATRIX_DIMENSION_INVALID');
  }
  const leftWidth = left[0].length;
  const rightWidth = right[0].length;
  if (!Number.isInteger(leftWidth) || leftWidth < 1 ||
      !Number.isInteger(rightWidth) || rightWidth < 1 ||
      leftWidth > LIMITS.maxMatrixDimension ||
      rightWidth > LIMITS.maxMatrixDimension) {
    fail('MATRIX_DIMENSION_INVALID');
  }
  if (leftWidth !== right.length ||
      left.some((row) => row.length !== leftWidth) ||
      right.some((row) => row.length !== rightWidth)) {
    fail('MATRIX_SHAPE_INVALID');
  }
  const cells = [...left.flat(), ...right.flat()];
  if (!cells.every((value) => finiteNumber(value, -10_000, 10_000))) {
    fail('MATRIX_VALUE_INVALID');
  }
  return left.map((row) => right[0].map((_, column) =>
    row.reduce((sum, value, index) => sum + value * right[index][column], 0)
  ));
}

export function executeJob(jobType, input) {
  if (!ALLOWED_JOB_TYPES.includes(jobType) || !isRecord(input)) {
    fail('JOB_TYPE_OR_INPUT_INVALID');
  }

  if (jobType === 'sha256') {
    if (typeof input.value !== 'string' ||
        Buffer.byteLength(input.value, 'utf8') > 4096 ||
        Object.keys(input).some((key) => key !== 'value')) {
      fail('SHA256_INPUT_INVALID');
    }
    return { digest: createHash('sha256').update(input.value).digest('hex') };
  }

  if (jobType === 'geo.distance_km') {
    if (Object.keys(input).some((key) => key !== 'origin' && key !== 'destination')) {
      fail('GEO_INPUT_INVALID');
    }
    const origin = validateCoordinate(input.origin);
    const destination = validateCoordinate(input.destination);
    const radians = (degrees) => degrees * Math.PI / 180;
    const latitudeDelta = radians(destination.lat - origin.lat);
    const longitudeDelta = radians(destination.lng - origin.lng);
    const a =
      Math.sin(latitudeDelta / 2) ** 2 +
      Math.cos(radians(origin.lat)) *
      Math.cos(radians(destination.lat)) *
      Math.sin(longitudeDelta / 2) ** 2;
    const distanceKm = 6371.0088 * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    return { distanceKm: Number(distanceKm.toFixed(3)) };
  }

  if (jobType === 'numeric.sort') {
    if (!Array.isArray(input.values) ||
        input.values.length < 1 ||
        input.values.length > LIMITS.maxSortItems ||
        Object.keys(input).some((key) => key !== 'values') ||
        !input.values.every((value) => finiteNumber(value, -1_000_000, 1_000_000))) {
      fail('SORT_INPUT_INVALID');
    }
    return { values: [...input.values].sort((a, b) => a - b) };
  }

  if (jobType === 'matrix.multiply') {
    if (Object.keys(input).some((key) => key !== 'left' && key !== 'right')) {
      fail('MATRIX_INPUT_INVALID');
    }
    return { values: multiplyMatrices(input.left, input.right) };
  }

  fail('JOB_TYPE_NOT_ALLOWED');
}

export function createSignedReceipt(manifest, result, keyMaterial, timing = {}) {
  const startedAtUtc = timing.startedAtUtc || new Date().toISOString();
  const finishedAtUtc = timing.finishedAtUtc || new Date().toISOString();
  const elapsedMs = Number.isFinite(timing.elapsedMs) ? Math.max(0, timing.elapsedMs) : 0;
  const receipt = {
    protocolVersion: PROTOCOL_VERSION,
    state: 'completed',
    jobId: manifest.jobId,
    jobType: manifest.jobType,
    inputSha256: manifest.inputSha256,
    outputSha256: hashJson(result),
    workerId: keyMaterial.workerId,
    runtime: 'node-' + process.versions.node,
    startedAtUtc,
    finishedAtUtc,
    elapsedMs,
    verificationBoundary: 'device_signed_receipt_not_independent_attestation',
  };
  const signature = sign(
    null,
    Buffer.from(JSON.stringify(receipt), 'utf8'),
    keyMaterial.privateKey,
  ).toString('base64');
  return { receipt, signature, publicKeySpkiBase64: keyMaterial.publicKeySpkiBase64 };
}

export function verifySignedReceipt(receipt, signature, publicKeySpkiBase64) {
  try {
    const publicKey = createPublicKey({
      key: Buffer.from(publicKeySpkiBase64, 'base64'),
      format: 'der',
      type: 'spki',
    });
    return verify(
      null,
      Buffer.from(JSON.stringify(receipt), 'utf8'),
      publicKey,
      Buffer.from(signature, 'base64'),
    );
  } catch {
    return false;
  }
}

function sendJson(response, statusCode, payload) {
  const body = JSON.stringify(payload);
  response.writeHead(statusCode, {
    'Content-Type': 'application/json; charset=utf-8',
    'Content-Length': Buffer.byteLength(body),
    'Cache-Control': 'no-store',
    'X-Content-Type-Options': 'nosniff',
  });
  response.end(body);
}

function authorized(request, token) {
  const header = request.headers.authorization || '';
  const match = /^Bearer (.+)$/.exec(header);
  if (!match) return false;
  const received = Buffer.from(match[1], 'utf8');
  const expected = Buffer.from(token, 'utf8');
  return received.length === expected.length && timingSafeEqual(received, expected);
}

async function readJsonBody(request) {
  const contentType = request.headers['content-type'] || '';
  if (!contentType.toLowerCase().includes('application/json')) fail('CONTENT_TYPE_MUST_BE_JSON');
  const chunks = [];
  let size = 0;
  for await (const chunk of request) {
    size += chunk.length;
    if (size > LIMITS.bodyBytes) fail('REQUEST_BODY_TOO_LARGE');
    chunks.push(chunk);
  }
  const raw = Buffer.concat(chunks).toString('utf8');
  let value;
  try {
    value = JSON.parse(raw);
  } catch {
    fail('REQUEST_JSON_INVALID');
  }
  if (!isRecord(value)) fail('REQUEST_BODY_MUST_BE_OBJECT');
  return value;
}

async function loadKeyMaterial(stateDir) {
  await mkdir(stateDir, { recursive: true, mode: 0o700 });
  await chmod(stateDir, 0o700);
  const privatePath = resolve(stateDir, 'worker-ed25519-private.pem');
  let privatePem;
  try {
    privatePem = await readFile(privatePath, 'utf8');
  } catch (error) {
    if (error?.code !== 'ENOENT') throw error;
    const generated = generateKeyPairSync('ed25519', {
      privateKeyEncoding: { type: 'pkcs8', format: 'pem' },
      publicKeyEncoding: { type: 'spki', format: 'pem' },
    });
    try {
      await writeFile(privatePath, generated.privateKey, { mode: 0o600, flag: 'wx' });
      privatePem = generated.privateKey;
    } catch (writeError) {
      if (writeError?.code !== 'EEXIST') throw writeError;
      privatePem = await readFile(privatePath, 'utf8');
    }
  }
  await chmod(privatePath, 0o600);
  const privateKey = createPrivateKey(privatePem);
  const publicKey = createPublicKey(privateKey);
  const publicDer = publicKey.export({ type: 'spki', format: 'der' });
  const publicKeySpkiBase64 = publicDer.toString('base64');
  const workerId = createHash('sha256').update(publicDer).digest('hex').slice(0, 24);
  return { privateKey, publicKeySpkiBase64, workerId };
}

async function loadReceiptIndex(filePath) {
  const index = new Map();
  let text;
  try {
    text = await readFile(filePath, 'utf8');
  } catch (error) {
    if (error?.code === 'ENOENT') return index;
    throw error;
  }
  for (const line of text.split('\n').filter(Boolean).slice(-LIMITS.maxReceiptRecords)) {
    try {
      const record = JSON.parse(line);
      if (typeof record?.manifestDigest === 'string' &&
          typeof record?.receipt?.jobId === 'string') {
        index.set(record.receipt.jobId, record);
      }
    } catch {
      // Ignore a truncated final record; never interpret it as a completed job.
    }
  }
  return index;
}

async function persistReceipt(filePath, index, record) {
  await appendFile(filePath, JSON.stringify(record) + '\n', { mode: 0o600 });
  index.set(record.receipt.jobId, record);
  if (index.size > LIMITS.maxReceiptRecords) {
    const recent = [...index.values()].slice(-LIMITS.maxReceiptRecords);
    await writeFile(
      filePath,
      recent.map((item) => JSON.stringify(item)).join('\n') + '\n',
      { mode: 0o600 },
    );
    index.clear();
    for (const item of recent) index.set(item.receipt.jobId, item);
  }
}

export async function startWorker() {
  const token = process.env.FORESIGHT_WORKER_TOKEN || '';
  if (token.length < 32) fail('FORESIGHT_WORKER_TOKEN_MUST_BE_AT_LEAST_32_CHARACTERS');
  const port = Number(process.env.PORT || 9219);
  if (!Number.isSafeInteger(port) || port < 1024 || port > 65535) fail('PORT_INVALID');

  const stateDir = process.env.FORESIGHT_WORKER_STATE_DIR || '/var/lib/foresight-worker';
  await mkdir(stateDir, { recursive: true, mode: 0o700 });
  const keyMaterial = await loadKeyMaterial(stateDir);
  const receiptsPath = resolve(stateDir, 'receipts.jsonl');
  const receipts = await loadReceiptIndex(receiptsPath);
  let jobActive = false;

  const server = createServer(async (request, response) => {
    const path = new URL(request.url || '/', 'http://localhost').pathname;
    if (request.method === 'GET' && path === '/health') {
      return sendJson(response, 200, {
        ok: true,
        mode: 'local_only',
        protocolVersion: PROTOCOL_VERSION,
        officialPiCoordinator: 'not_connected',
        rewards: 'disabled',
      });
    }

    if (!authorized(request, token)) {
      return sendJson(response, 401, { ok: false, error: 'UNAUTHORIZED' });
    }

    if (request.method === 'GET' && path === '/v1/capabilities') {
      return sendJson(response, 200, {
        ok: true,
        workerId: keyMaterial.workerId,
        protocolVersion: PROTOCOL_VERSION,
        jobTypes: ALLOWED_JOB_TYPES,
        maxRuntimeMs: LIMITS.maxRuntimeMs,
        maxBodyBytes: LIMITS.bodyBytes,
        concurrency: 1,
        execution: 'local_device_only',
        coordinator: 'not_configured',
      });
    }

    if (request.method !== 'POST' || path !== '/v1/jobs') {
      return sendJson(response, 404, { ok: false, error: 'NOT_FOUND' });
    }

    let manifest;
    try {
      manifest = validateJobManifest(await readJsonBody(request));
    } catch (error) {
      return sendJson(response, 400, {
        ok: false,
        error: typeof error?.code === 'string' ? error.code : 'JOB_INVALID',
      });
    }

    const manifestDigest = hashJson(manifest);
    const previous = receipts.get(manifest.jobId);
    if (previous) {
      if (previous.manifestDigest !== manifestDigest) {
        return sendJson(response, 409, { ok: false, error: 'JOB_ID_REUSED_WITH_DIFFERENT_INPUT' });
      }
      return sendJson(response, 200, {
        ok: true,
        duplicate: true,
        result: previous.result,
        receipt: previous.receipt,
        signature: previous.signature,
        publicKeySpkiBase64: keyMaterial.publicKeySpkiBase64,
      });
    }

    if (jobActive) return sendJson(response, 429, { ok: false, error: 'WORKER_BUSY' });
    jobActive = true;
    try {
      const start = Date.now();
      const result = executeJob(manifest.jobType, manifest.input);
      const elapsedMs = Date.now() - start;
      if (elapsedMs > manifest.maxRuntimeMs || Date.now() > Date.parse(manifest.deadlineAtUtc)) {
        return sendJson(response, 408, { ok: false, error: 'JOB_EXECUTION_BUDGET_EXCEEDED' });
      }
      const signed = createSignedReceipt(
        manifest,
        result,
        keyMaterial,
        {
          startedAtUtc: new Date(start).toISOString(),
          finishedAtUtc: new Date().toISOString(),
          elapsedMs,
        },
      );
      const record = {
        manifestDigest,
        result,
        receipt: signed.receipt,
        signature: signed.signature,
      };
      await persistReceipt(receiptsPath, receipts, record);
      return sendJson(response, 200, {
        ok: true,
        duplicate: false,
        result,
        receipt: signed.receipt,
        signature: signed.signature,
        publicKeySpkiBase64: keyMaterial.publicKeySpkiBase64,
      });
    } catch (error) {
      return sendJson(response, 400, {
        ok: false,
        error: typeof error?.code === 'string' ? error.code : 'JOB_EXECUTION_FAILED',
      });
    } finally {
      jobActive = false;
    }
  });

  server.requestTimeout = 10_000;
  server.headersTimeout = 5_000;
  server.listen(port, '0.0.0.0', () => {
    process.stdout.write('Foresight Local Compute Worker listening on port ' + port + '; mode=local_only; coordinator=not_connected; rewards=disabled\n');
  });
  return server;
}

const invokedPath = process.argv[1] ? resolve(process.argv[1]) : '';
if (invokedPath && fileURLToPath(import.meta.url) === invokedPath) {
  startWorker().catch((error) => {
    process.stderr.write('Foresight Local Compute Worker failed: ' +
      (typeof error?.code === 'string' ? error.code : 'STARTUP_FAILED') + '\n');
    process.exitCode = 1;
  });
}
