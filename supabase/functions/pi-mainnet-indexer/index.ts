import { getSupabaseAdminCredential } from "./supabase-admin-key.mjs";
import { classifyRequestTimeout } from "./timeout-diagnostics.mjs";
import {
  buildHorizonPageUrl,
  normalizeLedger,
  normalizeOperation,
  normalizeTransaction,
  parsePagingToken,
} from "./horizon.mjs";

const HORIZON_BASE = "https://api.mainnet.minepi.com";
const PAGE_LIMIT = 100;
const MAX_PAGES_PER_RESOURCE = 2;
const MAX_REQUEST_BODY_BYTES = 256;
const LEASE_SECONDS = 55;

type JsonRecord = Record<string, unknown>;
type SupabaseCredential = { key: string; legacy?: boolean };
type HorizonResource = "transactions" | "operations" | "ledgers";
type HorizonRecord = {
  paging_token?: unknown;
  id?: unknown;
  ledger_sequence?: unknown;
  ledger?: unknown;
  sequence?: unknown;
  [key: string]: unknown;
};
type HorizonPage = { _embedded: { records: HorizonRecord[] } };
type CursorState = { last_paging_token: string | null; initial_window_seeded: boolean };
type NormalizedRow = JsonRecord & { ledger_sequence?: number | null };
type NormalizedLedger = JsonRecord & { sequence: number };

function isPresent<T>(value: T | null): value is T {
  return value !== null;
}
function isJsonRecord(value: unknown): value is JsonRecord {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}
const buildPageUrl = buildHorizonPageUrl as unknown as (
  resource: HorizonResource,
  options: { cursor: string | null; order: "asc" | "desc"; limit: number },
) => string;

const CORS_HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Allow-Headers": "apikey, content-type, x-indexer-secret",
  "Content-Type": "application/json; charset=utf-8",
  "Cache-Control": "no-store",
};

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), { status, headers: CORS_HEADERS });
}

function namedKeys(raw: string | undefined): string[] {
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === "object" && !Array.isArray(parsed)
      ? Object.values(parsed).filter((value): value is string => typeof value === "string" && value.length > 12)
      : [];
  } catch {
    return [];
  }
}

function publishableKeys() {
  return new Set([
    ...namedKeys(Deno.env.get("SUPABASE_PUBLISHABLE_KEYS")),
    Deno.env.get("SUPABASE_ANON_KEY") || "",
  ].filter(Boolean));
}

function adminCredential() {
  return getSupabaseAdminCredential(
    Deno.env.get("SUPABASE_SECRET_KEYS") ?? undefined,
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? undefined,
  );
}

function adminHeaders(credential: SupabaseCredential, extra: HeadersInit = {}): Headers {
  const headers = new Headers(extra);
  headers.set("apikey", credential.key);
  headers.set("Accept", "application/json");
  if (credential.legacy) headers.set("Authorization", "Bearer " + credential.key);
  return headers;
}

function supabaseUrl(base: string, path: string): URL {
  return new URL(path, base.endsWith("/") ? base : base + "/");
}

async function adminRequest(base: string, credential: SupabaseCredential, path: string, init: RequestInit = {}): Promise<unknown> {
  const requestUrl = supabaseUrl(base, path);
  let response: Response;
  let raw = "";
  try {
    response = await fetch(requestUrl.toString(), {
      ...init,
      headers: adminHeaders(credential, init.headers || {}),
      cache: "no-store",
      signal: AbortSignal.timeout(8000),
    });
    if (!response.ok) throw new Error("SUPABASE_" + response.status);
    if (response.status !== 204) raw = await response.text();
  } catch (error) {
    // Log only the fixed REST resource/RPC name, never query values or credentials.
    const pathParts = requestUrl.pathname.split("/").filter(Boolean);
    const operation = pathParts[pathParts.length - 1] || "UNKNOWN";
    const timeoutCode = classifyRequestTimeout(error, "SUPABASE", operation);
    if (timeoutCode) throw new Error(timeoutCode);
    throw error;
  }
  if (response.status === 204 || !raw) return null;
  try {
    return JSON.parse(raw);
  } catch {
    throw new Error("SUPABASE_INVALID_JSON");
  }
}

