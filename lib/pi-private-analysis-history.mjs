import { createHash } from 'node:crypto';
import {
  getSupabaseServerHeaders,
  getSupabaseServerKey,
  getSupabaseServerKeyKind,
  getSupabaseServerUrl,
} from './supabase-server-headers.mjs';

function asObject(value) {
  return value && typeof value === 'object' && !Array.isArray(value) ? value : {};
}

function boundedText(value, maxLength, fallback = '') {
  if (typeof value !== 'string') return fallback;
  const text = value
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  return text ? redactSensitiveText(text).slice(0, maxLength) : fallback;
}

function redactSensitiveText(value) {
  return value
    .replace(/\b(?:sk-[A-Za-z0-9_-]{16,}|AIza[A-Za-z0-9_-]{20,}|0x[a-fA-F0-9]{64,})\b/g, '[credential redacted]')
    .replace(/\b(?:api[_ -]?key|access[_ -]?token|private[_ -]?key|secret|seed phrase)\s*[:=]\s*[^\s,;]+/gi, '[credential redacted]')
    .replace(/\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/gi, '[email redacted]')
    .replace(/\b(?:lat(?:itude)?)\s*[:=]\s*-?\d+(?:\.\d+)?/gi, '[latitude redacted]')
    .replace(/\b(?:lon(?:gitude)?|lng)\s*[:=]\s*-?\d+(?:\.\d+)?/gi, '[longitude redacted]')
    .replace(/-?\d{1,2}\.\d{4,}\s*[,; ]+\s*-?\d{1,3}\.\d{4,}/g, '[coordinates redacted]');
}

function finiteNumber(value, min = -1_000_000_000, max = 1_000_000_000) {
  return typeof value === 'number' && Number.isFinite(value) && value >= min && value <= max
    ? value
    : null;
}

function boundedStringList(value, limit = 20, maxLength = 400) {
  if (!Array.isArray(value)) return [];
  return value.slice(0, limit)
    .map((item) => boundedText(item, maxLength))
    .filter(Boolean);
}

function normalizeAchEvidence(value) {
  const source = asObject(value);
  const keys = ['human_error', 'infra_failure', 'cyber_attack', 'disinfo_cascade'];
  return Object.fromEntries(keys.map((key) => {
    const item = asObject(source[key]);
    return [key, {
      polarity: boundedText(item.polarity, 24, 'unknown'),
      weight: finiteNumber(item.weight, -100, 100),
      note: boundedText(item.note, 700),
    }];
  }));
}

/**
 * Keep only the structured, bounded analysis fields needed for a private
 * 30-day history view. Never store raw prompts, input events, access tokens,
 * wallet material, or user-supplied coordinates.
 */
export function buildPiAnalysisHistoryPayload(value) {
  const analysis = asObject(value);
  const coordinates = asObject(analysis.coordinates);
  const delta = asObject(analysis.scenarioDelta);
  const evidence = asObject(analysis.evidenceAssessment);

  return {
    title: boundedText(analysis.title, 240, 'Untitled Pro analysis'),
    summary: boundedText(analysis.summary, 4000),
    technicalDetails: boundedText(analysis.technicalDetails, 6000),
    sector: boundedText(analysis.sector, 48),
    track: boundedText(analysis.track, 48),
    threatMechanism: boundedText(analysis.threatMechanism, 64),
    platformLayer: boundedText(analysis.platformLayer, 64),
    coordinates: {
      city: boundedText(coordinates.city, 100),
      regionCode: boundedText(coordinates.regionCode, 32),
      asnOrHub: boundedText(coordinates.asnOrHub, 120),
    },
    sourceName: boundedText(analysis.sourceName, 160),
    reliabilityGrade: boundedText(analysis.reliabilityGrade, 16),
    spofNode: boundedText(analysis.spofNode, 700),
    latencySpikeMs: finiteNumber(analysis.latencySpikeMs, 0, 10_000_000),
    marketImpactBps: finiteNumber(analysis.marketImpactBps, -1_000_000, 1_000_000),
    disinfoVelocity: finiteNumber(analysis.disinfoVelocity, 0, 10_000_000),
    scenarioDelta: {
      adaptation: finiteNumber(delta.adaptation, -1_000_000, 1_000_000),
      fragmentation: finiteNumber(delta.fragmentation, -1_000_000, 1_000_000),
      fragility: finiteNumber(delta.fragility, -1_000_000, 1_000_000),
    },
    achEvidence: normalizeAchEvidence(analysis.achEvidence),
    evidenceAssessment: {
      confidenceLevel: boundedText(evidence.confidenceLevel, 16, 'unknown'),
      confidenceRationale: boundedText(evidence.confidenceRationale, 1500),
      inferences: boundedStringList(evidence.inferences),
      uncertainties: boundedStringList(evidence.uncertainties),
    },
    redTeamCounter: boundedText(analysis.redTeamCounter, 2500),
  };
}

