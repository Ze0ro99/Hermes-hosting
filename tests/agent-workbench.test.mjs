import assert from "node:assert/strict";
import test from "node:test";
import { buildAgentRunSummary, isMainnetReadOnlyAgentTemplate } from "../supabase/functions/agent-workbench/workbench.mjs";

const observedAt = "2026-11-25T14:30:00.000Z";

test("Mainnet only permits explicitly enabled read-only prototype templates without external credentials", () => {
  assert.equal(isMainnetReadOnlyAgentTemplate({
    mainnet_enabled: true,
    capability_level: "prototype",
    requires_external_credentials: false,
  }), true);
  assert.equal(isMainnetReadOnlyAgentTemplate({
    mainnet_enabled: false,
    capability_level: "prototype",
    requires_external_credentials: false,
  }), false);
  assert.equal(isMainnetReadOnlyAgentTemplate({
    mainnet_enabled: true,
    capability_level: "planned",
    requires_external_credentials: false,
  }), false);
  assert.equal(isMainnetReadOnlyAgentTemplate({
    mainnet_enabled: true,
    capability_level: "prototype",
    requires_external_credentials: true,
  }), false);
});

test("empty cyber feed is unavailable and never claims an all-clear", () => {
  const result = buildAgentRunSummary("cyber-threat-watch", {
    sources: [{ source_key: "gdelt-doc", enabled: true, display_name: "GDELT", source_type: "news" }],
    news: [],
  }, { observedAt, locale: "en" });

  assert.equal(result.status, "unavailable");
  assert.match(result.summary, /not clear or safe/i);
  assert.equal(result.riskScore, null);
  assert.equal(result.externalActionsExecuted, 0);
  assert.equal(result.transactionsSubmitted, 0);
});

test("hazard findings keep source URLs and are explicitly partial", () => {
  const result = buildAgentRunSummary("global-disaster-watch", {
    sources: [{ source_key: "usgs-earthquakes", enabled: true, display_name: "USGS", source_type: "hazard", last_success_at: observedAt }],
    hazards: [{
      title: "Test earthquake",
      hazard_type: "earthquake",
      location_label: "Test location",
      severity_label: "M4.5",
      source_url: "https://earthquake.usgs.gov/example",
      occurred_at: observedAt,
    }],
  }, { observedAt, locale: "en" });

  assert.equal(result.status, "partial");
  assert.equal(result.coverage.recordsReviewed, 1);
  assert.equal(result.findings[0].sourceUrl, "https://earthquake.usgs.gov/example");
  assert.equal(result.riskScore, null);
});

test("market agent does not fabricate prices or forecasts when connectors are missing", () => {
  const result = buildAgentRunSummary("market-risk-monitor", {
    sources: [],
    news: [],
  }, { observedAt, locale: "en" });

  assert.equal(result.status, "unavailable");
  assert.equal(result.forecast, null);
  assert.equal(result.riskScore, null);
  assert.match(result.summary, /No price, return forecast/i);
});

test("Mainnet workbench does not expose a Testnet observer", () => {
  const result = buildAgentRunSummary("pi-testnet-observer", {
    sources: [],
    news: [],
  }, { observedAt, locale: "en" });

  assert.equal(result.status, "unavailable");
  assert.equal(result.transactionsSubmitted, 0);
  assert.equal(result.externalActionsExecuted, 0);
  assert.equal(result.entitlementsGranted, 0);
});


test("space/anomaly reports are not promoted into extraordinary claims", () => {
  const result = buildAgentRunSummary("space-anomaly-observer", {
    sources: [],
    news: [{
      title: "Unusual lights reported",
      category: "science",
      canonical_url: "https://example.org/report",
      source_domain: "example.org",
      evidence_class: "unverified",
      metadata: { source_key: "nasa-cneos-fireballs", event_kind: "atmospheric_fireball" },
    }],
  }, { observedAt, locale: "en" });

  assert.equal(result.status, "partial");
  assert.match(result.summary, /bolide observations|atmospheric fireball/i);
  assert.equal(result.findings[0].evidenceClass, "unverified");
});

test("untrusted URLs are omitted instead of rendered as links", () => {
  const result = buildAgentRunSummary("news-source-verifier", {
    sources: [],
    news: [{
      title: "Suspicious report",
      category: "cyber",
      canonical_url: "javascript:alert(1)",
      source_domain: "example.org",
    }],
  }, { observedAt, locale: "en" });

  assert.equal(result.status, "partial");
  assert.equal(result.findings[0].sourceUrl, null);
  assert.equal(result.externalActionsExecuted, 0);
});


