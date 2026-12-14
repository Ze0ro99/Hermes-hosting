# Mainnet security and evidence gates

Status: **Mainnet U2A subscription checkout is configured/enabled for the single app-defined Premium pass; full financial and marketplace readiness is not established.** This document reconciles the older blanket-disabled statement with `docs/MAINNET_RELEASE_CHECKLIST.md` and direct database inspection on 2026-12-06. Configuration, persisted records, a verified live Pi Browser transaction, and approval for other financial features are distinct evidence levels.

## Verified deployment and records (2026-12-06)

- Mainnet app repository: `Ze0ro99/Foresight-Paths-M`; production source currently recorded by Vercel: `cca84f6c8eb15ca95a4cc24677dd83421f043f615b8626fa297802e342328585`.
- Supabase Mainnet project `zbnhrfndkonltgvwsiev` is `ACTIVE_HEALTHY`; security/performance/health advisor checks reported no findings at the time of inspection.
- Database contains 2 rows in `pi_subscription_payments` and 2 currently active, unexpired rows in `pi_subscription_entitlements`. This aggregate check does not establish the identity of the current viewer or independently prove the underlying chain transaction.
- The app-defined U2A Premium product is a one-time 0.0001 Pi / 30-day pass with manual renewal. It is not native recurring billing.
- Readiness configuration in the release checklist reports the U2A payment intent and entitlement ledger flags enabled. The first end-to-end live Pi Browser Mainnet checkout/read-back remains **owner verification required**.
- No live marketplace listings, sales, agent runs, economy ledger entries, risk assessment snapshots, or scenario snapshots were present at this audit.

## Implemented safeguards

- The app uses the separate Mainnet Supabase project and Pi SDK Mainnet configuration.
- Pi authentication access tokens are verified server-side with the official Pi Platform API; browser-provided UID/username are not trusted.
- Pi sessions are encrypted server-side and stored in Secure, HttpOnly cookies.
- Subscription status checks revalidate Pi identity and read the persisted entitlement ledger; an active entitlement is restored without sending the user through another checkout.
- Payment intent/entitlement writes use the private server-side ledger and elevated credentials; public roles must not gain financial write access.
- Agent workbench is simulation-only. `/api/cloud-agent/run` fails closed until telemetry, execution isolation, and settlement are verified.
- `/api/x402/mcp` provides read-only tool discovery; paid execution and settlement remain unavailable.
- A2U payouts, outgoing-wallet signing, arbitrary transfers, PFO conversion/top-up, and live marketplace settlement remain disabled.
- PFO rental and permanent-sale settlement in the `agent-workbench` Edge Function is protected by the server-only `PFO_MARKETPLACE_SETTLEMENT_ENABLED` flag. Missing or non-exact values fail closed (HTTP 503); the UI mirrors this disabled state. Do not set it to `true` until independent funding provenance, aggregate wallet/ledger reconciliation, creator-consent review, abuse controls, and an approved release review are complete. This flag does not enable Pi top-ups, on-chain minting, transfers, or withdrawals.
- Supabase public tables have RLS enabled; private financial writes remain server-side only.

## Data and provenance rules

- Keep observed source records, derived analysis, simulated scenarios, and symbolic interpretation clearly separated.
- Every external event or intelligence item must retain its source URL, capture/observation time, and provenance.
- Do not present GDELT observation timestamps as publisher publication times.
- Do not invent records when upstream sources are unavailable; return an explicit partial/unavailable state.
- Geographic proximity, symbolic decoding, gematria, π-based arithmetic, or visual adjacency do not establish causation, coordination, prediction, or operational threat severity.
- Do not let symbolic or simulated fields affect operational severity, emergency actions, payment eligibility, or automated execution.

## Remaining release blockers

1. Confirm the exact production domain in the separately registered Mainnet Pi Developer Portal app. Verify `/validation-key.txt` against the portal value.
2. Owner completes and documents a small live Pi Browser U2A purchase: wallet prompt, Pioneer signature, server approval, Platform API completion/read-back, verified transaction, and exactly-one entitlement grant.
3. Test rejected, canceled, incomplete, stale, duplicated, and replayed payment callbacks; prove idempotency and recovery without duplicate charges or entitlements.
4. Verify private Supabase write paths, service-role isolation, RLS, rate limits, abuse controls, log redaction, privacy/retention policy, and database security/performance advisors.
5. Verify Gemini-backed analysis and quotas at runtime; configured key does not prove provider availability or successful generation.
6. Complete Pi Browser identity/session testing against the registered Mainnet app and production domain.
7. Obtain independent security review before activating marketplace settlement, internal wallet transfers, agent execution, A2U, x402 settlement, or reward issuance.

## Financial release gates

- Preserve existing payment and entitlement rows. Never reset or recreate current active subscriptions as a deployment test.
- Do not credit PFO or internal spendable Pi balance from the Premium subscription payment.
- A future internal wallet requires a double-entry immutable ledger, integer stroops, server-only atomic balance changes, idempotency keys, reconciliation, overdraft protection, and explicit fee/charge disclosure.
- PFO-convertible points must be segregated from activity/referral rewards and may arise only from verified Mainnet agent/contract rentals or sales, as owner-defined policy; no token minting or redemption is live now.
- A2U payouts require the separately approved Mainnet Outgoing Wallet capability. Keep creator earnings internal/restricted until the owner verifies approval and payout controls.
- x402 requires a trusted facilitator, verified payment signatures, server-side `/verify` and `/settle`, replay protection, and independently read-back settlement. Batch settlement is not a substitute for a tested financial ledger.
- Dynamic Horizon base fee is a transaction-building input, not a universal Pi app fee or a guarantee that a given payment amount covers network costs. Fetch current Mainnet fee data server-side and display the actual applicable cost before signing; never hardcode a 0.01 Pi minimum as a universal rule without checking the Pi payment flow and network semantics.
- No Mainnet transaction, wallet signing, payout, token issuance, or reward grant is authorized by documentation/configuration alone.

## Release evidence

Use `docs/MAINNET_RELEASE_CHECKLIST.md` as the current deployment and payment evidence record. Keep this security document synchronized with it after any financial change. A configured flag, a database row, a successful HTTP health check, and a live user transaction are not interchangeable proof.
