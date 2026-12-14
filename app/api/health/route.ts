import { NextResponse } from 'next/server';
import { getPiGatewayReadiness } from '@/lib/pi-readiness.mjs';
import { getGeminiModel } from '@/lib/gemini-config.mjs';
import { getMainnetReleaseReadinessSnapshot } from '@/lib/pi-mainnet-payments.mjs';

export const dynamic = 'force-dynamic';

/**
 * Public health response: expose service-level states only, never secret names,
 * key formats, missing environment variable names, or internal credential details.
 */
export async function GET() {
  const pi = getPiGatewayReadiness();
  const backendReadiness = await getMainnetReleaseReadinessSnapshot();
  const ledgerReady = backendReadiness.subscriptionLedgerReady;
  const paymentEvidence = backendReadiness.paymentEvidence;
  const paymentsReady = pi.paymentsEnabled && ledgerReady;
  const completedU2aPaymentRecorded = paymentsReady && paymentEvidence.verified;
  const geminiConfigured = Boolean(process.env.GEMINI_API_KEY?.trim());
  const status = pi.mainnetIdentityReady ? 'operational_with_restricted_features' : 'setup_incomplete';
  return NextResponse.json({
    status,
    checkedAt: new Date().toISOString(),
    services: {
      application: 'ok',
      piIdentity: pi.mainnetIdentityReady ? 'configured_not_runtime_verified' : 'setup_required',
      dataBackend: pi.supabaseUrlConfigured ? 'configured_not_runtime_verified' : 'unavailable',
      aiAnalysis: geminiConfigured ? 'configured_not_runtime_verified' : 'unavailable',
      aiModel: getGeminiModel(),
      newsAndGlobalSignals: 'source_availability_varies',
      // The workbench supports Pioneer-triggered, read-only prototype simulations only.
      // Keep this distinct from autonomous agents, financial actions, and wallet signing.
      agents: 'user_triggered_read_only_simulation',
      agentExecution: 'simulation',
      agentExternalActions: 'disabled',
      agentWalletSigning: 'disabled',
      smartContracts: 'draft_only',
      payments: !paymentsReady ? 'disabled' : completedU2aPaymentRecorded ? 'mainnet_u2a_payment_recorded' : 'configured_not_runtime_verified',
      subscriptions: !paymentsReady
        ? 'preview_only'
        : completedU2aPaymentRecorded
          ? 'manual_monthly_pass_with_completed_record'
          : 'manual_monthly_purchase_ready_for_verification',
      u2aUserWalletSignature: paymentsReady ? 'required_at_checkout' : 'unavailable',
      a2u: 'disabled',
      signing: 'disabled',
      signingScope: 'server_side_a2u_only',
      transfers: 'disabled',
      x402Settlement: 'disabled',
    },
    note: 'The agent workbench supports only Pioneer-triggered read-only simulations; it does not perform autonomous external actions or wallet signing. A recorded Mainnet U2A status means the private server receipt ledger contains at least one Pi Platform-completed and read-back-verified payment. It does not prove the current visitor session. The one-time 30-day U2A pass requires the Pioneer to authorize and sign in Pi Wallet; the signing=disabled status below refers only to app-side A2U/server wallet signing. A2U payouts, outgoing transfers, PFO settlement and x402 remain disabled.',
  }, { status: 200, headers: { 'Cache-Control': 'no-store' } });
}
