import { createClient } from "npm:@supabase/supabase-js@2";
import { getSupabaseAdminCredential } from "./supabase-admin-key.mjs";
import { buildAgentRunSummary, isMainnetReadOnlyAgentTemplate, normalizeCisaKevCatalog } from "./workbench.mjs";
import { MARKETPLACE_BILLING_PERIODS, MARKETPLACE_CATEGORIES, MARKETPLACE_LICENSES, normalizeMarketplaceCapabilityManifest, parseStroops, parsePfos, parseCreatorShareBps, isPfoMarketplaceSettlementEnabled } from "./marketplace.mjs";
import { hashCreatorAgentFingerprint, isCreatorAssetPermissionScope } from "./creator-rights.mjs";
import { resolvePremiumEntitlement } from "./entitlement-gate.mjs";

const CORS_HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Allow-Headers": "authorization, apikey, content-type",
  "Content-Type": "application/json; charset=utf-8",
};
const MAX_BODY_BYTES = 16 * 1024;
const ALLOWED_PLANS = new Set(["continuous_watch", "incident_response", "daily_brief", "weekly_review"]);

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: CORS_HEADERS });
}

function cleanText(value: unknown, maxLength: number) {
  if (typeof value !== "string") return "";
  return value.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, " ").trim().slice(0, maxLength);
}

function getServiceKey() {
  return getSupabaseAdminCredential(
    Deno.env.get("SUPABASE_SECRET_KEYS") ?? undefined,
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? undefined,
  )?.key ?? "";
}

function getAdminClient() {
  const url = Deno.env.get("SUPABASE_URL");
  const key = getServiceKey();
  if (!url || !key) return null;
  return createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
    global: { headers: { "X-Client-Info": "foresight-agent-workbench/1.0" } },
  });
}

async function verifyPiToken(token: string) {
  if (token.length < 20 || token.length > 4096) return null;
  try {
    const response = await fetch("https://api.minepi.com/v2/me", {
      headers: { Authorization: "Bearer " + token, Accept: "application/json" },
      cache: "no-store",
      signal: AbortSignal.timeout(8000),
    });
    if (!response.ok) return null;
    const value = await response.json().catch(() => null);
    if (!value || typeof value.uid !== "string" || value.uid.length < 3 || value.uid.length > 160) return null;
    return {
      uid: value.uid as string,
      username: typeof value.username === "string" ? cleanText(value.username, 80) : null,
    };
  } catch {
    return null;
  }
}

function isUuid(value: string) {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value);
}

async function getVotes(admin: any, proposalIds: string[], uid: string) {
  if (!proposalIds.length) return { counts: new Map(), myVotes: new Map() };
  const [allResult, mineResult] = await Promise.all([
    admin.from("agent_proposal_votes").select("proposal_id,vote").in("proposal_id", proposalIds),
    admin.from("agent_proposal_votes").select("proposal_id,vote").eq("owner_pi_uid", uid).in("proposal_id", proposalIds),
  ]);
  if (allResult.error || mineResult.error) throw new Error("proposal_votes_read_failed");
  const counts = new Map<string, { for: number; against: number }>();
  for (const vote of allResult.data || []) {
    const current = counts.get(vote.proposal_id) || { for: 0, against: 0 };
    if (vote.vote === "for") current.for += 1;
    if (vote.vote === "against") current.against += 1;
    counts.set(vote.proposal_id, current);
  }
  const myVotes = new Map<string, string>();
  for (const vote of mineResult.data || []) myVotes.set(vote.proposal_id, vote.vote);
  return { counts, myVotes };
}

const MAX_SAVED_AGENTS_PER_SUBSCRIBER = 50;
const MAX_AGENT_RUNS_PER_24H = 100;

function buildSubscriberWorkbenchLimits(savedAgentCount: number, runLimit: any) {
  const now = Date.now();
  const windowStartedAt = typeof runLimit?.daily_window_started_at === "string"
    ? Date.parse(runLimit.daily_window_started_at)
    : Number.NaN;
  const windowActive = Number.isFinite(windowStartedAt) && windowStartedAt > now - 24 * 60 * 60 * 1000;
  const usedRuns = windowActive ? Math.max(0, Math.min(MAX_AGENT_RUNS_PER_24H, Number(runLimit?.daily_count) || 0)) : 0;
  const nextAllowedAtMs = typeof runLimit?.next_allowed_at === "string"
    ? Date.parse(runLimit.next_allowed_at)
    : Number.NaN;
  return {
    savedAgents: {
      used: Math.max(0, savedAgentCount),
      limit: MAX_SAVED_AGENTS_PER_SUBSCRIBER,
      remaining: Math.max(0, MAX_SAVED_AGENTS_PER_SUBSCRIBER - savedAgentCount),
    },
    dailyRuns: {
      used: usedRuns,
      limit: MAX_AGENT_RUNS_PER_24H,
      remaining: MAX_AGENT_RUNS_PER_24H - usedRuns,
      cooldownUntil: Number.isFinite(nextAllowedAtMs) && nextAllowedAtMs > now
        ? new Date(nextAllowedAtMs).toISOString()
        : null,
    },
    minimumIntervalSeconds: 10,
  };
}

async function bootstrap(admin: any, uid: string, username: string | null) {
  const [templatesResult, agentsResult, runsResult, proposalsResult, subscriptionsResult, savedAgentCountResult, runLimitResult] = await Promise.all([
    admin.from("agent_templates")
      .select("template_key,name,description,category,capability_level,requires_external_credentials,safety_notes,mainnet_enabled")
      .order("category", { ascending: true }),
    admin.from("user_agents")
      .select("id,template_key,name,mission,status,created_at")
      .eq("owner_pi_uid", uid)
      .order("created_at", { ascending: false })
      .limit(MAX_SAVED_AGENTS_PER_SUBSCRIBER),
    admin.from("agent_runs")
      .select("id,agent_id,run_status,execution_mode,result,created_at")
      .eq("owner_pi_uid", uid)
      .order("created_at", { ascending: false })
      .limit(10),
    admin.from("agent_proposals")
      .select("id,agent_id,kind,title,summary,risk_label,status,execution_state,created_at")
      .order("created_at", { ascending: false })
      .limit(30),
    admin.from("agent_subscription_previews")
      .select("id,plan_key,pi_service_id,periods,billing_mode,payment_started,entitlement_granted,created_at")
      .eq("owner_pi_uid", uid)
      .order("created_at", { ascending: false })
      .limit(10),
    admin.from("user_agents")
      .select("id", { count: "exact", head: true })
      .eq("owner_pi_uid", uid),
    admin.from("agent_run_limits")
      .select("daily_count,daily_window_started_at,next_allowed_at")
      .eq("owner_pi_uid", uid)
      .maybeSingle(),
  ]);
  if ([templatesResult, agentsResult, runsResult, proposalsResult, subscriptionsResult, savedAgentCountResult, runLimitResult].some((item) => item.error)) {
    throw new Error("workbench_bootstrap_read_failed");
  }

  const proposalRows = proposalsResult.data || [];
  const proposalIds = proposalRows.map((item: any) => item.id);
  const { counts, myVotes } = await getVotes(admin, proposalIds, uid);
  const proposals = proposalRows.map((item: any) => {
    const tally = counts.get(item.id) || { for: 0, against: 0 };
    return {
      ...item,
      votesFor: tally.for,
      votesAgainst: tally.against,
      myVote: myVotes.get(item.id) || null,
    };
  });

  return json({
    ok: true,
    user: { username },
    templates: templatesResult.data || [],
    agents: agentsResult.data || [],
    recentRuns: runsResult.data || [],
    proposals,
    subscriptionPreviews: subscriptionsResult.data || [],
    limits: buildSubscriberWorkbenchLimits(savedAgentCountResult.count ?? (agentsResult.data || []).length, runLimitResult.data),
    safety: {
      mode: "simulation",
      payments: "disabled",
      entitlements: "server_verified",
      mainnet: "read_only_simulation",
      externalActions: "disabled",
    },
  });
}

async function createAgent(admin: any, uid: string, body: Record<string, unknown>) {
  const templateKey = cleanText(body.templateKey, 80);
  const name = cleanText(body.name, 80);
  const mission = cleanText(body.mission, 1200);
  if (!/^[a-z0-9-]{3,80}$/.test(templateKey) || name.length < 2 || mission.length < 5) {
    return json({ ok: false, error: "Enter a valid agent name, mission, and approved template." }, 400);
  }

  const [templateResult, countResult] = await Promise.all([
    admin.from("agent_templates").select("template_key,mainnet_enabled,capability_level,requires_external_credentials").eq("template_key", templateKey).maybeSingle(),
    admin.from("user_agents").select("id", { count: "exact", head: true }).eq("owner_pi_uid", uid),
  ]);
  if (templateResult.error || countResult.error) return json({ ok: false, error: "Agent catalogue is temporarily unavailable." }, 503);
  if (!templateResult.data) return json({ ok: false, error: "This agent template is not available." }, 404);
  if (!isMainnetReadOnlyAgentTemplate(templateResult.data)) return json({ ok: false, error: "This template is not enabled for the Mainnet read-only workbench." }, 403);
  if ((countResult.count ?? 0) >= MAX_SAVED_AGENTS_PER_SUBSCRIBER) return json({ ok: false, error: "The subscriber workspace allows up to 50 saved agents per account." }, 429);

  const { data, error } = await admin.from("user_agents").insert({
    owner_pi_uid: uid,
    template_key: templateKey,
    name,
    mission,
    status: "active",
  }).select("id,template_key,name,mission,status,created_at").single();
  if (error || !data) return json({ ok: false, error: "The agent could not be saved." }, 503);
  return json({ ok: true, agent: data });
}


