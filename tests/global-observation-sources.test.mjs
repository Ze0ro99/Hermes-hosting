import test from "node:test";
import assert from "node:assert/strict";
import {
  normalizeWhoDiseaseOutbreakNews,
  toWhoDiseaseOutbreakPersistenceRows,
  normalizeNasaCneosFireballs,
  toNasaCneosPersistenceRows,
} from "../supabase/functions/news-refresh/workbench.mjs";

const now = "2026-12-03T05:00:00.000Z";

test("normalizes official WHO DON publication records and sorts newest first", () => {
  const rows = normalizeWhoDiseaseOutbreakNews({ value: [
    {
      DonId: "2026-DON626",
      Title: "MERS situation in Qatar",
      UrlName: "2026-DON626",
      PublicationDateAndTime: "2026-11-13T00:00:00Z",
      Summary: "<p>Two cases were confirmed by health authorities.</p>",
    },
    {
      DonId: "2026-DON627",
      Title: "A newer WHO report",
      UrlName: "2026-DON627",
      PublicationDateAndTime: "2026-12-02T12:00:00Z",
      Overview: "<p>Official report &amp; update.</p>",
    },
  ] }, now);

  assert.equal(rows.length, 2);
  assert.equal(rows[0].id, "who-don-2026-DON627");
  assert.equal(rows[0].category, "health");
  assert.equal(rows[0].url, "https://www.who.int/emergencies/disease-outbreak-news/item/2026-DON627");
  assert.equal(rows[0].summary, "Official report & update.");
  assert.equal(rows[0].metadata.source_key, "who-disease-outbreak-news");
  assert.equal(rows[0].metadata.clinical_use, "situational_awareness_only");
});

test("rejects invalid, future, stale, and unsafe WHO DON records", () => {
  const rows = normalizeWhoDiseaseOutbreakNews({ value: [
    { Title: "No slug", PublicationDateAndTime: "2026-12-02T00:00:00Z" },
    { Title: "Unsafe slug", UrlName: "../bad", PublicationDateAndTime: "2026-12-02T00:00:00Z" },
    { Title: "Future report", UrlName: "future", PublicationDateAndTime: "2026-12-05T00:00:00Z" },
    { Title: "Too old", UrlName: "old", PublicationDateAndTime: "2001-01-01T00:00:00Z" },
    { Title: "Invalid date", UrlName: "invalid", PublicationDateAndTime: "not-a-date" },
  ] }, now);

  assert.deepEqual(rows, []);
});

test("WHO persistence separates publisher time from ingestion time and stays unverified", () => {
  const [row] = toWhoDiseaseOutbreakPersistenceRows(normalizeWhoDiseaseOutbreakNews({ value: [{
    DonId: "2026-DON626",
    Title: "MERS situation in Qatar",
    UrlName: "2026-DON626",
    PublicationDateAndTime: "2026-11-13T00:00:00Z",
  }] }, now));

  assert.equal(row.published_at, "2026-11-13T00:00:00.000Z");
  assert.equal(row.observed_at, now);
  assert.equal(row.evidence_class, "unverified");
});

const fireballFields = ["date", "lat", "lat-dir", "lon", "lon-dir", "alt", "energy", "impact-e"];
const validCneosPayload = {
  signature: { version: "1.2", source: "NASA/JPL Fireball Data API" },
  count: 2,
  fields: fireballFields,
  data: [
    ["2026-11-30 21:12:09", "12.3", "S", "45.6", "W", "38.4", "2.5", "0.2"],
    ["2025-01-01 00:00:00", null, null, null, null, null, "3.4", "0.1"],
  ],
};

test("normalizes NASA CNEOS fireball data with signed coordinates and peak-brightness UTC", () => {
  const rows = normalizeNasaCneosFireballs(validCneosPayload, now, 365);
  assert.equal(rows.length, 1);
  assert.equal(rows[0].metadata.latitude, -12.3);
  assert.equal(rows[0].metadata.longitude, -45.6);
  assert.equal(rows[0].metadata.altitude_km, 38.4);
  assert.equal(rows[0].metadata.total_radiated_energy_1e10_j, 2.5);
  assert.equal(rows[0].metadata.estimated_impact_energy_kt, 0.2);
  assert.equal(rows[0].metadata.event_kind, "atmospheric_fireball");
  assert.match(rows[0].summary, /not a UAP determination/);
});

test("rejects unsupported CNEOS versions, invalid direction signs, future and expired rows", () => {
  assert.deepEqual(normalizeNasaCneosFireballs({
    ...validCneosPayload,
    signature: { version: "9.9", source: "NASA/JPL Fireball Data API" },
  }, now), []);
  const invalid = {
    ...validCneosPayload,
    data: [
      ["2026-11-30 21:12:09", "12.3", "X", "45.6", "W", "38.4", "2.5", "0.2"],
      ["2026-12-05 21:12:09", "12.3", "S", "45.6", "W", "38.4", "2.5", "0.2"],
      ["2010-11-30 21:12:09", "12.3", "S", "45.6", "W", "38.4", "2.5", "0.2"],
    ],
  };
  assert.deepEqual(normalizeNasaCneosFireballs(invalid, now, 365), []);
});

test("CNEOS persistence uses observation time and does not claim verification", () => {
  const [row] = toNasaCneosPersistenceRows(normalizeNasaCneosFireballs(validCneosPayload, now, 365));
  assert.equal(row.category, "science");
  assert.equal(row.published_at, null);
  assert.equal(row.observed_at, "2026-11-30T21:12:09.000Z");
  assert.equal(row.evidence_class, "unverified");
  assert.equal(row.metadata.source_key, "nasa-cneos-fireballs");
});
