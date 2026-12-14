export const NEURAL4D_DRAFT_STORAGE_KEY = 'foresight:neural4d:draft:v1';
export const NEURAL4D_DRAFT_TTL_MS = 24 * 60 * 60 * 1000;
const MAX_DRAFT_BYTES = 32 * 1024;

function isRecord(value) {
  return Boolean(value && typeof value === 'object' && !Array.isArray(value));
}
function safeText(value, max = 800) {
  return typeof value === 'string' && value.trim() ? value.trim().slice(0, max) : '';
}
function safeNumber(value, min, max) {
  return typeof value === 'number' && Number.isFinite(value) && value >= min && value <= max;
}

export function saveNeural4DDraft(storage, draft, now = Date.now()) {
  if (!storage || typeof storage.setItem !== 'function' || !isRecord(draft) || draft.status !== 'draft_only') return false;
  const envelope = { schema: 'foresight.neural4d.draft.v1', savedAtUtc: new Date(now).toISOString(), draft };
  const serialized = JSON.stringify(envelope);
  if (new TextEncoder().encode(serialized).byteLength > MAX_DRAFT_BYTES) return false;
  try { storage.setItem(NEURAL4D_DRAFT_STORAGE_KEY, serialized); return true; } catch { return false; }
}

export function readNeural4DDraft(storage, now = Date.now()) {
  if (!storage || typeof storage.getItem !== 'function') return null;
  let raw;
  try { raw = storage.getItem(NEURAL4D_DRAFT_STORAGE_KEY); } catch { return null; }
  if (typeof raw !== 'string' || !raw || new TextEncoder().encode(raw).byteLength > MAX_DRAFT_BYTES) return null;
  try {
    const envelope = JSON.parse(raw);
    const savedAt = Date.parse(envelope?.savedAtUtc);
    const draft = envelope?.draft;
    if (
      envelope?.schema !== 'foresight.neural4d.draft.v1' ||
      !Number.isFinite(savedAt) || savedAt > now + 60_000 || now - savedAt > NEURAL4D_DRAFT_TTL_MS ||
      !isRecord(draft) || draft.status !== 'draft_only' ||
      !safeText(draft.createdAt, 64) || !safeText(draft.recommendedAgent, 180) ||
      !safeText(draft.sorobanSpec, 500) || !safeNumber(draft.riskIndex, 0, 100) ||
      !safeNumber(draft.phiPi, 0, Math.PI) || typeof draft.hermesPaired !== 'boolean' ||
      !isRecord(draft.piMainnet)
    ) return null;
    return {
      createdAt: safeText(draft.createdAt, 64),
      sourceStatus: safeText(draft.sourceStatus, 80),
      sourceTimestamp: safeText(draft.sourceTimestamp, 64) || null,
      riskIndex: draft.riskIndex,
      phiPi: draft.phiPi,
      documented: Number.isSafeInteger(draft.documented) ? Math.max(0, draft.documented) : 0,
      disputed: Number.isSafeInteger(draft.disputed) ? Math.max(0, draft.disputed) : 0,
      symbolic: Number.isSafeInteger(draft.symbolic) ? Math.max(0, draft.symbolic) : 0,
      hermesPaired: draft.hermesPaired,
      hermesLastSeenAt: safeText(draft.hermesLastSeenAt, 64) || null,
      piMainnet: {
        status: safeText(draft.piMainnet.status, 32),
        ledgerSequence: Number.isSafeInteger(draft.piMainnet.ledgerSequence) ? draft.piMainnet.ledgerSequence : null,
        lastLedgerClosedAt: safeText(draft.piMainnet.lastLedgerClosedAt, 64) || null,
        indexerSyncedAt: safeText(draft.piMainnet.indexerSyncedAt, 64) || null,
        activityCount15m: Number.isSafeInteger(draft.piMainnet.activityCount15m) ? draft.piMainnet.activityCount15m : null,
        pulseMode: safeText(draft.piMainnet.pulseMode, 48),
        pulseHz: safeNumber(draft.piMainnet.pulseHz, 0, 2) ? draft.piMainnet.pulseHz : 0,
      },
      recommendedAgent: safeText(draft.recommendedAgent, 180),
      sorobanSpec: safeText(draft.sorobanSpec, 500),
      status: 'draft_only',
      caveat: safeText(draft.caveat, 500),
      savedAtUtc: envelope.savedAtUtc,
    };
  } catch { return null; }
}

export function clearNeural4DDraft(storage) {
  if (!storage || typeof storage.removeItem !== 'function') return false;
  try { storage.removeItem(NEURAL4D_DRAFT_STORAGE_KEY); return true; } catch { return false; }
}