async function installCatalogDraft(admin: any, uid: string, body: Record<string, unknown>) {
  const catalogTemplateId = cleanText(body.catalogTemplateId, 64);
  const catalogKey = cleanText(body.catalogKey, 120);
  const catalogKind = cleanText(body.catalogKind, 32);
  const requestId = cleanText(body.requestId, 64);
  const instanceName = cleanText(body.instanceName, 80);

  if (!isUuid(catalogTemplateId) || !isUuid(requestId) || instanceName.length < 2 ||
      !/^[a-z0-9][a-z0-9._-]{2,120}$/i.test(catalogKey) ||
      !["ai_agent", "smart_contract", "smart_contract_agent"].includes(catalogKind)) {
    return json({ ok: false, error: "Choose a valid catalogue blueprint reference and draft name." }, 400);
  }

  const template = await admin.from("agent_catalog_templates")
    .select("id,catalog_key,catalog_kind,catalog_status")
    .eq("id", catalogTemplateId)
    .maybeSingle();
  if (template.error) return json({ ok: false, error: "The catalogue reference could not be verified." }, 503);
  if (!template.data || template.data.catalog_status !== "available_draft") {
    return json({ ok: false, error: "This catalogue blueprint is no longer available." }, 404);
  }
  if (template.data.catalog_key !== catalogKey || template.data.catalog_kind !== catalogKind) {
    return json({ ok: false, error: "The blueprint ID, key and type do not match this Mainnet catalogue." }, 409);
  }

  // The Pi UID comes only from the server-verified /v2/me response in the request handler.
  // The RPC is service_role-only and creates a private draft; it cannot execute an agent or contract.
  const { data, error } = await admin.rpc("install_agent_catalog_template", {
    p_owner_pi_uid: uid,
    p_catalog_template_id: catalogTemplateId,
    p_request_id: requestId,
    p_instance_name: instanceName,
  });

  if (error) {
    const code = String(error.message || "");
    if (code.includes("CATALOG_TEMPLATE_UNAVAILABLE")) {
      return json({ ok: false, error: "This catalogue blueprint is no longer available." }, 404);
    }
    if (code.includes("CATALOG_IDEMPOTENCY_KEY_REUSED")) {
      return json({ ok: false, error: "The draft request ID was already used for another blueprint." }, 409);
    }
    if (code.includes("INVALID_CATALOG_INSTALL")) {
      return json({ ok: false, error: "The catalogue draft details are invalid." }, 400);
    }
    return json({ ok: false, error: "The private catalogue draft could not be saved." }, 503);
  }

  if (!data || data.ok !== true || !data.instance || typeof data.instance !== "object") {
    return json({ ok: false, error: "The catalogue returned an invalid draft response." }, 502);
  }

  const instance = data.instance;
  return json({
    ok: true,
    idempotent: data.idempotent === true,
    instance: {
      id: instance.id,
      catalogTemplateId: instance.catalog_template_id,
      instanceName: instance.instance_name,
      lifecycleState: instance.lifecycle_state,
      executionMode: instance.execution_mode,
      createdAt: instance.created_at,
    },
    notice: "Private draft saved. No agent or contract was executed, deployed, signed, or charged.",
  });
}

const CISA_KEV_URL = "https://www.cisa.gov/sites/default/files/feeds/known_exploited_vulnerabilities.json";
const CISA_KEV_SOURCE_URL = "https://www.cisa.gov/known-exploited-vulnerabilities-catalog";

async function refreshCisaKev(admin: any) {
  const claim = await admin.rpc("claim_source_refresh", {
    p_source_key: "cisa-kev",
    p_min_interval_seconds: 900,
  });

  if (!claim.error && claim.data === true) {
    try {
      const response = await fetch(CISA_KEV_URL, {
        headers: { Accept: "application/json" },
        signal: AbortSignal.timeout(8000),
      });
      if (!response.ok) throw new Error("CISA_KEV_HTTP_" + response.status);
      const catalog = normalizeCisaKevCatalog(await response.json(), 100);
      if (!catalog) throw new Error("CISA_KEV_INVALID_CATALOG");

      const observedAt = new Date().toISOString();
      const rows = catalog.vulnerabilities.map((item: any) => ({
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
        source_url: CISA_KEV_SOURCE_URL,
        observed_at: observedAt,
      }));

      const stored = await admin.from("cisa_kev_items").upsert(rows, { onConflict: "cve_id" });
      if (stored.error) throw new Error("CISA_KEV_UPSERT_FAILED");

      const sourceUpdate = await admin.from("source_registry").update({
        last_success_at: observedAt,
        last_error_at: null,
        last_error_code: null,
        metadata: {
          catalog_version: catalog.catalogVersion,
          catalog_date_released: catalog.dateReleased,
          catalog_count: catalog.count,
          validated_count: catalog.validatedCount,
          cached_records: rows.length,
        },
      }).eq("source_key", "cisa-kev");
      if (sourceUpdate.error) throw new Error("CISA_KEV_SOURCE_STATE_UPDATE_FAILED");
    } catch (error) {
      const code = error instanceof Error ? error.message.slice(0, 80) : "CISA_KEV_REFRESH_FAILED";
      console.warn("CISA KEV refresh failed", { code });
      await admin.from("source_registry").update({
        last_error_at: new Date().toISOString(),
        last_error_code: code,
      }).eq("source_key", "cisa-kev");
    }
  }

  const [itemsResult, sourceResult] = await Promise.all([
    admin.from("cisa_kev_items")
      .select("cve_id,vendor_project,product,vulnerability_name,date_added,short_description,required_action,due_date,known_ransomware_campaign_use,forensic_triage,cwes,catalog_version,catalog_date_released,source_url,observed_at")
      .order("date_added", { ascending: false })
      .limit(50),
    admin.from("source_registry")
      .select("source_key,display_name,source_type,enabled,last_success_at,coverage_note")
      .eq("source_key", "cisa-kev")
      .maybeSingle(),
  ]);

  return {
    status: itemsResult.error ? "unavailable" : (itemsResult.data?.length ? "ok" : "unavailable"),
    vulnerabilities: itemsResult.data || [],
    source: sourceResult.error ? null : sourceResult.data,
  };
}