function getHistoryConfig() {
  const base = getSupabaseServerUrl();
  const key = getSupabaseServerKey();
  const keyKind = getSupabaseServerKeyKind(key);
  if (!base || !key || (keyKind !== 'secret_key' && keyKind !== 'legacy_service_role_jwt')) return null;
  if (!/^https:\/\/[a-z0-9-]+\.supabase\.co$/i.test(base)) return null;
  return { base: base.replace(/\/$/, ''), key };
}

function parseRpcRecord(value) {
  if (Array.isArray(value)) return value[0] ?? null;
  return value && typeof value === 'object' ? value : null;
}

export async function persistPiAnalysisHistory({
  uid,
  mode,
  model,
  rawBody,
  analysis,
  fetchImpl = fetch,
  timeoutMs = 2500,
}) {
  if (typeof uid !== 'string' || uid.trim().length < 1 || uid.length > 160) return { saved: false };
  if (mode !== 'analyze' && mode !== 'simulate_next') return { saved: false };
  if (typeof model !== 'string' || !model.trim() || model.length > 120) return { saved: false };
  if (typeof rawBody !== 'string' || rawBody.length > 32 * 1024) return { saved: false };

  const config = getHistoryConfig();
  if (!config) return { saved: false };

  const payload = buildPiAnalysisHistoryPayload(analysis);
  if (!payload.title || !payload.summary) return { saved: false };

  try {
    const response = await fetchImpl(config.base + '/rest/v1/rpc/record_pi_user_analysis_history', {
      method: 'POST',
      headers: {
        ...getSupabaseServerHeaders(config.key),
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
      body: JSON.stringify({
        p_owner_pi_uid: uid,
        p_analysis_mode: mode === 'simulate_next' ? 'scenario' : 'risk',
        p_model_name: model.trim(),
        p_input_sha256: createHash('sha256').update(rawBody).digest('hex'),
        p_payload: payload,
      }),
      cache: 'no-store',
      signal: AbortSignal.timeout(timeoutMs),
    });
    if (!response.ok) return { saved: false };
    const record = parseRpcRecord(await response.json().catch(() => null));
    if (!record || record.ok !== true || typeof record.id !== 'string') return { saved: false };
    return {
      saved: true,
      id: record.id,
      generatedAt: typeof record.generated_at === 'string' ? record.generated_at : null,
      expiresAt: typeof record.expires_at === 'string' ? record.expires_at : null,
    };
  } catch {
    return { saved: false };
  }
}

export async function listPiAnalysisHistory({
  uid,
  limit = 20,
  fetchImpl = fetch,
  timeoutMs = 4000,
}) {
  if (typeof uid !== 'string' || uid.trim().length < 1 || uid.length > 160) {
    return { ok: false, snapshots: [] };
  }
  if (!Number.isInteger(limit) || limit < 1 || limit > 50) {
    return { ok: false, snapshots: [] };
  }
  const config = getHistoryConfig();
  if (!config) return { ok: false, snapshots: [] };

  try {
    const response = await fetchImpl(config.base + '/rest/v1/rpc/list_pi_user_analysis_history', {
      method: 'POST',
      headers: {
        ...getSupabaseServerHeaders(config.key),
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
      body: JSON.stringify({ p_owner_pi_uid: uid, p_limit: limit }),
      cache: 'no-store',
      signal: AbortSignal.timeout(timeoutMs),
    });
    if (!response.ok) return { ok: false, snapshots: [] };
    const rows = await response.json().catch(() => null);
    if (!Array.isArray(rows)) return { ok: false, snapshots: [] };
    return {
      ok: true,
      snapshots: rows.slice(0, limit).filter((row) =>
        row && typeof row === 'object' &&
        typeof row.id === 'string' &&
        (row.analysis_mode === 'risk' || row.analysis_mode === 'scenario') &&
        typeof row.generated_at === 'string' &&
        row.payload && typeof row.payload === 'object' && !Array.isArray(row.payload)
      ),
    };
  } catch {
    return { ok: false, snapshots: [] };
  }
}
