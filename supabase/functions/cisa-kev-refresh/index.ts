import { getSupabaseAdminCredential } from "./supabase-admin-key.mjs";
import { normalizeCisaKevCatalog } from "./cisa-kev.mjs";

const CISA_FEED_URL = "https://www.cisa.gov/sites/default/files/feeds/known_exploited_vulnerabilities.json";
const CISA_CATALOG_URL = "https://www.cisa.gov/known-exploited-vulnerabilities-catalog";
const SOURCE_KEY = "cisa-kev";
const REFRESH_INTERVAL_SECONDS = 900;
const MAX_RESPONSE_BYTES = 8 * 1024 * 1024;
const CACHE_LIMIT = 100;
const CORS_HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Allow-Headers": "apikey, content-type",
  "Content-Type": "application/json; charset=utf-8",
  "Cache-Control": "no-store",
};

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: CORS_HEADERS });
}

function publishableKeys() {
  const keys = new Set<string>();
  const raw = Deno.env.get("SUPABASE_PUBLISHABLE_KEYS");
  if (raw) {
    try {
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
        for (const value of Object.values(parsed)) {
          if (typeof value === "string" && value.length > 12) keys.add(value);
        }
      }
    } catch {
      // Ignore malformed optional key dictionaries.
    }
  }
  const legacy = Deno.env.get("SUPABASE_ANON_KEY");
  if (legacy) keys.add(legacy);
  return keys;
}

function adminCredential() {
  return getSupabaseAdminCredential(
    Deno.env.get("SUPABASE_SECRET_KEYS") ?? undefined,
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? undefined,
  );
}

function adminHeaders(credential: { key: string; legacy: boolean }, jsonBody = false) {
  const headers: Record<string, string> = {
    apikey: credential.key,
    Accept: "application/json",
  };
  if (credential.legacy) headers.Authorization = "Bearer " + credential.key;
  if (jsonBody) headers["Content-Type"] = "application/json";
  return headers;
}

function apiUrl(base: string, path: string) {
  return new URL(path, base.endsWith("/") ? base : base + "/");
}

async function adminRequest(
  base: string,
  credential: { key: string; legacy: boolean },
  path: string,
  init: RequestInit = {},
  timeoutMs = 8000,
) {
  return await fetch(apiUrl(base, path), {
    ...init,
    headers: {
      ...adminHeaders(credential, Boolean(init.body)),
      ...(init.headers || {}),
    },
    cache: "no-store",
    signal: AbortSignal.timeout(timeoutMs),
  });
}

async function markError(
  base: string,
  credential: { key: string; legacy: boolean },
  code: string,
) {
  try {
    await adminRequest(
      base,
      credential,
      "rest/v1/source_registry?source_key=eq." + encodeURIComponent(SOURCE_KEY),
      {
        method: "PATCH",
        headers: { Prefer: "return=minimal" },
        body: JSON.stringify({
          last_error_at: new Date().toISOString(),
          last_error_code: code.slice(0, 80),
          updated_at: new Date().toISOString(),
        }),
      },
      3000,
    );
  } catch {
    // Preserve the primary refresh error if diagnostics are unavailable.
  }
}