async function runAgent(admin: any, uid: string, body: Record<string, unknown>) {
  const requestedAgentId = cleanText(body.agentId, 64);
  const requestedListingId = cleanText(body.listingId, 64);
  const isRentalRun = requestedListingId.length > 0;

  if (isRentalRun ? !isUuid(requestedListingId) : !isUuid(requestedAgentId)) {
    return json({ ok: false, error: isRentalRun ? "Choose a valid marketplace rental." : "Choose a valid saved agent." }, 400);
  }

  let agent: any = null;
  let displayName = "";
  let rentalEntitlementId: string | null = null;

  if (isRentalRun) {
    const { data: entitlements, error: entitlementError } = await admin.from("agent_marketplace_rental_entitlements")
      .select("id,agent_id,creator_pi_uid,listing_version,billing_period,expires_at,runs_remaining")
      .eq("listing_id", requestedListingId)
      .eq("renter_pi_uid", uid)
      .eq("status", "active")
      .order("created_at", { ascending: false })
      .limit(10);
    if (entitlementError) return json({ ok: false, error: "Rental entitlements are unavailable. Verify that the PFO economy migration is deployed." }, 503);

    const now = Date.now();
    const entitlement = (entitlements || []).find((item: any) =>
      (!item.expires_at || Date.parse(item.expires_at) > now) &&
      (item.runs_remaining === null || Number(item.runs_remaining) > 0)
    );
    if (!entitlement) return json({ ok: false, error: "No active rental entitlement exists for this listing." }, 403);

    const [listingResult, creatorAssetResult] = await Promise.all([
      admin.from("agent_marketplace_listings")
        .select("id,agent_id,owner_pi_uid,public_title,listing_status,current_version")
        .eq("id", requestedListingId)
        .maybeSingle(),
      admin.from("creator_asset_ownership")
        .select("id,status")
        .eq("agent_id", entitlement.agent_id)
        .eq("owner_pi_uid", entitlement.creator_pi_uid)
        .maybeSingle(),
    ]);
    if (listingResult.error || creatorAssetResult.error) {
      return json({ ok: false, error: "The rental or creator permission could not be verified." }, 503);
    }
    const listing = listingResult.data;
    const creatorAsset = creatorAssetResult.data;
    if (!listing || listing.listing_status !== "published" ||
        listing.agent_id !== entitlement.agent_id ||
        listing.owner_pi_uid !== entitlement.creator_pi_uid ||
        Number(listing.current_version) !== Number(entitlement.listing_version)) {
      return json({ ok: false, error: "The rented listing is no longer available." }, 404);
    }
    if (!creatorAsset || creatorAsset.status !== "declared") {
      return json({ ok: false, error: "The creator has withdrawn this asset from third-party rental." }, 403);
    }

    const permission = await admin.from("creator_asset_permissions")
      .select("status")
      .eq("asset_id", creatorAsset.id)
      .eq("owner_pi_uid", entitlement.creator_pi_uid)
      .eq("scope", "third_party_rental")
      .eq("status", "granted")
      .maybeSingle();
    if (permission.error) return json({ ok: false, error: "Creator rental permission could not be checked." }, 503);
    if (!permission.data) return json({ ok: false, error: "The creator has revoked third-party rental permission." }, 403);

    const agentResult = await admin.from("user_agents")
      .select("id,template_key,status")
      .eq("id", entitlement.agent_id)
      .eq("owner_pi_uid", entitlement.creator_pi_uid)
      .maybeSingle();
    if (agentResult.error) {
      return json({ ok: false, error: "The rented agent could not be verified." }, 503);
    }
    if (!agentResult.data || agentResult.data.status !== "active") {
      return json({ ok: false, error: "This rented agent is unavailable or paused." }, 403);
    }
    const templateResult = await admin.from("agent_templates")
      .select("template_key,mainnet_enabled,capability_level,requires_external_credentials")
      .eq("template_key", agentResult.data.template_key)
      .maybeSingle();
    if (templateResult.error) {
      return json({ ok: false, error: "The rented agent template could not be verified." }, 503);
    }
    if (!templateResult.data || !isMainnetReadOnlyAgentTemplate(templateResult.data)) {
      return json({ ok: false, error: "This rental is not eligible for the read-only Mainnet workbench." }, 403);
    }

    agent = agentResult.data;
    displayName = String(listing.public_title || "Rented read-only agent");
    rentalEntitlementId = entitlement.id;
  } else {
    const { data, error } = await admin.from("user_agents")
      .select("id,template_key,name,mission,status")
      .eq("id", requestedAgentId)
      .eq("owner_pi_uid", uid)
      .maybeSingle();
    if (error) return json({ ok: false, error: "The selected agent could not be loaded." }, 503);
    if (!data || data.status !== "active") return json({ ok: false, error: "This agent is unavailable or paused." }, 404);

    const { data: template, error: templateError } = await admin.from("agent_templates")
      .select("template_key,mainnet_enabled,capability_level,requires_external_credentials")
      .eq("template_key", data.template_key)
      .maybeSingle();
    if (templateError) return json({ ok: false, error: "The agent template could not be verified." }, 503);
    if (!template || !isMainnetReadOnlyAgentTemplate(template)) {
      return json({ ok: false, error: "This template is not eligible for the read-only Mainnet workbench." }, 403);
    }
    agent = data;
    displayName = String(data.name || "Saved agent");
  }

  const slot = await admin.rpc("claim_agent_run_slot", { p_owner_pi_uid: uid });
  if (slot.error) return json({ ok: false, error: "The run safety limiter is unavailable; no run was started." }, 503);
  if (slot.data !== true) return json({ ok: false, error: "Run limit reached. Please wait before starting another simulation." }, 429);

  if (rentalEntitlementId) {
    const claim = await admin.rpc("claim_agent_marketplace_rental_run", {
      p_renter_pi_uid: uid,
      p_entitlement_id: rentalEntitlementId,
    });
    if (claim.error || claim.data?.ok !== true) {
      const code = String(claim.error?.message || "");
      if (code.includes("RENTAL_ENTITLEMENT_NOT_ACTIVE")) {
        return json({ ok: false, error: "This rental has expired or its included run was already consumed." }, 403);
      }
      return json({ ok: false, error: "The rented run could not be claimed. No agent analysis was started." }, 503);
    }
  }

  const [sourcesResult, newsResult, hazardsResult, risksResult, scenariosResult] = await Promise.all([
    admin.from("source_registry").select("source_key,display_name,source_type,enabled,last_success_at,coverage_note").eq("enabled", true),
    admin.from("news_items").select("category,title,canonical_url,source_domain,evidence_class,observed_at,published_at,metadata").order("observed_at", { ascending: false }).limit(200),
    admin.from("hazard_events").select("hazard_type,title,severity_label,latitude,longitude,location_label,occurred_at,observed_at,source_url,status").eq("status", "active").order("occurred_at", { ascending: false }).limit(40),
    admin.from("risk_assessments").select("risk_score,confidence,evidence_class,generated_at").order("generated_at", { ascending: false }).limit(20),
    admin.from("scenario_snapshots").select("evidence_class,probability,impact_score,generated_at").order("generated_at", { ascending: false }).limit(20),
  ]);
  const queryResults = [sourcesResult, newsResult, hazardsResult, risksResult, scenariosResult];
  const queryUnavailable = queryResults.some((item) => item.error);
  const cisaKev = agent.template_key === "cyber-threat-watch" ? await refreshCisaKev(admin) : null;
  const sourceRows = (sourcesResult.data || []).filter((item: any) => item.source_key !== "cisa-kev");
  if (cisaKev?.source?.enabled === true) sourceRows.push(cisaKev.source);
  const requestedLocale = cleanText(body.locale, 8);
  const summary = buildAgentRunSummary(agent.template_key, {
    sources: sourceRows,
    news: newsResult.data || [],
    hazards: hazardsResult.data || [],
    risks: risksResult.data || [],
    scenarios: scenariosResult.data || [],
    cisaKev,
  }, {
    locale: requestedLocale === "ar" ? "ar" : "en",
    observedAt: new Date().toISOString(),
  });
  if (queryUnavailable) {
    summary.status = "unavailable";
    summary.summary = "At least one data source could not be read; no conclusion was inferred from an incomplete dataset.";
    summary.findings = [];
    summary.riskScore = null;
    summary.forecast = null;
  }

  const resultForStorage: Record<string, unknown> = { ...summary };
  if (!queryUnavailable) {
    const workloadSignals = (sourcesResult.data || []).length
      + (newsResult.data || []).length
      + (hazardsResult.data || []).length
      + (risksResult.data || []).length
      + (scenariosResult.data || []).length
      + (cisaKev?.vulnerabilities?.length || 0);
    // Normalized data-workload proxy for pricing; this is not a hardware CPU measurement.
    resultForStorage.marketplace_effort_units = Math.max(1, Math.min(100, 1 + Math.floor(workloadSignals / 20)));
  }

  const { data: run, error: runError } = await admin.from("agent_runs").insert({
    owner_pi_uid: uid,
    agent_id: agent.id,
    run_status: summary.status,
    execution_mode: "simulation",
    result: resultForStorage,
  }).select("id,run_status,execution_mode,created_at").single();
  if (runError || !run) return json({ ok: false, error: "The analysis completed but could not be saved to the run history." }, 503);

  const [savedAgentCountResult, runLimitResult] = await Promise.all([
    admin.from("user_agents").select("id", { count: "exact", head: true }).eq("owner_pi_uid", uid),
    admin.from("agent_run_limits").select("daily_count,daily_window_started_at,next_allowed_at").eq("owner_pi_uid", uid).maybeSingle(),
  ]);
  const limits = savedAgentCountResult.error || runLimitResult.error
    ? null
    : buildSubscriberWorkbenchLimits(savedAgentCountResult.count ?? 0, runLimitResult.data);

  return json({
    ok: true,
    agent: { id: agent.id, name: displayName },
    rental: rentalEntitlementId ? { entitlementId: rentalEntitlementId, listingId: requestedListingId, runClaimed: true } : null,
    run,
    result: resultForStorage,
    limits,
  });
}
async function createProposal(admin: any, uid: string, body: Record<string, unknown>) {
  const title = cleanText(body.title, 120);
  const summary = cleanText(body.summary, 2000);
  const kind = cleanText(body.kind, 32);
  const riskLabel = cleanText(body.riskLabel, 24) || "unassessed";
  const agentId = cleanText(body.agentId, 64);
  if (title.length < 3 || summary.length < 10 || !["agent", "smart_contract", "subscription"].includes(kind)) {
    return json({ ok: false, error: "Enter a title, a meaningful summary, and a supported proposal type." }, 400);
  }
  if (!["low", "moderate", "high", "unassessed"].includes(riskLabel)) {
    return json({ ok: false, error: "Invalid risk label." }, 400);
  }
  let linkedAgentId: string | null = null;
  if (agentId) {
    if (!isUuid(agentId)) return json({ ok: false, error: "Invalid agent reference." }, 400);
    const owned = await admin.from("user_agents").select("id").eq("id", agentId).eq("owner_pi_uid", uid).maybeSingle();
    if (owned.error) return json({ ok: false, error: "The linked agent could not be checked." }, 503);
    if (!owned.data) return json({ ok: false, error: "The linked agent does not belong to this account." }, 403);
    linkedAgentId = agentId;
  }
  const { data, error } = await admin.from("agent_proposals").insert({
    proposer_pi_uid: uid,
    agent_id: linkedAgentId,
    kind,
    title,
    summary,
    risk_label: riskLabel,
    status: "open",
    execution_state: "not_executed",
  }).select("id,kind,title,summary,risk_label,status,execution_state,created_at").single();
  if (error || !data) return json({ ok: false, error: "The proposal could not be saved." }, 503);
  return json({ ok: true, proposal: { ...data, votesFor: 0, votesAgainst: 0, myVote: null } });
}

