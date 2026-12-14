# Pi Mainnet Production Setup — verified state

Audit date: 2026-12-06 (UTC). This document records the verified Mainnet deployment and server-side payment evidence. It does not claim that this chat authenticated a user in Pi Browser or verified the current visitor's session.

## Production target

- Repository: `Ze0ro99/Foresight-Paths-M`, default branch `main`.
- Vercel project: `foresight-paths-mainnet`.
- Canonical Pi Developer Portal Production URL: https://foresight-paths-mainnet.vercel.app
- Current deployed source: `f33f58b58fcc99aa9c044e667f37138fac0d8a55cfbaf3d02db472a4e2a5d937` (health reporting distinguishes completed U2A evidence, checkout scope consent and the current visitor session).
- Vercel deployment `dpl_3bKGAqZ8wG5WTUEm33X6JfiPJzBD` is READY for that exact source SHA; canonical Production alias is promoted.
- Mainnet CI run `47654985924` passed 405 unit tests, dependency audit, lint, TypeScript, Deno/Supabase Edge checks and Next.js production build. The optional SoloHost validator was skipped.
- Vercel workflow run `47655138394` passed staged build, staged smoke tests, promotion and canonical-domain post-promotion verification.
- Cloudflare backup workflow `47655138384` built, candidate-tested, promoted and smoke-tested the same SHA; it remains a separate origin.
- Supabase `agent-workbench` remains ACTIVE at version 10 with a server-side Pi/Hermes entitlement gate before all action dispatch. Vercel remains the canonical Pi Developer Portal URL.

## Pi identity and session

- Production uses `PI_NETWORK=Pi Network`, Mainnet mode, and Sandbox flags set to false.
- `PI_APP_SESSION_SECRET`, `PI_APP_VALIDATION_KEY` and the server-only Pi Platform API key exist as sensitive Production variables. Do not retrieve, paste, commit, log or rotate them merely to inspect their presence.
- The readiness endpoint confirms configuration but reports runtime Pi identity verification as unverified until an authenticated Pi Browser session is actually demonstrated.
- Normal Pi sign-in requests the username scope. The separate Premium checkout requests the payments scope only after the Pioneer explicitly chooses to purchase.

## Wallet separation and U2A checkout

There are three distinct wallet roles:

1. **Pioneer personal wallet** — the Pioneer signs/authorizes U2A payments from their own wallet in Pi Browser.
2. **App Incoming Wallet** — receives U2A payments. The owner reports that the Production/Mainnet Incoming Wallet is connected and verified in Pi Developer Portal, KYC verified, with the Portal showing a 10,000 Pi U2A cap.
3. **App Outgoing Wallet** — separate custody/payout route for A2U. It is not the Incoming Wallet and is not the Pioneer's personal wallet.

Vercel Production readiness confirms the exact public receiving address and server-only Pi API key are present. The secret values and wallet signing material are not exposed here.

### Current U2A product

- One app-defined Premium pass: **0.0001 Pi (1,000 stroops) for 30 days**, manual renewal.
- Pi SDK v2 `Pi.createPayment` approval and completion callbacks are implemented.
- The server validates the Pi-authenticated UID, U2A direction, Mainnet, fixed plan amount, memo, metadata and exact recipient before approving the payment through the Pi Platform API.
- After Pioneer signing, the server completes the payment, reads it back, verifies final transaction status/txid and records the payment intent before the idempotent entitlement grant.
- Private payment-intent and entitlement ledgers are applied to Supabase Mainnet. RLS is enabled; anon/authenticated cannot execute the private payment-intent RPC; service role is authorized.
- Production `GET /api/pi/feature-readiness` returns HTTP 200 with `checkoutEnabled=true`, no missing requirements, `livePiBrowserTransactionVerified=true`, and `completedMainnetPaymentRecorded=true`.
- Supabase contains two completed Mainnet U2A payment records with txids and two active/unexpired 30-day entitlements. The latest active expiry is `2027-01-05 08:39:48.855089+00`; personal and transaction identifiers remain private.
- The payment record is created only after the server completes the Pi Platform payment, reads it back and verifies the final transaction, txid, UID, Mainnet U2A direction, amount and destination.
- Production `GET /api/health` now distinguishes a recorded Mainnet U2A payment from configuration-only readiness; A2U, signing, transfers and x402 remain disabled.
- Production `GET /api/pi/subscriptions/status` without a Pioneer session returns the expected HTTP 401 signed-out response and reports payments readiness.

