import { getSupabaseServerKey, getSupabaseServerKeyKind, getSupabaseServerUrl } from './supabase-server-headers.mjs';

function isHttpsUrl(value) {
  if (typeof value !== 'string' || !value.trim()) return false;
  try { return new URL(value.trim()).protocol === 'https:'; } catch { return false; }
}

export function getPiGatewayReadiness(env = process.env) {
  const network = typeof env.PI_NETWORK === 'string' ? env.PI_NETWORK.trim() : '';
  const sandboxMode = env.PI_SANDBOX_MODE === 'true';
  const clientSandboxMode = env.NEXT_PUBLIC_PI_SANDBOX_MODE === 'true';
  const sandboxSettingsMatch = sandboxMode === clientSandboxMode;
  const mainnetAppEnabled = env.PI_MAINNET_APP_ENABLED === 'true';
  const appSessionSecretConfigured = typeof env.PI_APP_SESSION_SECRET === 'string' && env.PI_APP_SESSION_SECRET.trim().length >= 32;
  const piAppValidationKeyConfigured = typeof env.PI_APP_VALIDATION_KEY === 'string' && env.PI_APP_VALIDATION_KEY.trim().length > 0 && !/[\r\n]/.test(env.PI_APP_VALIDATION_KEY);
  const mainnetNetworkConfigured = network === 'Pi Network';
  const mainnetSdkModeValid = mainnetNetworkConfigured && !sandboxMode && !clientSandboxMode;
  const supabaseServerUrl = getSupabaseServerUrl(env);
  const supabaseServerKey = getSupabaseServerKey(env);
  const supabaseUrlConfigured = isHttpsUrl(supabaseServerUrl);
  const supabaseServerKeyKind = getSupabaseServerKeyKind(supabaseServerKey);
  const supabaseServerKeyConfigured = supabaseServerKey.length > 0 && (supabaseServerKeyKind === 'secret_key' || supabaseServerKeyKind === 'legacy_service_role_jwt');
  const piApiKey = typeof env.PI_API_KEY === 'string' && env.PI_API_KEY.trim()
    ? env.PI_API_KEY.trim()
    : typeof env.PINETWORK_API_KEY === 'string' ? env.PINETWORK_API_KEY.trim() : '';
  const piApiKeyConfigured = piApiKey.length > 0;
  const piAppWalletAddress = typeof env.PI_APP_WALLET_ADDRESS === 'string' ? env.PI_APP_WALLET_ADDRESS.trim() : '';
  const piAppWalletAddressConfigured = /^G[A-Z2-7]{55}$/.test(piAppWalletAddress);

  const paymentFlagEnabled = env.PI_MAINNET_PAYMENTS_ENABLED === 'true';
  const mainnetPaymentsApproved = env.PI_MAINNET_PAYMENTS_APPROVED === 'true';
  const paymentIntentLedgerFlagReady = env.PI_PAYMENT_INTENT_LEDGER_READY === 'true';
  const entitlementLedgerEnabled = env.PI_ENTITLEMENT_LEDGER_ENABLED === 'true';

  const missingRequirements = [];
  if (!mainnetNetworkConfigured) missingRequirements.push('PI_NETWORK=Pi Network');
  if (!mainnetAppEnabled) missingRequirements.push('PI_MAINNET_APP_ENABLED=true');
  if (!mainnetSdkModeValid) missingRequirements.push('PI_SANDBOX_MODE=false and NEXT_PUBLIC_PI_SANDBOX_MODE=false');
  if (!sandboxSettingsMatch) missingRequirements.push('Pi SDK Sandbox settings must match');
  if (!appSessionSecretConfigured) missingRequirements.push('PI_APP_SESSION_SECRET (32+ characters)');
  if (!piAppValidationKeyConfigured) missingRequirements.push('PI_APP_VALIDATION_KEY');
  const identityReady = missingRequirements.length === 0;

  const paymentRequirements = [];
  if (!paymentFlagEnabled) paymentRequirements.push('PI_MAINNET_PAYMENTS_ENABLED=true');
  if (!mainnetPaymentsApproved) paymentRequirements.push('PI_MAINNET_PAYMENTS_APPROVED=true after Pi Incoming Multisig approval');
  if (!piApiKeyConfigured) paymentRequirements.push('PI_API_KEY or PINETWORK_API_KEY');
  if (!piAppWalletAddressConfigured) paymentRequirements.push('PI_APP_WALLET_ADDRESS (verified app wallet public address)');
  if (!paymentIntentLedgerFlagReady) paymentRequirements.push('PI_PAYMENT_INTENT_LEDGER_READY=true');
  if (!entitlementLedgerEnabled) paymentRequirements.push('PI_ENTITLEMENT_LEDGER_ENABLED=true');
  if (!supabaseUrlConfigured || !supabaseServerKeyConfigured) paymentRequirements.push('Mainnet subscription ledger configuration');

  const paymentIntentLedgerReady = paymentIntentLedgerFlagReady && supabaseUrlConfigured && supabaseServerKeyConfigured;
  const paymentsReady = identityReady &&
    paymentFlagEnabled &&
    mainnetPaymentsApproved &&
    piApiKeyConfigured &&
    piAppWalletAddressConfigured &&
    paymentIntentLedgerReady &&
    entitlementLedgerEnabled;

  return {
    piApiKeyConfigured,
    piAppWalletAddressConfigured,
    piAppValidationKeyConfigured,
    appSessionSecretConfigured,
    supabaseUrlConfigured,
    supabaseServerKeyConfigured,
    supabaseServerKeyKind,
    ledgerConfigured: supabaseUrlConfigured && supabaseServerKeyConfigured,
    network: mainnetNetworkConfigured ? 'Pi Network' : 'unconfigured_or_unsupported',
    sandboxMode,
    clientSandboxMode,
    sandboxSettingsMatch,
    mainnetAppEnabled,
    mainnetIdentityReady: identityReady,
    directTestnetEnabled: false,
    paymentFlagEnabled,
    mainnetPaymentsApproved,
    paymentIntentLedgerFlagReady,
    paymentIntentLedgerReady,
    entitlementLedgerEnabled,
    paymentsEnabled: paymentsReady,
    paymentRequirements,
    releaseFlagsEnabled: false,
    paymentEnabled: paymentsReady,
    status: identityReady ? 'mainnet_identity_ready' : 'mainnet_identity_configuration_incomplete',
    missingRequirements,
  };
}