async function castVote(admin: any, uid: string, body: Record<string, unknown>) {
  const proposalId = cleanText(body.proposalId, 64);
  const vote = cleanText(body.vote, 12);
  if (!isUuid(proposalId) || !["for", "against"].includes(vote)) {
    return json({ ok: false, error: "Select a valid proposal and vote." }, 400);
  }

  // Pi UID is supplied only after the handler verifies the caller's Pi access token.
  // The SQL RPC serializes the ballot, enforces one vote per Pioneer, checks quorum,
  // and updates proposal status atomically in the same database transaction.
  const result = await admin.rpc("cast_agent_proposal_vote", {
    p_proposal_id: proposalId,
    p_owner_pi_uid: uid,
    p_vote: vote,
  });
  if (result.error) {
    const code = typeof result.error.code === "string" ? result.error.code : "";
    const message = typeof result.error.message === "string" ? result.error.message : "";
    if (message.includes("ALREADY_VOTED") || code === "23505") {
      return json({ ok: false, error: "You have already voted on this proposal." }, 409);
    }
    if (message.includes("PROPOSAL_NOT_OPEN")) {
      return json({ ok: false, error: "This proposal is not open for voting." }, 409);
    }
    if (message.includes("INVALID_VOTE")) {
      return json({ ok: false, error: "Select a valid proposal and vote." }, 400);
    }
    return json({ ok: false, error: "The vote could not be processed by the governance gate." }, 503);
  }

  const decision = result.data && typeof result.data === "object" ? result.data : {};
  return json({
    ok: true,
    proposalId,
    myVote: vote,
    votesFor: decision.votesFor ?? 0,
    votesAgainst: decision.votesAgainst ?? 0,
    totalVotes: decision.totalVotes ?? 0,
    minimumParticipants: decision.minimumParticipants ?? 4,
    quorumMet: decision.quorumMet === true,
    status: decision.status ?? "open",
    decision: decision.decision ?? "await_more_votes_or_repropose",
    executionState: "not_executed",
  });
}

async function createSubscriptionPreview(admin: any, uid: string, body: Record<string, unknown>) {
  const planKey = cleanText(body.planKey, 40);
  const serviceId = cleanText(body.serviceId, 160) || null;
  const periods = Number(body.periods ?? 1);
  if (!ALLOWED_PLANS.has(planKey) || !Number.isInteger(periods) || periods < 1 || periods > 180) {
    return json({ ok: false, error: "Choose a supported monitoring plan and 1–180 preview periods." }, 400);
  }
  const { data, error } = await admin.from("agent_subscription_previews").insert({
    owner_pi_uid: uid,
    plan_key: planKey,
    pi_service_id: serviceId,
    periods,
    billing_mode: "preview",
    payment_started: false,
    entitlement_granted: false,
  }).select("id,plan_key,pi_service_id,periods,billing_mode,payment_started,entitlement_granted,created_at").single();
  if (error || !data) return json({ ok: false, error: "The subscription preview could not be saved." }, 503);
  return json({
    ok: true,
    preview: data,
    notice: "Preview saved only. No Pi subscription, wallet prompt, payment, renewal, or entitlement was started.",
  });
}


const MARKETPLACE_PUBLIC_COLUMNS = "id,public_title,public_summary,category,capability_manifest,billing_period,license_code,creator_label,current_version,capability_level,listing_status,updated_at";

async function getPfoPricing(admin: any, listingIds: string[]) {
  if (!listingIds.length) return { rows: new Map<string, any>(), available: true };
  const { data, error } = await admin.from("agent_marketplace_pfo_pricing")
    .select("listing_id,price_pfos,algorithmic_reference_pfos,pricing_mode,seller_markup_bps,creator_share_bps,enabled,sale_enabled,sale_pricing_mode,sale_price_pfos,sale_reference_price_pfos,sale_markup_bps")
    .in("listing_id", listingIds);
  if (error) return { rows: new Map<string, any>(), available: false };
  return {
    rows: new Map<string, any>((data || []).map((row: any) => [row.listing_id, row])),
    available: true,
  };
}

function presentPfoPrice(row: any, pricing: Map<string, any>) {
  const price = pricing.get(row.id);
  if (!price || price.enabled !== true) {
    return { pricePfos: null, referencePricePfos: null, pricingMode: null, sellerMarkupBps: null, creatorShareBps: null,
      saleEnabled: false, salePricePfos: null, saleReferencePricePfos: null, salePricingMode: null, saleMarkupBps: null };
  }
  return {
    pricePfos: String(price.price_pfos),
    referencePricePfos: String(price.algorithmic_reference_pfos),
    pricingMode: String(price.pricing_mode),
    sellerMarkupBps: Number(price.seller_markup_bps),
    creatorShareBps: Number(price.creator_share_bps),
    saleEnabled: price.sale_enabled === true && price.sale_price_pfos !== null,
    salePricePfos: price.sale_enabled === true && price.sale_price_pfos !== null ? String(price.sale_price_pfos) : null,
    saleReferencePricePfos: price.sale_enabled === true && price.sale_reference_price_pfos !== null ? String(price.sale_reference_price_pfos) : null,
    salePricingMode: price.sale_enabled === true ? String(price.sale_pricing_mode) : null,
    saleMarkupBps: price.sale_enabled === true ? Number(price.sale_markup_bps) : null,
  };
}

async function marketplaceBrowse(admin: any) {
  const { data, error } = await admin.from("agent_marketplace_listings")
    .select(MARKETPLACE_PUBLIC_COLUMNS).eq("listing_status", "published")
    .order("updated_at", { ascending: false }).limit(100);
  if (error) return json({ ok: false, error: "The creator catalogue is temporarily unavailable." }, 503);
  const rows = data || [];
  const initialPricing = await getPfoPricing(admin, rows.map((row: any) => row.id));
  if (!initialPricing.available) {
    return json({ ok: false, error: "PFO pricing is temporarily unavailable." }, 503);
  }
  const pricedRows = rows.filter((row: any) => initialPricing.rows.get(row.id)?.enabled === true);
  const refreshed = await Promise.all(pricedRows.map((row: any) =>
    admin.rpc("refresh_agent_marketplace_reference_price", { p_listing_id: row.id })
  ));
  if (refreshed.some((item: any) => item.error)) {
    return json({ ok: false, error: "Current algorithmic prices could not be verified. No stale price was shown." }, 503);
  }
  const salePricedRows = rows.filter((row: any) => initialPricing.rows.get(row.id)?.sale_enabled === true);
  const saleRefreshed = await Promise.all(salePricedRows.map((row: any) =>
    admin.rpc("refresh_agent_marketplace_sale_price", { p_listing_id: row.id })
  ));
  if (saleRefreshed.some((item: any) => item.error)) {
    return json({ ok: false, error: "Current sale prices could not be verified. No stale sale price was shown." }, 503);
  }
  const pricing = await getPfoPricing(admin, rows.map((row: any) => row.id));
  return json({ ok: true, pfoPricingAvailable: pricing.available, listings: rows.map((row: any) => ({
    id: row.id, title: row.public_title, summary: row.public_summary, category: row.category,
    capabilities: row.capability_manifest, ...presentPfoPrice(row, pricing.rows),
    billingPeriod: row.billing_period, license: row.license_code, creatorLabel: row.creator_label,
    version: row.current_version, capabilityLevel: row.capability_level, status: row.listing_status,
    updatedAt: row.updated_at,
  })), notice: "Prices are denominated in internal PFOs. A creator's PFO earnings are internal accounting credits, not an on-chain mint or withdrawal." });
}

async function marketplaceMyListings(admin: any, uid: string) {
  const { data, error } = await admin.from("agent_marketplace_listings")
    .select("id,agent_id,public_title,public_summary,category,billing_period,license_code,creator_label,current_version,capability_level,listing_status,updated_at")
    .eq("owner_pi_uid", uid).order("updated_at", { ascending: false }).limit(50);
  if (error) return json({ ok: false, error: "Your creator listings could not be loaded." }, 503);
  const rows = data || [];
  const listingIds = rows.map((row: any) => row.id);
  const initialPricing = await getPfoPricing(admin, listingIds);
  if (!initialPricing.available) {
    return json({ ok: false, error: "Your PFO pricing is temporarily unavailable." }, 503);
  }
  const publishedPricedRows = rows.filter((row: any) =>
    row.listing_status === "published" && initialPricing.rows.get(row.id)?.enabled === true
  );
  const refreshed = await Promise.all(publishedPricedRows.map((row: any) =>
    admin.rpc("refresh_agent_marketplace_reference_price", { p_listing_id: row.id })
  ));
  if (refreshed.some((item: any) => item.error)) {
    return json({ ok: false, error: "One or more current listing prices could not be refreshed." }, 503);
  }
  const salePricedRows = rows.filter((row: any) => initialPricing.rows.get(row.id)?.sale_enabled === true);
  const saleRefreshed = await Promise.all(salePricedRows.map((row: any) =>
    admin.rpc("refresh_agent_marketplace_sale_price", { p_listing_id: row.id })
  ));
  if (saleRefreshed.some((item: any) => item.error)) {
    return json({ ok: false, error: "One or more current sale prices could not be refreshed." }, 503);
  }
  const ids = rows.map((row: any) => row.agent_id);
  const [agents, pricing] = await Promise.all([
    ids.length
      ? admin.from("user_agents").select("id,name,template_key").eq("owner_pi_uid", uid).in("id", ids)
      : { data: [], error: null },
    getPfoPricing(admin, listingIds),
  ]);
  if (agents.error) return json({ ok: false, error: "Your owned agents could not be loaded." }, 503);
  const byId = new Map<string, any>((agents.data || []).map((agent: any) => [agent.id, agent]));
  return json({ ok: true, pfoPricingAvailable: pricing.available, listings: rows.map((row: any) => ({
    id: row.id, agentId: row.agent_id, agentName: byId.get(row.agent_id)?.name || "Saved agent",
    templateKey: byId.get(row.agent_id)?.template_key || null, title: row.public_title, summary: row.public_summary,
    category: row.category, ...presentPfoPrice(row, pricing.rows), billingPeriod: row.billing_period,
    license: row.license_code, creatorLabel: row.creator_label, version: row.current_version,
    capabilityLevel: row.capability_level, status: row.listing_status, updatedAt: row.updated_at,
  })) });
}

