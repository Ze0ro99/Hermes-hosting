import assert from "node:assert/strict";
import test from "node:test";
import { buildAgentRunSummary } from "../supabase/functions/agent-workbench/workbench.mjs";

const observedAt = "2026-12-08T12:00:00.000Z";

test("financial distress watch reports qualitative headlines without bankruptcy score", () => {
  const result = buildAgentRunSummary("financial-distress-watch", {
    sources: [{ source_key: "gdelt-doc", enabled: true, display_name: "GDELT", source_type: "news", last_success_at: observedAt }],
    news: [
      { title: "Market stress report", category: "economy", canonical_url: "https://example.org/economy", source_domain: "example.org", evidence_class: "unverified", observed_at: observedAt },
      { title: "Energy price article", category: "energy", canonical_url: "https://example.org/energy", source_domain: "example.org", evidence_class: "unverified", observed_at: observedAt },
      { title: "Sports headline", category: "other", canonical_url: "https://example.org/sports", source_domain: "example.org", evidence_class: "unverified", observed_at: observedAt },
    ],
  }, { observedAt, locale: "en" });

  assert.equal(result.status, "partial");
  assert.equal(result.coverage.recordsReviewed, 2);
  assert.match(result.summary, /qualitative media watch signals/i);
  assert.equal(result.riskScore, null);
  assert.equal(result.forecast, null);
  assert.equal(result.transactionsSubmitted, 0);
  assert.equal(result.externalActionsExecuted, 0);
});

test("global news trend monitor counts retrieved categories but does not claim event prevalence", () => {
  const result = buildAgentRunSummary("global-news-trend-watch", {
    sources: [{ source_key: "gdelt-doc", enabled: true, display_name: "GDELT", source_type: "news" }],
    news: [
      { title: "A", category: "economy", canonical_url: "https://a.example", source_domain: "a.example", observed_at: observedAt },
      { title: "B", category: "economy", canonical_url: "https://b.example", source_domain: "b.example", observed_at: observedAt },
      { title: "C", category: "disasters", canonical_url: "https://c.example", source_domain: "c.example", observed_at: observedAt },
    ],
  }, { observedAt, locale: "ar" });

  assert.equal(result.status, "partial");
  assert.equal(result.coverage.recordsReviewed, 3);
  assert.equal(result.findings.length, 2);
  assert.match(result.summary, /لا معدل الأحداث الواقعية/);
  assert.equal(result.riskScore, null);
  assert.equal(result.forecast, null);
});

test("source freshness auditor distinguishes recorded recent and stale refreshes", () => {
  const result = buildAgentRunSummary("source-freshness-auditor", {
    sources: [
      { source_key: "gdelt-doc", enabled: true, display_name: "GDELT", source_type: "news", last_success_at: observedAt, coverage_note: "Discovery index" },
      { source_key: "usgs-earthquakes", enabled: true, display_name: "USGS", source_type: "hazard", last_success_at: "2026-12-06T00:00:00.000Z", coverage_note: "Earthquake feed" },
      { source_key: "nasa-eonet", enabled: true, display_name: "NASA EONET", source_type: "hazard", last_success_at: null, coverage_note: "Curated events" },
    ],
  }, { observedAt, locale: "en" });

  assert.equal(result.status, "partial");
  assert.equal(result.coverage.recordsReviewed, 3);
  assert.match(result.summary, /1 recently successful and 1 stale/i);
  assert.equal(result.findings[0].title, "GDELT — recent");
  assert.equal(result.findings[2].title, "NASA EONET — unknown");
  assert.equal(result.riskScore, null);
  assert.equal(result.forecast, null);
});
