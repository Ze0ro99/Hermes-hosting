const ALLOWED_HOSTS = new Set([
  'earthquake.usgs.gov',
  'eonet.gsfc.nasa.gov',
  'www.gdacs.org',
]);

const DEFAULT_TIMEOUT_MS = 2500;
const MAX_RESPONSE_BYTES = 1_000_000;

export async function fetchBoundedJson(
  input,
  {
    fetchImpl = fetch,
    timeoutMs = DEFAULT_TIMEOUT_MS,
    maxResponseBytes = MAX_RESPONSE_BYTES,
  } = {},
) {
  let url;
  try {
    url = new URL(input);
  } catch {
    return { ok: false, reason: 'invalid_url', data: null };
  }

  if (url.protocol !== 'https:' || !ALLOWED_HOSTS.has(url.hostname)) {
    return { ok: false, reason: 'host_not_allowed', data: null };
  }
  if (!Number.isInteger(timeoutMs) || timeoutMs < 250 || timeoutMs > 10000) {
    return { ok: false, reason: 'invalid_timeout', data: null };
  }
  if (!Number.isInteger(maxResponseBytes) || maxResponseBytes < 1024 || maxResponseBytes > 5_000_000) {
    return { ok: false, reason: 'invalid_size_limit', data: null };
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const response = await fetchImpl(url.toString(), {
      method: 'GET',
      headers: { Accept: 'application/geo+json, application/json' },
      cache: 'no-store',
      signal: controller.signal,
    });

    if (!response || typeof response.ok !== 'boolean') {
      return { ok: false, reason: 'invalid_response', data: null };
    }
    if (!response.ok) {
      return { ok: false, reason: 'http_' + response.status, data: null };
    }

    const declaredLength = Number(response.headers?.get?.('content-length') ?? 0);
    if (Number.isFinite(declaredLength) && declaredLength > maxResponseBytes) {
      controller.abort();
      return { ok: false, reason: 'response_too_large', data: null };
    }

    const body = await response.text();
    const actualBytes = new TextEncoder().encode(body).byteLength;
    if (actualBytes > maxResponseBytes) {
      return { ok: false, reason: 'response_too_large', data: null };
    }

    let data;
    try {
      data = JSON.parse(body);
    } catch {
      return { ok: false, reason: 'invalid_json', data: null };
    }

    return { ok: true, reason: 'ok', data };
  } catch {
    return {
      ok: false,
      reason: controller.signal.aborted ? 'timeout' : 'network_error',
      data: null,
    };
  } finally {
    clearTimeout(timeout);
  }
}