async function marketplacePublish(admin: any, uid: string, username: string | null, body: Record<string, unknown>) {
  const agentId = cleanText(body.agentId, 64);
  const title = cleanText(body.title, 80);
  const summary = cleanText(body.summary, 600);
  const category = cleanText(body.category, 40);
  const pricingMode = cleanText(body.pricingMode, 20) || "algorithmic";
  const sellerPricePfos = pricingMode === "seller" ? parsePfos(body.pricePfos) : null;
  const saleEnabled = body.saleEnabled === true;
  const salePricingMode = cleanText(body.salePricingMode, 20) || "algorithmic";
  const saleSellerPricePfos = saleEnabled && salePricingMode === "seller" ? parsePfos(body.salePricePfos) : null;
  const creatorShareBps = parseCreatorShareBps(body.creatorSharePercent === undefined ? 70 : body.creatorSharePercent);
  const billingPeriod = cleanText(body.billingPeriod, 20);
  const license = cleanText(body.license, 40);
  const manifest = normalizeMarketplaceCapabilityManifest(body.capabilityManifest);
  if (!isUuid(agentId)) return json({ ok: false, error: "Choose one of your saved agents." }, 400);
  if (title.length < 3 || summary.length < 20) return json({ ok: false, error: "Add a public title and a description of at least 20 characters." }, 400);
  if (!MARKETPLACE_CATEGORIES.includes(category as any)) return json({ ok: false, error: "Choose a supported marketplace category." }, 400);
  if (!["algorithmic","seller"].includes(pricingMode)) return json({ ok: false, error: "Choose algorithmic pricing or seller pricing." }, 400);
  if (pricingMode === "seller" && sellerPricePfos === null) return json({ ok: false, error: "Enter a positive integer PFOs rental price." }, 400);
  if (!["algorithmic","seller"].includes(salePricingMode)) return json({ ok: false, error: "Choose algorithmic or seller sale pricing." }, 400);
  if (saleEnabled && salePricingMode === "seller" && saleSellerPricePfos === null) return json({ ok: false, error: "Enter a positive integer PFOs sale price." }, 400);
  if (creatorShareBps === null) return json({ ok: false, error: "Creator share must be a whole percentage from 0 to 100." }, 400);
  if (!MARKETPLACE_BILLING_PERIODS.includes(billingPeriod as any)) return json({ ok: false, error: "Choose a supported rental period." }, 400);
  if (!MARKETPLACE_LICENSES.includes(license as any)) return json({ ok: false, error: "The licence is invalid." }, 400);
  if (!manifest) return json({ ok: false, error: "The capability definition is invalid or requests unsupported execution." }, 400);
  const { data: owned, error: ownershipError } = await admin.from("user_agents")
    .select("id,status").eq("id", agentId).eq("owner_pi_uid", uid).maybeSingle();
  if (ownershipError) return json({ ok: false, error: "Agent ownership could not be verified." }, 503);
  if (!owned || owned.status !== "active") return json({ ok: false, error: "This agent is not owned by this Pioneer or is inactive." }, 403);
  if (saleEnabled) {
    const { data: asset, error: assetError } = await admin.from("creator_asset_ownership")
      .select("id,status").eq("agent_id", agentId).eq("owner_pi_uid", uid).maybeSingle();
    if (assetError) return json({ ok: false, error: "The permanent-transfer ownership record could not be checked." }, 503);
    if (!asset || asset.status !== "declared") {
      return json({ ok: false, error: "Register this agent in Creator Rights before offering it for permanent sale." }, 409);
    }
    const { data: transferConsent, error: consentError } = await admin.from("creator_asset_permissions")
      .select("status").eq("asset_id", asset.id).eq("owner_pi_uid", uid)
      .eq("scope", "permanent_transfer").maybeSingle();
    if (consentError) return json({ ok: false, error: "The permanent-transfer consent could not be checked." }, 503);
    if (transferConsent?.status !== "granted") {
      return json({ ok: false, error: "Grant the explicit permanent-transfer permission in Creator Rights before enabling sale." }, 403);
    }
  }
  const { data, error } = await admin.rpc("publish_agent_marketplace_listing_with_pricing", {
    p_owner_pi_uid: uid, p_agent_id: agentId, p_public_title: title, p_public_summary: summary,
    p_category: category, p_capability_manifest: manifest, p_billing_period: billingPeriod,
    p_license_code: license, p_creator_label: cleanText(username, 60) || "Pi Pioneer",
    p_pricing_mode: pricingMode, p_seller_price_pfos: sellerPricePfos,
    p_creator_share_bps: creatorShareBps,
    p_sale_enabled: saleEnabled,
    p_sale_pricing_mode: salePricingMode,
    p_sale_seller_price_pfos: saleSellerPricePfos,
  });
  if (error || !data) {
    const code = String(error?.message || "");
    if (code.includes("AGENT_NOT_OWNED_OR_NOT_MARKETPLACE_ELIGIBLE")) return json({ ok: false, error: "This agent is not eligible for marketplace publication." }, 409);
    if (code.includes("UNSUPPORTED_") || code.includes("INVALID_CAPABILITY")) return json({ ok: false, error: "The capability list includes an unsupported permission." }, 400);
    if (code.includes("INVALID_MARKETPLACE_PRICING") || code.includes("INVALID_SALE_PRICING")) return json({ ok: false, error: "The pricing configuration is invalid." }, 400);
    if (code.includes("CREATOR_HAS_NOT_ENABLED_PERMANENT_TRANSFER")) return json({ ok: false, error: "Grant permanent-transfer permission in Creator Rights before listing for sale." }, 403);
    return json({ ok: false, error: "The listing could not be published. Verify that the fair PFO pricing migration is deployed." }, 503);
  }
  const { data: pricing } = await admin.rpc("refresh_agent_marketplace_reference_price", { p_listing_id: data });
  const { data: salePricing } = saleEnabled
    ? await admin.rpc("refresh_agent_marketplace_sale_price", { p_listing_id: data })
    : { data: null };
  return json({ ok: true, listingId: data, pricing: pricing ?? null, salePricing: salePricing ?? null,
    notice: "Published with server-calculated PFO pricing. Rental and sale seller prices are automatically capped at 115% of their current system reference." });
}

async function marketplaceRentPreview(admin: any, uid: string, body: Record<string, unknown>) {
  const listingId = cleanText(body.listingId, 64);
  const idempotencyKey = cleanText(body.idempotencyKey, 64);
  if (!isUuid(listingId) || !isUuid(idempotencyKey)) return json({ ok: false, error: "A valid listing and request identity are required." }, 400);
  const { data, error } = await admin.rpc("create_agent_rental_preview", {
    p_renter_pi_uid: uid, p_listing_id: listingId, p_idempotency_key: idempotencyKey,
  });
  if (error || !data) {
    const code = String(error?.message || "");
    if (code.includes("CREATOR_CANNOT_RENT_OWN_LISTING")) return json({ ok: false, error: "Creators cannot rent their own listings." }, 409);
    if (code.includes("CREATOR_HAS_NOT_ENABLED_THIRD_PARTY_RENTAL")) return json({ ok: false, error: "The creator must explicitly enable third-party rental in Creator Rights before this listing can be rented." }, 403);
    if (code.includes("IDEMPOTENCY_KEY_REUSED")) return json({ ok: false, error: "This request identifier was already used for a different listing." }, 409);
    if (code.includes("LISTING_NOT_AVAILABLE")) return json({ ok: false, error: "This listing is no longer available." }, 404);
    return json({ ok: false, error: "The rental preview could not be created." }, 503);
  }
  const { data: intent, error: intentError } = await admin.from("agent_rental_intents")
    .select("id,listing_id,version_number,status,payment_state,entitlement_granted,created_at")
    .eq("id", data).eq("renter_pi_uid", uid).single();
  if (intentError || !intent) return json({ ok: false, error: "The preview receipt could not be loaded." }, 503);
  return json({ ok: true, intent: {
    id: intent.id, listingId: intent.listing_id, version: intent.version_number,
    status: intent.status, paymentState: intent.payment_state,
    entitlementGranted: intent.entitlement_granted, createdAt: intent.created_at,
  }, notice: "Preview only. No wallet prompt, payment, source transfer, or entitlement was started." });
}