async function refreshCatalog(base: string, credential: { key: string; legacy: boolean }) {
  const claim = await adminRequest(
    base,
    credential,
    "rest/v1/rpc/claim_source_refresh",
    {
      method: "POST",
      body: JSON.stringify({
        p_source_key: SOURCE_KEY,
        p_min_interval_seconds: REFRESH_INTERVAL_SECONDS,
      }),
    },
    5000,
  );
  if (!claim.ok) throw new Error("CISA_REFRESH_GUARD_" + claim.status);
  if (await claim.json() !== true) {
    return { skipped: true, persistedCount: 0, reason: "refresh_interval_not_elapsed" };
  }

  const upstream = await fetch(CISA_FEED_URL, {
    headers: { Accept: "application/json" },
    cache: "no-store",
    signal: AbortSignal.timeout(12000),
  });
  if (!upstream.ok) throw new Error("CISA_UPSTREAM_HTTP_" + upstream.status);
  const raw = await upstream.text();
  if (new TextEncoder().encode(raw).byteLength > MAX_RESPONSE_BYTES) {
    throw new Error("CISA_RESPONSE_TOO_LARGE");
  }

  let payload: unknown;
  try {
    payload = JSON.parse(raw);
  } catch {
    throw new Error("CISA_INVALID_JSON");
  }
  const catalog = normalizeCisaKevCatalog(payload, CACHE_LIMIT);
  if (!catalog || catalog.validatedCount < 1 || catalog.vulnerabilities.length < 1) {
    throw new Error("CISA_INVALID_CATALOG");
  }

  const observedAt = new Date().toISOString();
  const rows = catalog.vulnerabilities.map((item: Record<string, unknown>) => ({
    cve_id: item.cveID,
    vendor_project: item.vendorProject,
    product: item.product,
    vulnerability_name: item.vulnerabilityName,
    date_added: item.dateAdded,
    short_description: item.shortDescription,
    required_action: item.requiredAction,
    due_date: item.dueDate,
    known_ransomware_campaign_use: item.knownRansomwareCampaignUse,
    forensic_triage: item.forensicTriage,
    cwes: item.cwes,
    catalog_version: catalog.catalogVersion,
    catalog_date_released: catalog.dateReleased,
    source_url: CISA_CATALOG_URL,
    observed_at: observedAt,
    updated_at: observedAt,
  }));

  const write = await adminRequest(
    base,
    credential,
    "rest/v1/cisa_kev_items?on_conflict=cve_id",
    {
      method: "POST",
      headers: { Prefer: "resolution=merge-duplicates,return=minimal" },
      body: JSON.stringify(rows),
    },
    10000,
  );
  if (!write.ok) throw new Error("CISA_CACHE_WRITE_" + write.status);

  const metadata = {
    refresh_interval_seconds: REFRESH_INTERVAL_SECONDS,
    cache_table: "cisa_kev_items",
    catalog_version: catalog.catalogVersion,
    catalog_date_released: catalog.dateReleased,
    catalog_count: catalog.count,
    validated_count: catalog.validatedCount,
    cached_records: rows.length,
  };
  const state = await adminRequest(
    base,
    credential,
    "rest/v1/source_registry?source_key=eq." + encodeURIComponent(SOURCE_KEY),
    {
      method: "PATCH",
      headers: { Prefer: "return=minimal" },
      body: JSON.stringify({
        last_success_at: observedAt,
        last_error_at: null,
        last_error_code: null,
        metadata,
        updated_at: observedAt,
      }),
    },
    5000,
  );
  if (!state.ok) throw new Error("CISA_SOURCE_STATE_" + state.status);

  return {
    skipped: false,
    persistedCount: rows.length,
    catalogCount: catalog.count,
    validatedCount: catalog.validatedCount,
    catalogVersion: catalog.catalogVersion,
    catalogDateReleased: catalog.dateReleased,
    observedAt,
  };
}

Deno.serve(async (request: Request) => {
  if (request.method === "OPTIONS") return new Response(null, { status: 204, headers: CORS_HEADERS });
  if (request.method !== "POST") return json({ ok: false, error: "Method not allowed." }, 405);

  const providedKey = request.headers.get("apikey") || "";
  if (!providedKey || !publishableKeys().has(providedKey)) {
    return json({ ok: false, error: "A valid project publishable API key is required." }, 401);
  }

  const base = Deno.env.get("SUPABASE_URL")?.trim() || "";
  if (!/^https:\/\/[a-z0-9-]+\.supabase\.co$/i.test(base)) {
    return json({ ok: false, error: "Supabase project URL is unavailable." }, 503);
  }
  const credential = adminCredential();
  if (!credential) return json({ ok: false, error: "Admin persistence is unavailable." }, 503);

  try {
    const result = await refreshCatalog(base, credential);
    return json({
      status: result.skipped ? "skipped" : "ok",
      source: "CISA Known Exploited Vulnerabilities",
      sourceUrl: CISA_CATALOG_URL,
      fetchedAtUtc: new Date().toISOString(),
      ...result,
    });
  } catch (error) {
    const code = error instanceof Error ? error.message.slice(0, 80) : "CISA_REFRESH_FAILED";
    console.warn("CISA KEV scheduled refresh failed", { code });
    await markError(base, credential, code);
    return json({
      status: "unavailable",
      source: "CISA Known Exploited Vulnerabilities",
      sourceUrl: CISA_CATALOG_URL,
      error: code,
      note: "No synthetic vulnerability records are written when the upstream catalog cannot be validated.",
    }, 503);
  }
});