async function adminRpc(base: string, credential: SupabaseCredential, name: string, body: unknown): Promise<unknown> {
  return await adminRequest(base, credential, "rest/v1/rpc/" + name, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
}

async function fetchHorizon(url: string): Promise<HorizonPage> {
  const parsed = new URL(url);
  if (parsed.origin !== HORIZON_BASE || !["/transactions", "/operations", "/ledgers"].includes(parsed.pathname)) {
    throw new Error("HORIZON_URL_REJECTED");
  }
  let payload: unknown;
  try {
    const response = await fetch(parsed.toString(), {
      headers: { Accept: "application/hal+json, application/json" },
      cache: "no-store",
      signal: AbortSignal.timeout(7000),
    });
    if (!response.ok) throw new Error("HORIZON_HTTP_" + response.status);
    payload = await response.json();
  } catch (error) {
    const timeoutCode = classifyRequestTimeout(error, "HORIZON", parsed.pathname.slice(1));
    if (timeoutCode) throw new Error(timeoutCode);
    throw error;
  }
  if (!isJsonRecord(payload) || !isJsonRecord(payload._embedded) || !Array.isArray(payload._embedded.records)) {
    throw new Error("HORIZON_INVALID_RESPONSE");
  }
  if (!payload._embedded.records.every(isJsonRecord)) throw new Error("HORIZON_INVALID_RECORD");
  return { _embedded: { records: payload._embedded.records as HorizonRecord[] } };
}

async function upsertRows(base: string, credential: SupabaseCredential, table: string, conflict: string, rows: JsonRecord[]): Promise<void> {
  if (!rows.length) return;
  await adminRequest(
    base,
    credential,
    "rest/v1/" + table + "?on_conflict=" + encodeURIComponent(conflict),
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Prefer: "resolution=merge-duplicates,return=minimal",
      },
      body: JSON.stringify(rows),
    },
  );
}

async function readCursor(base: string, credential: SupabaseCredential, resource: HorizonResource): Promise<CursorState | null> {
  const query = new URLSearchParams({
    select: "last_paging_token,initial_window_seeded",
    resource: "eq." + resource,
    limit: "1",
  });
  const rows = await adminRequest(base, credential, "rest/v1/pi_chain_sync_state?" + query.toString());
  if (!Array.isArray(rows) || rows.length === 0 || !isJsonRecord(rows[0])) return null;
  const row = rows[0];
  return {
    last_paging_token: typeof row.last_paging_token === "string" ? row.last_paging_token : null,
    initial_window_seeded: row.initial_window_seeded === true,
  };
}

async function updateSyncState(base: string, credential: SupabaseCredential, resource: string, patch: JsonRecord): Promise<void> {
  const query = new URLSearchParams({ resource: "eq." + resource });
  await adminRequest(base, credential, "rest/v1/pi_chain_sync_state?" + query.toString(), {
    method: "PATCH",
    headers: {
      "Content-Type": "application/json",
      Prefer: "return=minimal",
    },
    body: JSON.stringify({ ...patch, updated_at: new Date().toISOString() }),
  });
}

function maxToken(records: HorizonRecord[], field = "paging_token"): string | null {
  let highest = null;
  for (const record of records) {
    const token = parsePagingToken(record?.[field]);
    if (token !== null && (highest === null || BigInt(token) > BigInt(highest))) highest = token;
  }
  return highest;
}

