import test from "node:test";
import assert from "node:assert/strict";
import { validateAgentPermissions, HOSTING_POLICY } from "../lib/domain.mjs";
import { getPiApiBase } from "../lib/portal-contract.mjs";

test("local agent can request only scoped workspace and public API permissions", () => {
  const result = validateAgentPermissions(["workspace_read","workspace_write_scoped","public_https_api"]);
  assert.equal(result.ok, true);
  assert.equal(result.requiresUserApproval, true);
});
test("wallet, shell, secret and unknown permissions are denied", () => {
  const result = validateAgentPermissions(["wallet_signing","unrestricted_shell","secret_store_read","unknown"]);
  assert.equal(result.ok, false);
  assert.equal(result.granted.length, 0);
  assert.equal(result.denied.length, 4);
  assert.equal(HOSTING_POLICY.walletAccess, false);
});
test("Mainnet and Testnet endpoints require explicit selection", () => {
  assert.equal(getPiApiBase("mainnet",{PI_TESTNET_API_BASE_URL:"https://test"}),null);
  assert.equal(getPiApiBase("testnet",{PI_TESTNET_API_BASE_URL:"https://test"}),"https://test");
});
