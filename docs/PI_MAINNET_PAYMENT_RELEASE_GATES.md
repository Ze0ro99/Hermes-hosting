# Pi Mainnet Payment Release Gates

This is a safety and engineering checklist. The one-time Mainnet U2A Premium pass is enabled and has server-recorded completed payments; A2U payouts and other wallet/marketplace financial operations are not enabled.

## Wallet roles: keep the three accounts separate

- **Pioneer personal wallet:** the user's own wallet. For U2A, the Pioneer approves the payment in Pi Browser from this wallet. It is not an app treasury and its private seed must never be requested by the app.
- **App Incoming Multisig wallet:** the receiving destination for U2A payments made to the app. The app owner must apply for approval and connect the approved receiving wallet to this exact Mainnet app in the Pi Developer Portal.
- **App Outgoing Wallet:** a separate app-controlled wallet for A2U payouts from the app to a Pioneer. It is not the Incoming Multisig wallet and it is not the Pioneer's personal wallet. Pi's Mainnet launch guide says A2U requires an Outgoing Wallet application and is currently available only to Testnet apps and selected Mainnet apps. Do not assume this project is eligible until the Developer Portal confirms it.

The Vercel `PI_APP_SESSION_SECRET` is only the server-side cookie-encryption key. It is not any of the wallets, wallet seeds, or the Pi Server API Key.

## U2A: Pioneer pays the app

1. Frontend obtains the user's identity from the official Pi SDK. Request the `payments` scope only from an approved payment screen.
2. Create the U2A payment through the SDK with a server-defined Pi-denominated plan and unique payment metadata. Do not use an exchange rate or fiat equivalent.
3. Send the SDK payment ID to the backend over same-origin HTTPS.
4. Backend verifies the authenticated Pioneer session and approves the payment through the official Pi Platform API with the server-only API key.
5. The Pioneer confirms the payment from their own Pi Wallet in Pi Browser.
6. Backend completes the payment through the Pi Platform API using the payment ID and transaction ID.
7. Backend reads the payment back and validates the final state, network, direction, Pioneer UID, memo, plan metadata, amount in integer stroops, and exact recipient address against the approved App Incoming Multisig wallet.
8. Backend writes the payment and transaction ID to a durable, uniquely constrained ledger and grants the entitlement transactionally.
9. Return a receipt and entitlement only after the ledger transaction succeeds. Otherwise return a recoverable pending state and reconcile without asking the Pioneer to pay twice.

## A2U: the app pays a Pioneer

A2U is a separate server-initiated flow. It must use the app's approved Outgoing Wallet, never the Incoming Multisig receiving wallet or a Pioneer's personal seed. Before implementing it, verify in the Developer Portal that this exact app has A2U permission for Mainnet, confirm the outgoing wallet and custody/signing procedure, define per-user authorization and payout limits, and add reconciliation, idempotency, audit, and recovery controls. A2U is disabled in this Production project.

## Validation requirements

- Mainnet network is exactly `Pi Network`, not Testnet.
- U2A direction is exactly `user_to_app`.
- Payment UID matches the server-verified session UID.
- Amounts are compared as integer stroops, not floating point.
- U2A recipient is the approved App Incoming Multisig address.
- Payment identifier, memo, plan, duration, app ID, and schema metadata match server-side values.
- Payment is not cancelled or incomplete; a completed transaction includes a txid.
- API read-back proves approval and completion; never trust a client callback alone.
- Payment ID and txid are idempotent and unique in the ledger.
- Plan access uses server-side ledger state, not a client flag or localStorage.
- Endpoints are same-origin/CSRF-protected, bounded JSON, no-store, rate-limited, and avoid logging credentials.

## Current Production state — 2026-12-08

