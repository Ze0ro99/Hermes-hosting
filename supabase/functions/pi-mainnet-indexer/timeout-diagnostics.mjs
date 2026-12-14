const ALLOWED_SOURCES = new Set(["SUPABASE", "HORIZON"]);
const SAFE_IDENTIFIER = /^[A-Z0-9_]+$/;

function isAbortTimeout(error) {
  if (typeof error !== "object" || error === null) return false;

  const name = "name" in error && typeof error.name === "string" ? error.name : "";
  const message = "message" in error && typeof error.message === "string" ? error.message : "";

  return name === "TimeoutError" ||
    name === "AbortError" ||
    /signal timed out/i.test(message);
}

/**
 * Convert an abort/timeout error into a safe, non-sensitive stage identifier.
 * Returns null for non-timeouts or untrusted identifiers.
 */
export function classifyRequestTimeout(error, source, operation) {
  if (!isAbortTimeout(error)) return null;

  const normalizedSource = typeof source === "string" ? source.toUpperCase() : "";
  const normalizedOperation = typeof operation === "string" ? operation.toUpperCase() : "";

  if (!ALLOWED_SOURCES.has(normalizedSource) || !SAFE_IDENTIFIER.test(normalizedOperation)) {
    return null;
  }

  return normalizedSource + "_REQUEST_TIMEOUT:" + normalizedOperation;
}