**Remaining owner-side check:** open the current canonical app in Pi Browser, verify Pi sign-in and checkout UI on the actual device, and confirm the owner’s own entitlement without paying again. This chat did not authenticate as a Pioneer in Pi Browser.

### Not enabled

- A2U payouts, Outgoing Wallet, wallet signing, transfers and x402 settlement remain disabled.
- Native recurring Pi Subscription-contract billing remains a separate Testnet simulation; this product is a one-off U2A payment with manual renewal.
- PFO top-ups, PFO credits from Pi, marketplace PFO settlement and PFO transfers remain simulation-only. Premium U2A payments do not credit PFO.
- PFO tokenization/redemption is not enabled.

## Supabase Mainnet

- Project: `foresight-paths-mainnet` (`zbnhrfndkonltgvwsiev`), configured and healthy during the latest audit.
- The monthly subscription entitlement tables and `pi_subscription_payment_intents` table exist.
- `pi_subscription_ledger_ready()` returns true.
- `pi_subscription_payment_intents` has RLS enabled; anon and authenticated roles cannot execute its RPC; service role can.
- The PFO micro-economy reports `simulation_only`: live balances, transfers and Pi top-ups are disabled.
- No PFO/Pi exchange rate was invented or enabled.

## Agents, smart contracts and compute

- Five vetted Mainnet agent templates are eligible for bounded read-only simulation. Uploaded executable scripts and arbitrary external actions are not accepted.
- PR #85 added versioned JSON agent-profile import/export and catalogue blueprint-reference import/export.
- Agent profile imports are rebound to the importing Pioneer UID and checked against the Mainnet template allowlist.
- The Mainnet catalogue contains 30,000 rows (10,000 each `ai_agent`, `smart_contract`, `smart_contract_agent`); all are draft references with Testnet/Mainnet disabled. They are not 30,000 running agents or deployed contracts.
- Imported smart-contract references remain private drafts; import does not compile, sign, deploy or invoke a Soroban contract.
- Hermes heartbeat is liveness-only and does not consume task-work quota or award PFO. Reward issuance remains fail-closed pending trusted independent task attestation and owner approval.
- The hosted cloud-agent runtime route is disabled until a trusted Hermes/SoloHost worker bridge, resource controls, observability and independent task attestation are deployed.

## Horizon and backup runtime

- Horizon is used only for read-only Mainnet ledger/fee observation and fee previews.
- U2A approval/completion is performed through the Pi Platform API, not Horizon.
- Horizon is not an agent runtime or a compute provider. Actual hosted compute requires trusted Hermes/SoloHost workers.
- Cloudflare backup Worker is a separate host. It uses an isolated session secret and keeps payment flags disabled; it is a recovery origin, not a second Pi payment merchant. Keep the Pi Developer Portal URL on the canonical Vercel host unless the owner approves a separate migration.

## Release links

- [Mainnet Production Evidence](MAINNET_PRODUCTION_EVIDENCE_2026-12-06.md)
- [Mainnet Release Checklist](MAINNET_RELEASE_CHECKLIST.md)
- [U2A Payment Readiness](MAINNET_PAYMENT_SUBSCRIPTION_READINESS.md)
- [Pi Payment Release Gates](PI_MAINNET_PAYMENT_RELEASE_GATES.md)
- [Agent Import/Export Interoperability](AGENT_IMPORT_EXPORT_INTEROPERABILITY.md)
- [PFO/Hermes Product Economy](PFO_HERMES_PRODUCT_ECONOMY.md)