async function syncResource(base: string, credential: SupabaseCredential, resource: Exclude<HorizonResource, "ledgers">) {
  const state = await readCursor(base, credential, resource);
  const bootstrapping = !state?.initial_window_seeded || !state?.last_paging_token;
  let cursor = bootstrapping ? null : String(state.last_paging_token);
  let pagesRead = 0;
  let recordsStored = 0;
  let maxLedger: number | null = null;
  let keepGoing = true;

  while (keepGoing && pagesRead < MAX_PAGES_PER_RESOURCE) {
    const url = buildPageUrl(resource, {
      cursor,
      order: bootstrapping && pagesRead === 0 ? "desc" : "asc",
      limit: PAGE_LIMIT,
    });
    const payload = await fetchHorizon(url);
    const records = payload._embedded.records;
    if (!records.length) break;

    const ordered = [...records].sort((a, b) => {
      const left = BigInt(parsePagingToken(a.paging_token) || "0");
      const right = BigInt(parsePagingToken(b.paging_token) || "0");
      return left < right ? -1 : left > right ? 1 : 0;
    });
    const normalized: NormalizedRow[] = resource === "transactions"
      ? (await Promise.all(ordered.map((record) => normalizeTransaction(record) as Promise<NormalizedRow | null>))).filter(isPresent)
      : ordered.map((record) => normalizeOperation(record) as NormalizedRow | null).filter(isPresent);
    if (normalized.length !== records.length) throw new Error("HORIZON_RECORD_VALIDATION_FAILED");

    await upsertRows(
      base,
      credential,
      resource === "transactions" ? "pi_chain_transactions" : "pi_chain_operations",
      resource === "transactions" ? "hash" : "id",
      normalized,
    );

    const nextCursor = maxToken(ordered);
    if (nextCursor === null) throw new Error("HORIZON_CURSOR_MISSING");
    cursor = nextCursor;
    recordsStored += normalized.length;
    for (const item of normalized) {
      if (typeof item.ledger_sequence === "number" && (maxLedger === null || item.ledger_sequence > maxLedger)) {
        maxLedger = item.ledger_sequence;
      }
    }
    pagesRead += 1;

    // Commit the cursor only after the page is safely persisted.
    await updateSyncState(base, credential, resource, {
      last_paging_token: cursor,
      sync_status: normalized.length ? "healthy" : "partial",
      last_synced_at: new Date().toISOString(),
      last_error_code: null,
      last_record_count: normalized.length,
      initial_window_seeded: true,
    });

    if (bootstrapping || records.length < PAGE_LIMIT) keepGoing = false;
  }

  return { resource, recordsStored, pagesRead, lastPagingToken: cursor, latestLedgerSequence: maxLedger, bootstrapped: bootstrapping };
}


async function fetchHorizonTransaction(hash: string): Promise<HorizonRecord> {
  if (!/^[0-9a-f]{64}$/i.test(hash)) throw new Error("HORIZON_TRANSACTION_HASH_REJECTED");
  const url = new URL("/transactions/" + hash.toLowerCase(), HORIZON_BASE);
  let payload: unknown;
  try {
    const response = await fetch(url.toString(), {
      headers: { Accept: "application/hal+json, application/json" },
      cache: "no-store",
      signal: AbortSignal.timeout(7000),
    });
    if (!response.ok) throw new Error("HORIZON_HTTP_" + response.status);
    payload = await response.json();
  } catch (error) {
    const timeoutCode = classifyRequestTimeout(error, "HORIZON", "transaction");
    if (timeoutCode) throw new Error(timeoutCode);
    throw error;
  }
  if (!isJsonRecord(payload)) throw new Error("HORIZON_INVALID_TRANSACTION");
  return payload as HorizonRecord;
}

/**
 * Backfill provenance fingerprints for completed U2A receipts that predate the
 * fingerprint columns. Only a bounded set of server-verified receipt hashes is
 * requested. Raw memo text, signatures and transaction XDR are never persisted.
 */
