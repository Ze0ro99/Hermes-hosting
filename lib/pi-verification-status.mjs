export function getPiVerificationNote({
  paymentsEnabled,
  paymentEvidenceChecked,
  paymentEvidenceVerified,
}) {
  if (!paymentsEnabled) {
    return 'Identity verification is available; Mainnet payment checkout remains disabled until the App Wallet, Incoming Multisig, server key, wallet address, and subscription ledger are configured.';
  }

  if (!paymentEvidenceChecked) {
    return 'Mainnet one-time monthly U2A checkout is configured, but the private payment ledger could not be checked for completed transaction evidence. Configuration alone is not proof of a completed payment. The 30-day pass requires manual renewal; automatic recurring billing remains unavailable.';
  }

  if (!paymentEvidenceVerified) {
    return 'Mainnet one-time monthly U2A checkout is configured, but no completed, read-back-verified Mainnet U2A payment record is available yet. A successful live Pi Browser transaction test is still required. The 30-day pass requires manual renewal; automatic recurring billing remains unavailable.';
  }

  return 'Mainnet one-time monthly U2A checkout is configured, and the private server ledger contains at least one Pi Platform-completed payment that was read back from Mainnet. This confirms a prior transaction only; it does not verify the current visitor\'s Pi Browser session. The 30-day pass requires manual renewal; automatic recurring billing remains unavailable.';
}