- The canonical Vercel Production application is `https://foresight-paths-mainnet.vercel.app`. The Vercel project is linked to the `Hobby` team plan and currently has no custom domain attached; see the ecosystem-readiness checklist before commercial expansion.
- The production configuration was inspected without exposing secret values. The following production flags are enabled: `PI_MAINNET_APP_ENABLED`, `PI_MAINNET_PAYMENTS_APPROVED`, `PI_MAINNET_PAYMENTS_ENABLED`, `PI_PAYMENT_INTENT_LEDGER_READY`, and `PI_ENTITLEMENT_LEDGER_ENABLED`. The Pi SDK sandbox setting is false in Production.
- Supabase currently records **14** monthly payment intents, including **8 completed** intent records; the payment ledger holds **8 completed U2A payment records**, and the entitlement ledger holds **8 active, unexpired entitlements**. No UIDs, payment IDs, wallet addresses, or transaction IDs are copied into this document.
- Each recorded payment uses the one-time `monthly-30d` plan: **0.0001 Pi (1,000 stroops) for 30 days**, manually renewed. It is not a native recurring Pi Smart Contract Subscription. The currently active entitlement expiries are recorded in the private ledger; do not hard-code expiry dates or rely on the earlier two-subscriber status report.
- The production-readiness workflow reported `checkoutEnabled=true`, the required server-side Pi API key and receiving-wallet configuration present, the approval and ledger flags true, no missing requirements, and a completed Mainnet Pi payment read-back evidence flag true. The workflow's staged smoke tests and canonical production post-promotion routes passed on 2026-12-08.
- A separate fee-estimate snapshot was added to `pi_subscription_payment_intents`. When a future U2A payment is approved, the server attempts to record the Mainnet Horizon base/p50/p95 fee statistics, the conservative estimate basis, the Horizon ledger reference, and quote time against that already-approved intent. The RPC is executable by `service_role` only. It is **audit/preview metadata**: it does not add a fee to the Pi SDK payment, debit a fee, override the Pi Wallet's final fee, or change the recipient amount. Existing completed payments and entitlements were not rewritten. The snapshot count remains zero until a new approved U2A payment event exercises the new path.
- The Horizon fee quote endpoint remains a read-only estimate. The Pi SDK/Pi Network payment flow determines the actual final network fee shown by the Pi Wallet; the application must never silently add a guessed fee to the user's payment amount.
- Mainnet U2A is a one-time, owner-configured subscription checkout. It is not evidence that a user-device Pi Browser session has just been tested. A new payment was not generated during this engineering deployment.
- A2U payouts, outgoing-wallet signing, in-app Pi balance deposits/withdrawals, marketplace Pi settlement, x402 `/settle`, and on-chain token issuance or redemption of PFO/PFOs remain disabled or simulation-only. Do not turn them on merely because U2A checkout is ready.
- The internal points/economy ledger is not a withdrawable Pi wallet. Marketplace settlement has not produced live Pi sales or rental entries. Creator-rights ownership declarations and revocable consent records are separate from copyright verification and do not prove legal authorship.
- Agent Workbench execution remains read-only/simulation, the 8 Mainnet-enabled monitored templates remain prototypes rather than autonomous production agents, and Cloud Agent execution remains separately gated. The 5-referral system has profiles but no qualified referral/reward events yet.
- The Cloudflare Worker is a tested backup deployment; its Worker environment intentionally keeps live payment/entitlement flags false. It is not a payment-capable failover until a separately reviewed payment secret/permission design and end-to-end test exist.

## Owner-side release steps

1. In Pi Browser, test authentication/session restoration and inspect the subscription screen as an existing entitled Pioneer; do not generate another payment simply to reconfirm records already in the ledger.
2. If a genuine new subscription test is required, use an explicitly authorized owner-controlled Pi Browser account and a small, known plan payment. Confirm it is necessary before submitting; verify the same payment ID, UID, amount, memo, network, recipient, completion read-back, and entitlement in the private ledger.
3. For an actual new U2A approval, inspect the returned `networkFeeEstimate` status and the corresponding `network_fee_*` columns. A missing quote must not be described as a successful fee capture; a quote must never be treated as the final wallet charge.
4. Treat A2U separately. Do not enable payout until Pi confirms this exact Mainnet app is eligible, the Outgoing Wallet is approved, and custody/signing, authorization, limits, idempotency, audit, reconciliation, and recovery controls have passed independent review.
5. Before commercial expansion, resolve Vercel plan eligibility with the account owner. Do not initiate a paid plan upgrade or domain purchase without explicit owner approval and review of the current price and renewal terms.

Native recurring subscriptions, automatic redemptions, on-chain token issuance or transferability of PFO/PFOs, and x402 settlement remain outside this release until independently documented, implemented, tested, and approved.