async function syncAppReceiptProvenance(base: string, credential: SupabaseCredential) {
  const paymentQuery = new URLSearchParams({
    select: "txid",
    network: "eq.Pi Network",
    completed_at: "not.is.null",
    txid: "not.is.null",
    order: "completed_at.desc",
    limit: "25",
  });
  const paymentRows = await adminRequest(
    base, credential, "rest/v1/pi_subscription_payments?" + paymentQuery.toString(),
  );
  if (!Array.isArray(paymentRows)) throw new Error("RECEIPT_PROVENANCE_SOURCE_INVALID");

  const hashes = [...new Set(paymentRows
    .filter(isJsonRecord)
    .map((row) => typeof row.txid === "string" ? row.txid.toLowerCase() : "")
    .filter((hash) => /^[0-9a-f]{64}$/.test(hash)))].slice(0, 25);
  if (!hashes.length) return { receiptHashesScanned: 0, transactionsRefreshed: 0, pending: 0 };

  const existingQuery = new URLSearchParams({
    select: "hash,provenance_checked_at",
    hash: "in.(" + hashes.join(",") + ")",
  });
  const existingRows = await adminRequest(
    base, credential, "rest/v1/pi_chain_transactions?" + existingQuery.toString(),
  );
  if (!Array.isArray(existingRows)) throw new Error("RECEIPT_PROVENANCE_LOOKUP_INVALID");
  const checked = new Set(existingRows.filter(isJsonRecord)
    .filter((row) => typeof row.provenance_checked_at === "string")
    .map((row) => typeof row.hash === "string" ? row.hash.toLowerCase() : ""));
  const pendingHashes = hashes.filter((hash) => !checked.has(hash));
  let refreshed = 0;
  const batch = pendingHashes.slice(0, 10);

  for (const hash of batch) {
    const record = await fetchHorizonTransaction(hash);
    const row = await normalizeTransaction(record);
    if (!row || row.hash !== hash) throw new Error("RECEIPT_PROVENANCE_RECORD_MISMATCH");
    await upsertRows(base, credential, "pi_chain_transactions", "hash", [row]);
    refreshed += 1;
  }

  return {
    receiptHashesScanned: hashes.length,
    transactionsRefreshed: refreshed,
    pending: Math.max(0, pendingHashes.length - refreshed),
  };
}

async function syncLedgers(base: string, credential: SupabaseCredential): Promise<number | null> {
  const payload = await fetchHorizon(buildHorizonPageUrl("ledgers", { order: "desc", limit: 5 }));
  const rows: NormalizedLedger[] = payload._embedded.records
    .map((record) => normalizeLedger(record) as NormalizedLedger | null)
    .filter(isPresent);
  await upsertRows(base, credential, "pi_chain_ledgers", "sequence", rows);
  return rows.length ? Math.max(...rows.map((item) => item.sequence)) : null;
}

async function setResourceError(base: string, credential: SupabaseCredential, resource: string, error: unknown): Promise<void> {
  const safeCode = typeof error === "string" ? error.slice(0, 80) : "INDEXER_FAILURE";
  try {
    await updateSyncState(base, credential, resource, {
      sync_status: "error",
      last_error_code: safeCode,
      last_synced_at: new Date().toISOString(),
    });
  } catch {
    // Keep original failure; the lease will expire automatically.
  }
}