async function microEconomyWallet(admin: any, uid: string) {
  const { data, error } = await admin.rpc("get_pi_economy_wallet_summary", { p_pi_uid: uid });
  if (error || !data) return json({ ok: false, error: "The Pi UID micro-economy ledger is not deployed yet." }, 503);
  return json({
    ok: true,
    wallet: data,
    marketplaceSettlementEnabled: isPfoMarketplaceSettlementEnabled(Deno.env.get("PFO_MARKETPLACE_SETTLEMENT_ENABLED")),
  });
}

async function marketplaceMyRentals(admin: any, uid: string) {
  const { data: rows, error } = await admin.from("agent_marketplace_rental_entitlements")
    .select("id,listing_id,agent_id,listing_version,billing_period,license_code,runs_remaining,price_pfos,expires_at,created_at")
    .eq("renter_pi_uid", uid)
    .eq("status", "active")
    .order("created_at", { ascending: false })
    .limit(50);
  if (error) return json({ ok: false, error: "Your active PFO rentals could not be loaded." }, 503);

  const now = Date.now();
  const active = (rows || []).filter((row: any) =>
    (!row.expires_at || Date.parse(row.expires_at) > now) &&
    (row.runs_remaining === null || Number(row.runs_remaining) > 0)
  );
  const listingIds = [...new Set(active.map((row: any) => row.listing_id))];
  const [listingsResult, ledgerResult] = await Promise.all([
    listingIds.length
      ? admin.from("agent_marketplace_listings")
          .select("id,public_title,listing_status")
          .in("id", listingIds)
      : { data: [], error: null },
    listingIds.length
      ? admin.from("pi_economy_ledger")
          .select("listing_id,metadata")
          .eq("pi_uid", uid)
          .eq("action_type", "marketplace_rental")
          .in("listing_id", listingIds)
      : { data: [], error: null },
  ]);
  if (listingsResult.error || ledgerResult.error) return json({ ok: false, error: "Rental listing or settlement details could not be loaded." }, 503);
  const listingById = new Map<string, any>((listingsResult.data || []).map((row: any) => [row.id, row]));
  const settlementByEntitlement = new Map<string, any>(
    (ledgerResult.data || [])
      .filter((row: any) => typeof row.metadata?.entitlement_id === "string")
      .map((row: any) => [row.metadata.entitlement_id, row.metadata])
  );

  return json({
    ok: true,
    rentals: active.filter((row: any) => listingById.get(row.listing_id)?.listing_status === "published")
      .map((row: any) => {
        const settlement = settlementByEntitlement.get(row.id) || {};
        return {
          id: row.id,
          entitlement_id: row.id,
          listing_id: row.listing_id,
          agent_id: row.agent_id,
          title: listingById.get(row.listing_id)?.public_title || "Rented read-only agent",
          billing_period: row.billing_period,
          license: row.license_code,
          runs_remaining: row.runs_remaining,
          charged_pfos: String(row.price_pfos),
          creator_pfo_earnings: settlement.creator_pfo_earnings || null,
          platform_fee_pfo: settlement.platform_fee_pfo || null,
          expires_at: row.expires_at,
          listing_version: row.listing_version,
          created_at: row.created_at,
        };
      }),
  });
}

async function marketplaceMyRentalPreviews(admin: any, uid: string) {
  const { data: rows, error } = await admin.from("agent_rental_intents")
    .select("id,listing_id,version_number,status,payment_state,entitlement_granted,created_at")
    .eq("renter_pi_uid", uid)
    .eq("status", "preview_only")
    .order("created_at", { ascending: false })
    .limit(50);
  if (error) return json({ ok: false, error: "Your saved rental previews could not be loaded." }, 503);

  const listingIds = [...new Set((rows || []).map((row: any) => row.listing_id))];
  const { data: listings, error: listingsError } = listingIds.length
    ? await admin.from("agent_marketplace_listings")
        .select("id,public_title,listing_status")
        .in("id", listingIds)
    : { data: [], error: null };
  if (listingsError) return json({ ok: false, error: "Rental preview listing details could not be loaded." }, 503);
  const listingById = new Map<string, any>((listings || []).map((row: any) => [row.id, row]));

  return json({
    ok: true,
    previews: (rows || []).map((row: any) => ({
      id: row.id,
      listingId: row.listing_id,
      title: listingById.get(row.listing_id)?.public_title || "Agent listing",
      listingStatus: listingById.get(row.listing_id)?.listing_status || "unavailable",
      version: row.version_number,
      status: row.status,
      paymentState: row.payment_state,
      entitlementGranted: row.entitlement_granted,
      createdAt: row.created_at,
    })),
  });
}

async function marketplaceRentPfos(admin: any, uid: string, body: Record<string, unknown>) {
  if (!isPfoMarketplaceSettlementEnabled(Deno.env.get("PFO_MARKETPLACE_SETTLEMENT_ENABLED"))) {
    return json({
      ok: false,
      code: "PFO_MARKETPLACE_SETTLEMENT_DISABLED",
      error: "PFO marketplace rental settlement is disabled pending independent funding, reconciliation, and release approval. No PFO balance was debited.",
    }, 503);
  }
  const listingId = cleanText(body.listingId, 64);
  const idempotencyKey = cleanText(body.idempotencyKey, 64);
  if (!isUuid(listingId) || !isUuid(idempotencyKey)) {
    return json({ ok: false, error: "A valid listing and rental request identity are required." }, 400);
  }
  const { data, error } = await admin.rpc("process_marketplace_rental", {
    p_renter_pi_uid: uid,
    p_listing_id: listingId,
    p_idempotency_key: idempotencyKey,
  });
  if (error || !data) {
    const code = String(error?.message || "");
    if (code.includes("INSUFFICIENT_PFOS")) return json({ ok: false, error: "Your PFO balance is insufficient for this rental." }, 409);
    if (code.includes("CREATOR_CANNOT_RENT_OWN_LISTING")) return json({ ok: false, error: "Creators cannot rent their own listings." }, 409);
    if (code.includes("IDEMPOTENCY_KEY_REUSED")) return json({ ok: false, error: "This rental request key was already used." }, 409);
    if (code.includes("SELLER_PRICE_EXCEEDS_15_PERCENT_CAP")) return json({ ok: false, error: "The seller price is above the current 15% limit. The owner must reprice the listing." }, 409);
    if (code.includes("LISTING_NOT_AVAILABLE")) return json({ ok: false, error: "This listing has no current PFO price." }, 404);
    return json({ ok: false, error: "PFO rental settlement is unavailable. No Pi payment was attempted." }, 503);
  }
  const wallet = await admin.rpc("get_pi_economy_wallet_summary", { p_pi_uid: uid });
  return json({ ok: true, settlement: data, wallet: wallet.data ?? null,
    notice: "Buyer PFOs were burned in the internal ledger. Creator value is credited as PFO accounting earnings at 10,000 PFOs per PFO; no blockchain token was minted and no Pi was transferred." });
}

async function marketplaceBuyPfos(admin: any, uid: string, username: string | null, body: Record<string, unknown>) {
  if (!isPfoMarketplaceSettlementEnabled(Deno.env.get("PFO_MARKETPLACE_SETTLEMENT_ENABLED"))) {
    return json({
      ok: false,
      code: "PFO_MARKETPLACE_SETTLEMENT_DISABLED",
      error: "PFO marketplace sale settlement is disabled pending independent funding, reconciliation, and release approval. No PFO balance was debited and no ownership was transferred.",
    }, 503);
  }
  const listingId = cleanText(body.listingId, 64);
  const idempotencyKey = cleanText(body.idempotencyKey, 64);
  if (!isUuid(listingId) || !isUuid(idempotencyKey)) {
    return json({ ok: false, error: "A valid listing and purchase request identity are required." }, 400);
  }
  const { data, error } = await admin.rpc("process_marketplace_sale", {
    p_buyer_pi_uid: uid,
    p_buyer_label: cleanText(username, 60) || "Pi Pioneer",
    p_listing_id: listingId,
    p_idempotency_key: idempotencyKey,
  });
  if (error || !data) {
    const code = String(error?.message || "");
    if (code.includes("INSUFFICIENT_PFOS")) return json({ ok: false, error: "Your PFO balance is insufficient for this purchase. PFO top-up is not enabled." }, 409);
    if (code.includes("CANNOT_BUY_OWN_AGENT")) return json({ ok: false, error: "You already own this agent." }, 409);
    if (code.includes("ACTIVE_RENTALS_BLOCK_SALE")) return json({ ok: false, error: "This agent has active rentals. The seller can complete the sale after every existing rental expires or is consumed." }, 409);
    if (code.includes("PERMANENT_TRANSFER_CONSENT_REQUIRED")) return json({ ok: false, error: "The seller's permanent-transfer consent is no longer active." }, 409);
    if (code.includes("IDEMPOTENCY_KEY_REUSED")) return json({ ok: false, error: "This purchase request key was already used." }, 409);
    if (code.includes("SALE_NOT_ENABLED") || code.includes("SALE_LISTING_NOT_AVAILABLE")) return json({ ok: false, error: "This listing is not currently available for permanent PFO purchase." }, 404);
    return json({ ok: false, error: "PFO purchase settlement is unavailable. No Pi payment was attempted and no ownership was transferred." }, 503);
  }
  const wallet = await admin.rpc("get_pi_economy_wallet_summary", { p_pi_uid: uid });
  return json({
    ok: true, sale: data, wallet: wallet.data ?? null,
    notice: "PFO points were burned, seller value was credited as internal PFO accounting earnings, and the saved-agent ownership record was transferred. No Pi transfer or on-chain token mint occurred."
  });
}

