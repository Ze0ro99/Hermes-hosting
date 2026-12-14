const DENIED = new Set(["wallet_signing", "pi_transaction", "seed_phrase_read", "private_key_read", "unrestricted_shell", "global_filesystem", "secret_store_read", "autonomous_external_action"]);
const ALLOWED = new Set(["workspace_read", "workspace_write_scoped", "public_https_api", "model_inference", "local_runtime_status"]);

export function validateAgentPermissions(requested = []) {
  const permissions = Array.isArray(requested) ? requested : [];
  const denied = permissions.filter(item => DENIED.has(item) || !ALLOWED.has(item));
  const granted = permissions.filter(item => ALLOWED.has(item) && !DENIED.has(item));
  return Object.freeze({ ok: denied.length === 0, granted, denied, requiresUserApproval: true });
}

export const HOSTING_POLICY = Object.freeze({
  userControlsRuntime: true,
  walletAccess: false,
  walletSigning: false,
  unrestrictedShell: false,
  secretStoreAccess: false,
  externalAgentResponsibility: "user"
});