Deno.serve(async (request) => {
  if (request.method === "OPTIONS") return new Response(null, { status: 204, headers: CORS_HEADERS });
  if (request.method !== "POST") return json({ ok: false, error: "Method not allowed." }, 405);

  const declaredLength = Number(request.headers.get("content-length") || "0");
  if (declaredLength > MAX_REQUEST_BODY_BYTES) return json({ ok: false, error: "Request body too large." }, 413);
  const body = await request.text();
  if (new TextEncoder().encode(body).length > MAX_REQUEST_BODY_BYTES || (body.trim() && body.trim() !== "{}")) {
    return json({ ok: false, error: "Only an empty JSON object is accepted." }, 400);
  }

  const providedKey = request.headers.get("apikey") || "";
  if (!providedKey || !publishableKeys().has(providedKey)) {
    return json({ ok: false, error: "A valid project publishable API key is required." }, 401);
  }

  const base = Deno.env.get("SUPABASE_URL")?.trim();
  const credential = adminCredential();
  if (!base || !/^https:\/\/[a-z0-9-]+\.supabase\.co$/i.test(base) || !credential) {
    return json({ ok: false, error: "Indexer service is not configured." }, 503);
  }

  const suppliedSecret = request.headers.get("x-indexer-secret") || "";
  if (suppliedSecret.length < 32) return json({ ok: false, error: "Invalid scheduler credential." }, 401);

  try {
    const authorized = await adminRpc(base, credential, "verify_pi_mainnet_indexer_trigger", {
      p_candidate: suppliedSecret,
    });
    if (authorized !== true) return json({ ok: false, error: "Invalid scheduler credential." }, 401);
  } catch (error) {
    const reason = error instanceof Error && error.message.startsWith("SUPABASE_REQUEST_TIMEOUT:")
      ? error.message
      : "SCHEDULER_AUTHORIZATION_FAILED";
    console.error("pi-mainnet-indexer stage failed:", reason);
    return json({ ok: false, error: "Scheduler authorization could not be verified." }, 503);
  }

  const leaseToken = crypto.randomUUID();
  try {
    const acquired = await adminRpc(base, credential, "acquire_pi_mainnet_indexer_lock", {
      p_lease_token: leaseToken,
      p_lease_seconds: LEASE_SECONDS,
    });
    if (acquired !== true) {
      return json({ ok: true, status: "already_running", network: "Pi Mainnet" }, 202);
    }
  } catch (error) {
    const reason = error instanceof Error && error.message.startsWith("SUPABASE_REQUEST_TIMEOUT:")
      ? error.message
      : "INDEXER_LEASE_ACQUIRE_FAILED";
    console.error("pi-mainnet-indexer stage failed:", reason);
    return json({ ok: false, error: "Could not acquire indexer lease." }, 503);
  }

  try {
    const [transactions, operations, latestLedgerSequence] = await Promise.all([
      syncResource(base, credential, "transactions").catch(async (error) => {
        await setResourceError(base, credential, "transactions", error instanceof Error ? error.message : "TRANSACTION_SYNC_FAILED");
        throw error;
      }),
      syncResource(base, credential, "operations").catch(async (error) => {
        await setResourceError(base, credential, "operations", error instanceof Error ? error.message : "OPERATION_SYNC_FAILED");
        throw error;
      }),
      syncLedgers(base, credential),
    ]);
    let receiptProvenance = { receiptHashesScanned: 0, transactionsRefreshed: 0, pending: 0 };
    let receiptProvenanceStatus = "completed";
    try {
      receiptProvenance = await syncAppReceiptProvenance(base, credential);
    } catch {
      receiptProvenanceStatus = "failed";
      console.warn("Pi Mainnet receipt provenance refresh did not complete.");
    }

    let proposals = null;
    let draftProposalRefresh = "throttled";
    try {
      const mayRefreshProposals = await adminRpc(
        base,
        credential,
        "acquire_pi_mainnet_proposal_refresh",
        { p_min_interval_seconds: 900 },
      );
      if (mayRefreshProposals === true) {
        try {
          proposals = await adminRpc(base, credential, "generate_pi_mainnet_draft_proposals", {});
          draftProposalRefresh = "completed";
        } catch {
          // The separate guard transaction remains committed after a slow/failing
          // proposal RPC, preventing a minute-by-minute retry storm. Indexing is
          // still successful because proposal generation is an optional side task.
          draftProposalRefresh = "failed";
          console.warn("Pi Mainnet draft proposal refresh did not complete.");
        }
      } else if (mayRefreshProposals !== false) {
        draftProposalRefresh = "unavailable";
      }
    } catch {
      // Do not turn a successful ledger sync into an indexer failure when the
      // optional proposal-refresh guard is temporarily unavailable.
      draftProposalRefresh = "unavailable";
    }

    return json({
      ok: true,
      status: "indexed",
      network: "Pi Mainnet",
      source: HORIZON_BASE,
      latestLedgerSequence,
      transactions,
      operations,
      receiptProvenance,
      receiptProvenanceStatus,
      draftProposalRowsUpdated: Number.isInteger(proposals) ? proposals : null,
      draftProposalRefresh,
      indexedAt: new Date().toISOString(),
      historyMode: "recent-window-bootstrap-plus-cursor-sync",
      execution: { transfers: false, signing: false, smartContractDeployment: false, agentExecution: false },
    });
  } catch (error) {
    const code = error instanceof Error ? error.message.slice(0, 80) : "INDEXER_FAILURE";
    console.error("pi-mainnet-indexer failed:", code);
    return json({ ok: false, status: "partial_or_failed", network: "Pi Mainnet", error: code }, 503);
  } finally {
    try {
      await adminRpc(base, credential, "release_pi_mainnet_indexer_lock", {
        p_lease_token: leaseToken,
      });
    } catch {
      // Lease expires automatically if release cannot be confirmed.
    }
  }
});
