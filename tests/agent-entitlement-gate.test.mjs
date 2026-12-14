import assert from "node:assert/strict";
import test from "node:test";
import { readFile } from "node:fs/promises";
import { resolvePremiumEntitlement } from "../supabase/functions/agent-workbench/entitlement-gate.mjs";

const now = Date.parse("2026-12-06T12:00:00.000Z");
const validPaid = {
  plan_key: "monthly-30d",
  status: "active",
  expires_at: "2027-01-05T12:00:00.000Z",
};
const validHermes = {
  source: "hermes_verified_runtime",
  status: "active",
  expires_at: "2027-01-05T12:00:00.000Z",
};

test("a current paid Pi entitlement grants premium workbench access", () => {
  const result = resolvePremiumEntitlement({
    paidResult: { ok: true, row: validPaid },
    hermesResult: { ok: true, row: null },
  }, now);
  assert.equal(result.active, true);
  assert.equal(result.status, "active");
  assert.equal(result.source, "pi_paid");
});

test("a verified active Hermes entitlement grants premium access without a Pi purchase", () => {
  const result = resolvePremiumEntitlement({
    paidResult: { ok: true, row: null },
    hermesResult: { ok: true, row: validHermes },
  }, now);
  assert.equal(result.active, true);
  assert.equal(result.source, "hermes_verified_runtime");
});

test("expired, unknown-plan, revoked and unverified entitlements do not grant access", () => {
  for (const paid of [
    { ...validPaid, expires_at: "2026-12-06T11:59:59.999Z" },
    { ...validPaid, plan_key: "lifetime" },
    { ...validPaid, status: "revoked" },
  ]) {
    assert.equal(resolvePremiumEntitlement({
      paidResult: { ok: true, row: paid },
      hermesResult: { ok: true, row: null },
    }, now).active, false);
  }

  assert.equal(resolvePremiumEntitlement({
    paidResult: { ok: true, row: null },
    hermesResult: { ok: true, row: { ...validHermes, source: "unverified_runtime" } },
  }, now).active, false);
});

test("a failed entitlement lookup with no valid alternate proof fails closed", () => {
  const result = resolvePremiumEntitlement({
    paidResult: { ok: false, row: null },
    hermesResult: { ok: true, row: null },
  }, now);
  assert.equal(result.status, "ledger_unavailable");
  assert.equal(result.active, false);
});

test("one valid entitlement remains usable when the unrelated ledger is temporarily unavailable", () => {
  const paid = resolvePremiumEntitlement({
    paidResult: { ok: true, row: validPaid },
    hermesResult: { ok: false, row: null },
  }, now);
  assert.equal(paid.active, true);
  assert.equal(paid.source, "pi_paid");

  const hermes = resolvePremiumEntitlement({
    paidResult: { ok: false, row: null },
    hermesResult: { ok: true, row: validHermes },
  }, now);
  assert.equal(hermes.active, true);
  assert.equal(hermes.source, "hermes_verified_runtime");
});

test("the public Edge Function checks the private entitlement gate before dispatching any action", async () => {
  const source = await readFile(new URL("../supabase/functions/agent-workbench/index.ts", import.meta.url), "utf8");
  const gate = source.indexOf("const premiumAccess = await checkPremiumEntitlement(admin, user.uid)");
  const dispatch = source.indexOf("const action = cleanText(body.action, 40)");
  assert.ok(gate >= 0, "premium entitlement gate exists");
  assert.ok(dispatch > gate, "premium gate runs before all workbench actions");
  assert.match(source, /pi_subscription_entitlements/);
  assert.match(source, /hermes_subscription_entitlements/);
  assert.match(source, /entitlements:\s*"server_verified"/);
});