async function createHermesPairingCode(admin: any, uid: string) {
  const bytes = crypto.getRandomValues(new Uint8Array(32));
  const pairingCode = btoa(String.fromCharCode(...bytes)).replaceAll("+", "-").replaceAll("/", "_").replace(/=+$/, "");
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(pairingCode));
  const codeHash = Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, "0")).join("");
  const expiresAt = new Date(Date.now() + 30 * 60 * 1000).toISOString();
  const { data, error } = await admin.rpc("create_hermes_device_pairing_code", { p_owner_pi_uid: uid, p_code_hash: codeHash, p_expires_at: expiresAt });
  if (error) {
    if (String(error.message || "").includes("HERMES_DEVICE_LIMIT_REACHED")) return json({ ok: false, error: "This account already has the maximum of three active Hermes devices." }, 409);
    return json({ ok: false, error: "A secure Hermes pairing code could not be created." }, 503);
  }
  if (!data || data.ok !== true) return json({ ok: false, error: "Hermes pairing is unavailable." }, 503);
  return json({ ok: true, pairingCode, expiresAt, notice: "One-time pairing code. Enter it only in local SoloHost settings." });
}
async function revokeHermesDevice(admin: any, uid: string, body: Record<string, unknown>) {
  const deviceId = cleanText(body.deviceId, 64);
  if (!isUuid(deviceId)) return json({ ok: false, error: "Choose a valid Hermes device." }, 400);
  const { data, error } = await admin.rpc("revoke_hermes_runtime_device", { p_owner_pi_uid: uid, p_device_id: deviceId });
  if (error) return json({ ok: false, error: "The Hermes device could not be revoked." }, 503);
  if (!data || data.ok !== true) return json({ ok: false, error: "The device was not found for this account." }, 404);
  return json({ ok: true, deviceId, status: "revoked" });
}
async function hermesRewardsStatus(admin: any, uid: string) {
  const [policyResult, receiptsResult, ledgerResult, entitlementResult, devicesResult] = await Promise.all([
    admin.from("hermes_reward_policy")
      .select("program_enabled,pfo_per_compute_unit,max_receipts_per_device_daily,max_compute_units_per_device_daily,minimum_tasks_for_three_months,subscription_months")
      .eq("id", true).maybeSingle(),
    admin.from("hermes_runtime_receipts")
      .select("id,event_type,compute_units,reward_state,created_at")
      .eq("owner_pi_uid", uid).order("created_at", { ascending: false }).limit(1000),
    admin.from("hermes_reward_ledger")
      .select("receipt_id,pfo_awarded,award_state")
      .eq("owner_pi_uid", uid).order("created_at", { ascending: false }).limit(1000),
    admin.from("hermes_subscription_entitlements")
      .select("id,starts_at,expires_at,status")
      .eq("owner_pi_uid", uid).order("created_at", { ascending: false }).limit(10),
    admin.from("hermes_runtime_devices").select("id,device_label,status,last_seen_at,created_at")
      .eq("owner_pi_uid", uid).order("created_at", { ascending: false }).limit(10),
  ]);
  if (policyResult.error || receiptsResult.error || ledgerResult.error || entitlementResult.error || devicesResult.error || !policyResult.data) {
    return json({ ok: false, error: "Hermes reward progress is not available." }, 503);
  }
  const receipts = receiptsResult.data || [];
  const ledger = ledgerResult.data || [];
  const awarded = new Map<string, any>(ledger.filter((row: any) => row.award_state === "awarded").map((row: any) => [row.receipt_id, row]));
  const awardedIds = [...awarded.keys()];
  const attestationsResult = awardedIds.length
    ? await admin.from("hermes_runtime_attestations")
        .select("receipt_id,task_reference,task_verified,verification_status")
        .in("receipt_id", awardedIds)
    : { data: [], error: null };
  if (attestationsResult.error) return json({ ok: false, error: "Hermes attestation progress is not available." }, 503);
  const completedReceiptIds = new Set(receipts
    .filter((row: any) => row.event_type === "task_completed" && awarded.has(row.id))
    .map((row: any) => row.id));
  const verifiedTaskReferences = new Set((attestationsResult.data || [])
    .filter((row: any) => row.verification_status === "verified"
      && row.task_verified === true
      && completedReceiptIds.has(row.receipt_id)
      && typeof row.task_reference === "string")
    .map((row: any) => row.task_reference));
  const taskCount = verifiedTaskReferences.size;
  const totalAwarded = ledger.filter((row: any) => row.award_state === "awarded")
    .reduce((total: bigint, row: any) => total + BigInt(String(row.pfo_awarded || "0")), 0n);
  const now = Date.now();
  const active = (entitlementResult.data || []).find((row: any) =>
    row.status === "active" && Date.parse(row.expires_at) > now
  ) || null;
  return json({
    ok: true,
    policy: {
      enabled: policyResult.data.program_enabled === true,
      pfoPerVerifiedComputeUnit: policyResult.data.pfo_per_compute_unit === null ? null : String(policyResult.data.pfo_per_compute_unit),
      dailyReceiptLimitPerDevice: policyResult.data.max_receipts_per_device_daily,
      dailyComputeUnitLimitPerDevice: policyResult.data.max_compute_units_per_device_daily,
      verifiedTasksForThreeMonths: policyResult.data.minimum_tasks_for_three_months,
      subscriptionMonths: policyResult.data.subscription_months,
      externalAttestationRequired: true,
    },
    devices: devicesResult.data || [],
    progress: {
      receipts: receipts.length,
      verifiedCompletedTasks: taskCount,
      pfoAwarded: totalAwarded.toString(),
      remainingTasksForSubscription: policyResult.data.minimum_tasks_for_three_months === null
        ? null : Math.max(0, policyResult.data.minimum_tasks_for_three_months - taskCount),
      activeSubscription: active ? { startsAt: active.starts_at, expiresAt: active.expires_at } : null,
    },
    notice: "Device signatures alone do not qualify for rewards. PFOs are credited only after independent runtime attestation and an enabled policy."
  });
}

async function listCreatorAssets(admin: any, uid: string) {
  const { data: rows, error } = await admin.from("creator_asset_ownership")
    .select("id,agent_id,fingerprint_sha256,attestation_version,status,attested_at")
    .eq("owner_pi_uid", uid)
    .order("created_at", { ascending: false })
    .limit(50);
  if (error) return json({ ok: false, error: "Your private ownership records could not be loaded." }, 503);

  const assetIds = (rows || []).map((row: any) => row.id);
  const agentIds = (rows || []).map((row: any) => row.agent_id);
  const [permissionsResult, agentsResult, activityResult] = await Promise.all([
    assetIds.length
      ? admin.from("creator_asset_permissions")
          .select("asset_id,scope,status,consent_version,granted_at,revoked_at")
          .eq("owner_pi_uid", uid).in("asset_id", assetIds)
      : { data: [], error: null },
    agentIds.length
      ? admin.from("user_agents").select("id,name,template_key")
          .eq("owner_pi_uid", uid).in("id", agentIds)
      : { data: [], error: null },
    assetIds.length
      ? admin.from("creator_asset_audit")
          .select("id,asset_id,event_type,scope,details,created_at")
          .eq("owner_pi_uid", uid).in("asset_id", assetIds)
          .order("created_at", { ascending: false }).limit(200)
      : { data: [], error: null },
  ]);
  if (permissionsResult.error || agentsResult.error || activityResult.error) {
    return json({ ok: false, error: "Your ownership records and activity could not be loaded." }, 503);
  }

  const byAgent = new Map<string, any>((agentsResult.data || []).map((agent: any) => [agent.id, agent]));
  const byAsset = new Map<string, any[]>();
  for (const permission of permissionsResult.data || []) {
    const current = byAsset.get(permission.asset_id) || [];
    current.push({
      scope: permission.scope,
      status: permission.status,
      consentVersion: permission.consent_version,
      grantedAt: permission.granted_at,
      revokedAt: permission.revoked_at,
    });
    byAsset.set(permission.asset_id, current);
  }

  const activityByAsset = new Map<string, any[]>();
  for (const event of activityResult.data || []) {
    const current = activityByAsset.get(event.asset_id) || [];
    current.push({
      id: event.id,
      eventType: event.event_type,
      scope: event.scope,
      reason: typeof event.details?.reason === "string" ? event.details.reason : null,
      createdAt: event.created_at,
    });
    activityByAsset.set(event.asset_id, current);
  }

  return json({
    ok: true,
    assets: (rows || []).flatMap((row: any) => {
      const agent = byAgent.get(row.agent_id);
      if (!agent) return [];
      return [{
        id: row.id,
        agentId: row.agent_id,
        agentName: agent.name,
        templateKey: agent.template_key,
        fingerprintSha256: row.fingerprint_sha256,
        attestationVersion: row.attestation_version,
        status: row.status,
        attestedAt: row.attested_at,
        permissions: byAsset.get(row.id) || [],
        activity: activityByAsset.get(row.id) || [],
      }];
    }),
  });
}

