import { NextResponse } from 'next/server';
import { getSupabaseServerKeyKind } from '@/lib/supabase-server-headers.mjs';
import {
  createUnavailableNewsPayload,
  normalizeNewsRefreshPayload,
} from '@/lib/news-refresh-response.mjs';

export const dynamic = 'force-dynamic';
export const maxDuration = 20;

const SUPABASE_URL_PATTERN = /^https:\/\/[a-z0-9-]+\.supabase\.co$/i;
const EDGE_TIMEOUT_MS = 16000;
const MAX_EDGE_RESPONSE_BYTES = 256 * 1024;

function jsonResponse(payload: unknown, status = 200) {
  const cacheable = status === 200 &&
    typeof payload === 'object' && payload !== null &&
    (payload as { status?: unknown }).status !== 'unavailable';
  const headers: Record<string, string> = cacheable
    ? {
        'Cache-Control': 'public, max-age=0, s-maxage=60, stale-while-revalidate=300',
        'Vercel-CDN-Cache-Control': 'public, s-maxage=60, stale-while-revalidate=300',
      }
    : { 'Cache-Control': 'no-store' };
  return NextResponse.json(payload, { status, headers });
}

function getPublicSupabaseConfig() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim() ?? '';
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY?.trim() ?? '';
  if (!SUPABASE_URL_PATTERN.test(url) || !key) return null;

  const keyKind = getSupabaseServerKeyKind(key);
  if (keyKind !== 'publishable_key' && keyKind !== 'legacy_anon_jwt') return null;
  return { url, key };
}

export async function GET() {
  const config = getPublicSupabaseConfig();
  if (!config) {
    return jsonResponse(createUnavailableNewsPayload('SUPABASE_PUBLIC_CONFIG_MISSING'), 503);
  }

  try {
    const response = await fetch(`${config.url}/functions/v1/news-refresh`, {
      method: 'POST',
      headers: {
        apikey: config.key,
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
      body: '{}',
      cache: 'no-store',
      signal: AbortSignal.timeout(EDGE_TIMEOUT_MS),
    });

    const declaredLength = Number(response.headers.get('content-length') ?? '0');
    if (declaredLength > MAX_EDGE_RESPONSE_BYTES) {
      return jsonResponse(createUnavailableNewsPayload('NEWS_REFRESH_RESPONSE_TOO_LARGE'), 503);
    }

    const raw = await response.text();
    if (new TextEncoder().encode(raw).byteLength > MAX_EDGE_RESPONSE_BYTES) {
      return jsonResponse(createUnavailableNewsPayload('NEWS_REFRESH_RESPONSE_TOO_LARGE'), 503);
    }

    let edgePayload: unknown;
    try {
      edgePayload = JSON.parse(raw);
    } catch {
      return jsonResponse(createUnavailableNewsPayload('NEWS_REFRESH_INVALID_RESPONSE'), 503);
    }

    const normalized = normalizeNewsRefreshPayload(edgePayload);
    if (!normalized) {
      return jsonResponse(createUnavailableNewsPayload('NEWS_REFRESH_INVALID_RESPONSE'), 503);
    }

    // The Edge Function intentionally returns 503 when no fresh or cached
    // articles exist. Preserve its explicit source status in the payload so
    // the existing UI can render the unavailable state without a false error.
    return jsonResponse(normalized, 200);
  } catch (error) {
    const name = error instanceof Error ? error.name : '';
    const code = name === 'TimeoutError' || name === 'AbortError'
      ? 'NEWS_REFRESH_TIMEOUT'
      : 'NEWS_REFRESH_UNAVAILABLE';
    console.warn('Supabase news-refresh Edge Function request failed', { code });
    return jsonResponse(createUnavailableNewsPayload(code), 503);
  }
}
