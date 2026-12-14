/**
 * Read a JSON object from a Request-like value without buffering an unbounded body.
 * The byte cap is enforced both against Content-Length and while consuming the stream.
 */
export async function readBoundedJsonObject(request, maxBytes = 4096) {
  if (!Number.isSafeInteger(maxBytes) || maxBytes < 1) {
    throw new RangeError('maxBytes must be a positive safe integer');
  }

  const contentLength = request?.headers?.get?.('content-length');
  if (contentLength !== null && contentLength !== undefined) {
    const normalized = String(contentLength).trim();
    if (!/^\d+$/.test(normalized)) {
      return { ok: false, status: 400, error: 'Invalid Content-Length header.' };
    }
    if (Number(normalized) > maxBytes) {
      return { ok: false, status: 413, error: 'Request body is too large.' };
    }
  }

  let bytes;
  try {
    if (request?.body && typeof request.body.getReader === 'function') {
      const reader = request.body.getReader();
      const chunks = [];
      let total = 0;
      try {
        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          if (!(value instanceof Uint8Array)) {
            await reader.cancel().catch(() => undefined);
            return { ok: false, status: 400, error: 'Unable to read request body.' };
          }
          total += value.byteLength;
          if (total > maxBytes) {
            await reader.cancel().catch(() => undefined);
            return { ok: false, status: 413, error: 'Request body is too large.' };
          }
          chunks.push(value);
        }
      } finally {
        try { reader.releaseLock(); } catch { /* The stream may already be released. */ }
      }
      bytes = new Uint8Array(total);
      let offset = 0;
      for (const chunk of chunks) {
        bytes.set(chunk, offset);
        offset += chunk.byteLength;
      }
    } else if (typeof request?.text === 'function') {
      // Compatibility for Request-like adapters without a readable body stream.
      const raw = await request.text();
      bytes = new TextEncoder().encode(raw);
      if (bytes.byteLength > maxBytes) {
        return { ok: false, status: 413, error: 'Request body is too large.' };
      }
    } else {
      return { ok: false, status: 400, error: 'A JSON request body is required.' };
    }
  } catch {
    return { ok: false, status: 400, error: 'Unable to read request body.' };
  }

  let raw;
  try {
    raw = new TextDecoder('utf-8', { fatal: true }).decode(bytes);
  } catch {
    return { ok: false, status: 400, error: 'Request body must be valid UTF-8 JSON.' };
  }

  let value;
  try {
    value = JSON.parse(raw);
  } catch {
    return { ok: false, status: 400, error: 'A valid JSON object is required.' };
  }

  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    return { ok: false, status: 400, error: 'Request body must be a JSON object.' };
  }

  return { ok: true, value };
}