async function registerCreatorAsset(admin: any, uid: string, body: Record<string, unknown>) {
  const agentId = cleanText(body.agentId, 64);
  if (!isUuid(agentId)) return json({ ok: false, error: "Choose one of your saved agents." }, 400);

  const { data: agent, error: agentError } = await admin.from("user_agents")
    .select("id,template_key,name,mission,status")
    .eq("id", agentId).eq("owner_pi_uid", uid).maybeSingle();
  if (agentError) return json({ ok: false, error: "Agent ownership could not be verified." }, 503);
  if (!agent || agent.status !== "active") {
    return json({ ok: false, error: "This saved agent is not owned by this Pioneer or is inactive." }, 403);
  }

  const fingerprint = await hashCreatorAgentFingerprint(agent);
  const { data, error } = await admin.rpc("register_creator_asset_ownership", {
    p_owner_pi_uid: uid,
    p_agent_id: agentId,
    p_fingerprint_sha256: fingerprint,
  });
  if (error || !data) {
    const code = String(error?.message || "");
    if (code.includes("ASSET_NOT_OWNED")) return json({ ok: false, error: "The ownership record does not match this Pioneer." }, 403);
    return json({ ok: false, error: "The ownership declaration could not be recorded." }, 503);
  }
  return json({
    ok: true,
    assetId: data,
    fingerprintSha256: fingerprint,
    notice: "Ownership declaration recorded. This is not independent legal proof of authorship.",
  });
}

async function setCreatorAssetPermission(admin: any, uid: string, body: Record<string, unknown>) {
  const assetId = cleanText(body.assetId, 64);
  const scope = cleanText(body.scope, 40);
  if (!isUuid(assetId) || !isCreatorAssetPermissionScope(scope) || typeof body.granted !== "boolean") {
    return json({ ok: false, error: "Choose a valid asset, permission scope, and explicit grant or revoke action." }, 400);
  }

  const { data, error } = await admin.rpc("set_creator_asset_permission", {
    p_owner_pi_uid: uid,
    p_asset_id: assetId,
    p_scope: scope,
    p_granted: body.granted,
    p_consent_version: 1,
  });
  if (error) {
    const code = String(error.message || "");
    if (code.includes("ASSET_NOT_OWNED")) return json({ ok: false, error: "This ownership record does not belong to this Pioneer." }, 403);
    if (code.includes("ASSET_NOT_ACTIVE")) return json({ ok: false, error: "Withdrawn or disputed assets cannot receive new permissions." }, 409);
    return json({ ok: false, error: "The permission change could not be recorded." }, 503);
  }
  return json({
    ok: true,
    changed: data === true,
    notice: body.granted ? "Permission grant recorded." : "Permission revocation recorded when a grant existed.",
  });
}

async function withdrawCreatorAssetOwnership(admin: any, uid: string, body: Record<string, unknown>) {
  const assetId = cleanText(body.assetId, 64);
  if (!isUuid(assetId)) return json({ ok: false, error: "Choose one of your registered assets." }, 400);

  const { data, error } = await admin.rpc("withdraw_creator_asset_ownership", {
    p_owner_pi_uid: uid,
    p_asset_id: assetId,
  });
  if (error) {
    const code = String(error.message || "");
    if (code.includes("ASSET_NOT_OWNED")) return json({ ok: false, error: "This ownership record does not belong to this Pioneer." }, 403);
    return json({ ok: false, error: "The ownership declaration could not be withdrawn." }, 503);
  }
  return json({
    ok: true,
    changed: data === true,
    notice: "Ownership declaration withdrawn. All active purpose-specific permissions have been revoked.",
  });
}

async function checkPremiumEntitlement(admin: any, uid: string) {
  const now = new Date().toISOString();
  const [paidResult, hermesResult] = await Promise.all([
    admin.from("pi_subscription_entitlements")
      .select("plan_key,status,expires_at")
      .eq("owner_pi_uid", uid)
      .eq("plan_key", "monthly-30d")
      .eq("status", "active")
      .gt("expires_at", now)
      .order("expires_at", { ascending: false })
      .limit(1)
      .maybeSingle(),
    admin.from("hermes_subscription_entitlements")
      .select("source,status,expires_at")
      .eq("owner_pi_uid", uid)
      .eq("source", "hermes_verified_runtime")
      .eq("status", "active")
      .gt("expires_at", now)
      .order("expires_at", { ascending: false })
      .limit(1)
      .maybeSingle(),
  ]);

  return resolvePremiumEntitlement({
    paidResult: { ok: !paidResult.error, row: paidResult.data },
    hermesResult: { ok: !hermesResult.error, row: hermesResult.data },
  });
}

Deno.serve(async (request: Request) => {
  if (request.method === "OPTIONS") return new Response(null, { status: 204, headers: CORS_HEADERS });
  if (request.method !== "POST") return json({ ok: false, error: "Method not allowed." }, 405);

  const authHeader = request.headers.get("authorization") || "";
  const tokenMatch = authHeader.match(/^Bearer\s+(.+)$/i);
  if (!tokenMatch) return json({ ok: false, error: "Sign in with Pi Browser to use your private workbench." }, 401);

  const declaredLength = Number(request.headers.get("content-length") || "0");
  if (declaredLength > MAX_BODY_BYTES) return json({ ok: false, error: "Request is too large." }, 413);
  const rawBody = await request.text();
  if (new TextEncoder().encode(rawBody).length > MAX_BODY_BYTES) return json({ ok: false, error: "Request is too large." }, 413);

  let body: Record<string, unknown>;
  try {
    const parsed = JSON.parse(rawBody);
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) throw new Error("invalid_body");
    body = parsed as Record<string, unknown>;
  } catch {
    return json({ ok: false, error: "Invalid request body." }, 400);
  }

  const user = await verifyPiToken(tokenMatch[1].trim());
  if (!user) return json({ ok: false, error: "Pi could not verify this session. Sign in again from the registered Mainnet app." }, 401);

  const admin = getAdminClient();
  if (!admin) return json({ ok: false, error: "The secure workbench service is not configured. No action was taken." }, 503);

  try {
  const premiumAccess = await checkPremiumEntitlement(admin, user.uid);
  if (premiumAccess.status === "ledger_unavailable") {
    return json({
      ok: false,
      error: "The private Premium entitlement ledgers are temporarily unavailable. Workbench access is locked; no action was taken.",
      code: "ENTITLEMENT_LEDGER_UNAVAILABLE",
    }, 503);
  }
  if (!premiumAccess.active) {
    return json({
      ok: false,
      error: "An active 30-day Premium entitlement or verified Hermes access is required for the Mainnet workbench.",
      code: "SUBSCRIPTION_REQUIRED",
    }, 402);
  }

    const action = cleanText(body.action, 40);
    switch (action) {
      case "bootstrap":
        return await bootstrap(admin, user.uid, user.username);
      case "create_agent":
        return await createAgent(admin, user.uid, body);
      case "run_agent":
        return await runAgent(admin, user.uid, body);
      case "create_proposal":
        return await createProposal(admin, user.uid, body);
      case "vote":
        return await castVote(admin, user.uid, body);
      case "subscription_preview":
        return await createSubscriptionPreview(admin, user.uid, body);
      case "catalog_install_draft":
        return await installCatalogDraft(admin, user.uid, body);
      case "marketplace_browse":
        return await marketplaceBrowse(admin);
      case "marketplace_my_listings":
        return await marketplaceMyListings(admin, user.uid);
      case "marketplace_publish":
        return await marketplacePublish(admin, user.uid, user.username, body);
      case "marketplace_rent_preview":
        return await marketplaceRentPreview(admin, user.uid, body);
      case "micro_economy_wallet":
        return await microEconomyWallet(admin, user.uid);
      case "hermes_rewards_status":
        return await hermesRewardsStatus(admin, user.uid);
      case "hermes_pairing_code_create":
        return await createHermesPairingCode(admin, user.uid);
      case "hermes_device_revoke":
        return await revokeHermesDevice(admin, user.uid, body);
      case "marketplace_rent_pfos":
        return await marketplaceRentPfos(admin, user.uid, body);
      case "marketplace_buy_pfos":
        return await marketplaceBuyPfos(admin, user.uid, user.username, body);
      case "marketplace_my_rentals":
        return await marketplaceMyRentals(admin, user.uid);
      case "marketplace_my_rental_previews":
        return await marketplaceMyRentalPreviews(admin, user.uid);
      case "creator_assets_list":
        return await listCreatorAssets(admin, user.uid);
      case "creator_asset_register":
        return await registerCreatorAsset(admin, user.uid, body);
      case "creator_asset_permission_set":
        return await setCreatorAssetPermission(admin, user.uid, body);
      case "creator_asset_withdraw":
        return await withdrawCreatorAssetOwnership(admin, user.uid, body);
      default:
        return json({ ok: false, error: "Unsupported workbench action." }, 400);
    }
  } catch (error) {
    const code = error instanceof Error ? error.message : "unknown";
    console.error("agent-workbench request failed", { code });
    return json({ ok: false, error: "The workbench could not complete this request. No external action was performed." }, 503);
  }
});