test("cyber agent includes source-attributed CISA KEV records without claiming user assets are affected", () => {
  const result = buildAgentRunSummary("cyber-threat-watch", {
    sources: [
      { source_key: "gdelt-doc", enabled: true, display_name: "GDELT", source_type: "news", last_success_at: observedAt },
      { source_key: "cisa-kev", enabled: true, display_name: "CISA Known Exploited Vulnerabilities", source_type: "research", last_success_at: observedAt },
    ],
    news: [],
    cisaKev: {
      status: "ok",
      vulnerabilities: [{
        cve_id: "CVE-2026-103406",
        vendor_project: "Hewlett Packard Enterprise (HPE)",
        product: "Juniper Session Smart Conductor and Session Smart Router",
        vulnerability_name: "OS Command Injection Vulnerability",
        date_added: "2026-11-25",
        short_description: "An OS command injection vulnerability.",
        required_action: "Apply mitigations in accordance with vendor instructions.",
        due_date: "2026-11-28",
        known_ransomware_campaign_use: "Unknown",
        cwes: ["CWE-78"],
        source_url: "https://www.cisa.gov/known-exploited-vulnerabilities-catalog",
        observed_at: observedAt,
      }],
    },
  }, { observedAt, locale: "en" });

  assert.equal(result.status, "partial");
  assert.equal(result.coverage.recordsReviewed, 1);
  assert.ok(result.coverage.sources.some((source) => source.key === "cisa-kev"));
  assert.match(result.findings[0].title, /CVE-2026-103406/);
  assert.match(result.findings[0].detail, /Due 2026-11-28/);
  assert.equal(result.findings[0].evidenceClass, "cisa_kev_known_exploited");
  assert.equal(result.findings[0].sourceUrl, "https://www.cisa.gov/known-exploited-vulnerabilities-catalog");
  assert.ok(result.limits.some((item) => /does not prove your assets are affected/i.test(item)));
  assert.equal(result.externalActionsExecuted, 0);
  assert.equal(result.transactionsSubmitted, 0);
  assert.equal(result.entitlementsGranted, 0);
});



test("public health agent uses WHO DON records only and never offers diagnosis", () => {
  const result = buildAgentRunSummary("public-health-watch", {
    sources: [
      { source_key: "who-disease-outbreak-news", enabled: true, display_name: "WHO Disease Outbreak News", source_type: "news", last_success_at: observedAt },
      { source_key: "gdelt-doc", enabled: true, display_name: "GDELT", source_type: "news", last_success_at: observedAt },
    ],
    news: [
      { title: "WHO outbreak notice", category: "health", source_domain: "www.who.int", canonical_url: "https://www.who.int/emergencies/disease-outbreak-news/item/2026-DON1", metadata: { source_key: "who-disease-outbreak-news" }, evidence_class: "unverified", observed_at: observedAt },
      { title: "Unverified social post", category: "health", source_domain: "example.org", canonical_url: "https://example.org/post", metadata: { source_key: "gdelt-doc" }, evidence_class: "unverified", observed_at: observedAt },
    ],
  }, { observedAt, locale: "en" });

  assert.equal(result.status, "partial");
  assert.equal(result.coverage.recordsReviewed, 1);
  assert.deepEqual(result.coverage.expectedSources, ["who-disease-outbreak-news"]);
  assert.equal(result.findings.length, 1);
  assert.match(result.summary, /not a complete global outbreak census or a diagnosis/i);
  assert.ok(result.recommendations.some((item) => /Do not use this agent for diagnosis/i.test(item)));
  assert.equal(result.externalActionsExecuted, 0);
});

test("space agent reports source-attributed CNEOS coordinates without extraordinary claims", () => {
  const result = buildAgentRunSummary("space-anomaly-observer", {
    sources: [{ source_key: "nasa-cneos-fireballs", enabled: true, display_name: "NASA/JPL CNEOS", source_type: "research", last_success_at: observedAt }],
    news: [{
      title: "Atmospheric fireball observation — 2026-11-30",
      category: "science",
      source_domain: "cneos.jpl.nasa.gov",
      canonical_url: "https://cneos.jpl.nasa.gov/fireballs/",
      evidence_class: "unverified",
      observed_at: observedAt,
      metadata: {
        source_key: "nasa-cneos-fireballs",
        event_kind: "atmospheric_fireball",
        latitude: -12.3,
        longitude: -45.6,
        total_radiated_energy_1e10_j: 2.5,
        estimated_impact_energy_kt: 0.2,
      },
    }],
  }, { observedAt, locale: "ar" });

  assert.equal(result.status, "partial");
  assert.equal(result.coverage.recordsReviewed, 1);
  assert.deepEqual(result.findings[0].coordinates, { latitude: -12.3, longitude: -45.6 });
  assert.match(result.findings[0].detail, /Coordinates -12.3000, -45.6000/);
  assert.match(result.summary, /كرات نارية جوية/);
  assert.ok(result.limits.some((item) => /لا تثبت أصلًا خارج الأرض/.test(item)));
  assert.equal(result.riskScore, null);
  assert.equal(result.forecast, null);
});
