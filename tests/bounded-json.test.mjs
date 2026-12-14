import test from 'node:test';
import assert from 'node:assert/strict';
import { readBoundedJsonObject } from '../lib/bounded-json.mjs';

function makeRequest(body, headers = {}) {
  return new Request('https://example.test/api', {
    method: 'POST',
    headers: { 'content-type': 'application/json', ...headers },
    body,
  });
}

test('accepts a valid JSON object within the configured byte limit', async () => {
  const result = await readBoundedJsonObject(makeRequest('{"method":"tools/list"}'), 128);
  assert.equal(result.ok, true);
  assert.deepEqual(result.value, { method: 'tools/list' });
});

test('rejects declared oversized bodies before consuming the stream', async () => {
  let consumed = false;
  const request = {
    headers: { get: (name) => name === 'content-length' ? '4097' : null },
    body: new ReadableStream({
      pull() { consumed = true; },
    }, { highWaterMark: 0 }),
  };
  const result = await readBoundedJsonObject(request, 4096);
  assert.deepEqual(result, { ok: false, status: 413, error: 'Request body is too large.' });
  assert.equal(consumed, false);
});

test('enforces the byte limit while streaming when Content-Length is absent', async () => {
  const stream = new ReadableStream({
    start(controller) {
      controller.enqueue(new TextEncoder().encode('{"value":"'));
      controller.enqueue(new Uint8Array(128).fill(0x61));
      controller.enqueue(new TextEncoder().encode('"}'));
      controller.close();
    },
  });
  const request = { headers: { get: () => null }, body: stream };
  const result = await readBoundedJsonObject(request, 32);
  assert.deepEqual(result, { ok: false, status: 413, error: 'Request body is too large.' });
});

test('measures UTF-8 bytes rather than JavaScript character count', async () => {
  const result = await readBoundedJsonObject(makeRequest('{"value":"😀"}'), 12);
  assert.equal(result.ok, false);
  assert.equal(result.status, 413);
});

test('rejects malformed JSON and non-object JSON values', async () => {
  for (const body of ['{', 'null', '[]', '"text"', '42', 'true']) {
    const result = await readBoundedJsonObject(makeRequest(body), 128);
    assert.equal(result.ok, false, body);
    assert.equal(result.status, 400, body);
  }
});

test('rejects malformed Content-Length values', async () => {
  const result = await readBoundedJsonObject(makeRequest('{}', { 'content-length': 'not-a-number' }), 128);
  assert.deepEqual(result, { ok: false, status: 400, error: 'Invalid Content-Length header.' });
});

test('rejects invalid UTF-8 byte streams', async () => {
  const request = {
    headers: { get: () => null },
    body: new ReadableStream({
      start(controller) {
        controller.enqueue(new Uint8Array([0xc3, 0x28]));
        controller.close();
      },
    }),
  };
  const result = await readBoundedJsonObject(request, 16);
  assert.equal(result.ok, false);
  assert.equal(result.status, 400);
  assert.match(result.error, /UTF-8/);
});

test('requires a positive safe byte limit', async () => {
  await assert.rejects(readBoundedJsonObject(makeRequest('{}'), 0), RangeError);
  await assert.rejects(readBoundedJsonObject(makeRequest('{}'), 1.5), RangeError);
});
