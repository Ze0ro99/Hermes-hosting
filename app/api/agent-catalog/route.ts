import { buildLocalSeedPreview } from '@/lib/agent-catalog-fallback.mjs';
import { NextRequest, NextResponse } from 'next/server';

const KINDS = new Set(['smart_contract_agent', 'smart_contract', 'ai_agent']);
const SELECT = 'id,catalog_key,catalog_kind,ordinal,category,title,description,use_cases,estimated_compute_units,compute_tier,pricing_status,price_pfos,testnet_enabled,mainnet_enabled';
// The seeded public catalogue is immutable draft content. Longer shared-cache
// windows reduce Supabase load during incidents while keeping the UI responsive.
const CATALOG_CACHE_SECONDS = 600;
const CATALOG_STALE_SECONDS = 3600;
const CATALOG_KIND_CAPACITY = 10_000;
const CATALOG_TOTAL_CAPACITY = 30_000;
const UPSTREAM_TIMEOUT_MS = 3500;

function localSeedPreviewResponse(kind: string, query: string, limit: number, offset: number) {
  const fallback = buildLocalSeedPreview({ kind, query, limit, offset });
  return NextResponse.json(fallback, { headers: {
    'Cache-Control': 'public, max-age=0, s-maxage=60, stale-while-revalidate=600',
    'Vercel-CDN-Cache-Control': 'public, s-maxage=60, stale-while-revalidate=600',
  } });
}

export async function GET(request: NextRequest) {
  const base = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim() || '';
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY?.trim() || '';
  if (!/^https:\/\/[a-z0-9-]+\.supabase\.co$/i.test(base) || key.length < 20) {
    return NextResponse.json({ ok: false, error: 'The catalogue data service is not configured.' }, { status: 503 });
  }

  const params = request.nextUrl.searchParams;
  const kind = params.get('kind') || '';
  const query = (params.get('q') || '').replace(/[\u0000-\u001f]/g, '').trim().slice(0, 60);
  const limit = Math.min(50, Math.max(1, Number.parseInt(params.get('limit') || '20', 10) || 20));
  const offset = Math.min(30000, Math.max(0, Number.parseInt(params.get('offset') || '0', 10) || 0));
  if (kind && !KINDS.has(kind)) return NextResponse.json({ ok: false, error: 'Invalid catalogue kind.' }, { status: 400 });

  const url = new URL('/rest/v1/agent_catalog_templates', base);
  url.searchParams.set('select', SELECT);
  url.searchParams.set('catalog_status', 'eq.available_draft');
  url.searchParams.set('order', 'catalog_kind.asc,category.asc,ordinal.asc');
  url.searchParams.set('limit', String(limit));
  url.searchParams.set('offset', String(offset));
  if (kind) url.searchParams.set('catalog_kind', 'eq.' + kind);
  if (query) url.searchParams.set('title', 'ilike.*' + query.replace(/[,*()]/g, ' ') + '*');

  try {
    const response = await fetch(url, {
      headers: { apikey: key, Accept: 'application/json' },
      // Avoid Prefer: count=exact; it forces a full matching-row count on
      // each cache miss. Extended cache windows reduce load during DB pressure.
      next: { revalidate: CATALOG_CACHE_SECONDS, tags: ['agent-catalog'] },
      signal: AbortSignal.timeout(UPSTREAM_TIMEOUT_MS),
    });
    if (!response.ok) {
      if (response.status === 429 || response.status >= 500) {
        return localSeedPreviewResponse(kind, query, limit, offset);
      }
      return NextResponse.json({ ok: false, error: 'The catalogue could not be loaded.' }, { status: 503 });
    }

    const rows = await response.json();
    if (!Array.isArray(rows)) return NextResponse.json({ ok: false, error: 'The catalogue returned an invalid response.' }, { status: 502 });

    const total = query ? null : kind ? CATALOG_KIND_CAPACITY : CATALOG_TOTAL_CAPACITY;
    const hasMore = rows.length === limit && (total === null || offset + rows.length < total);
    const cacheControl = `public, max-age=0, s-maxage=${CATALOG_CACHE_SECONDS}, stale-while-revalidate=${CATALOG_STALE_SECONDS}`;
    return NextResponse.json({
      ok: true,
      items: rows,
      total,
      totalKind: total === null ? 'unknown_for_search' : 'seed_capacity',
      hasMore,
      limit,
      offset,
      nextOffset: hasMore ? offset + rows.length : null,
      source: 'supabase',
      writeAvailable: true,
      execution: { testnet: false, mainnet: false, mode: 'draft_only' },
    }, { headers: {
      'Cache-Control': cacheControl,
      'Vercel-CDN-Cache-Control': `public, s-maxage=${CATALOG_CACHE_SECONDS}, stale-while-revalidate=${CATALOG_STALE_SECONDS}`,
    } });
  } catch {
    // The generated seed metadata is deterministic and never includes an
    // invented database UUID. It keeps browsing available but all write paths
    // stay disabled until a live Supabase catalogue response is restored.
    return localSeedPreviewResponse(kind, query, limit, offset);
  }
}
