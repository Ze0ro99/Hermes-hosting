# Mainnet Release Checklist — 2026-12-08 verified state

This snapshot records the latest read-only checks of GitHub, Vercel and Supabase Mainnet. It distinguishes a successful server-verified payment from the current owner's device-specific Pi Browser check and keeps each gated financial capability separate.

## Exact deployed source

- [x] Mainnet repository: `Ze0ro99/Foresight-Paths-M`.
- [x] Canonical Production domain: https://foresight-paths-mainnet.vercel.app (Vercel reports the domain verified and attached as an alias to the latest Production deployment).
- [x] Current Production source SHA: `8d850074be8272aa584a7938da7a71ebe1cbc515338a6c90c60e4b116bd6ebef`.
- [x] Vercel Production deployment: `dpl_Gzygk6C3nJUYMbidxzT6Eq7qyAm2`, state `READY`, built from the exact Mainnet SHA above; staged and canonical post-promotion route smoke tests all returned HTTP 200.
- [x] Mainnet CI run `48040752373` completed successfully for the current Mainnet SHA.
- [x] Cloudflare Mainnet backup workflow `48041011754` completed successfully; Worker version `07b04af4-84bd-44f6-a66c-5017590dabf9` was promoted to 100% after candidate and stable-host smoke tests. This separate `foresight-paths-mainnet-backup` Worker is not the canonical Pi Developer Portal URL or a payment failover.
- [x] Vercel Mainnet prebuilt release workflow `48041011865` completed successfully after staged and canonical-domain smoke tests.
- [x] Optional Gemini live API probe returned HTTP 402; the existing Production secret was left untouched and AI remains restricted until the provider subscription/credit is corrected and runtime-verified.
- [x] Normal Pi identity sign-in requests only `username`; `payments` scope is requested only after the Pioneer explicitly chooses checkout or manual renewal.
- [ ] Owner verifies the canonical domain opens from the registered Mainnet Pi Developer Portal listing on the actual Pi Browser device.

## Production Pi U2A — one product enabled

- [x] Owner reports the Pi Developer Portal Production/Mainnet Incoming Wallet is connected and verified, KYC verified, with a 10,000 Pi U2A cap.
- [x] Vercel Production has the public Mainnet receiving address and server-only Pi Platform API key configured; no secret values or signing material are disclosed.
- [x] Mainnet U2A and entitlement flags are enabled for the single manual-renewal Premium plan.
- [x] Supabase Mainnet private payment-intent and entitlement ledgers are ready; RLS is enabled; anon/authenticated roles cannot execute privileged payment RPCs; service role is authorized.
- [x] Production readiness evidence records `checkoutEnabled=true`, no missing requirements, and server-recorded Mainnet payment evidence; this is aggregate readiness, not proof of the current visitor's session.
- [x] Live Supabase reconciliation: eight completed Mainnet U2A receipts for `monthly-30d` at 1,000 stroops, eight distinct transaction IDs, and eight active/unexpired 30-day entitlements; all eight entitlements link to matching completed receipts for the same Pioneer.
- [x] Six additional payment intents are `approved` but not `completed`; they are not payment receipts and do not grant entitlements.
- [x] The current offer is one-time **0.0001 Pi / 30 days**, manual renewal. It is not native recurring Pi Subscription-contract billing.
- [ ] Owner verifies Pi sign-in and their own entitlement on the current Pi Browser device; do not make another payment merely to repeat an already recorded settlement.
- [ ] Exercise cancellation, rejection, stale/incomplete transaction, duplicate callback, timeout and reconciliation with safe controlled fixtures.
- [x] Pi Mainnet activity API is `connected` with no unavailable sources; indexer resources are healthy and the 15m/1h/24h analytics windows are restored after migration `20261208103238`.
- [x] Production analytics queries were measured under the public `anon` role at approximately 88 ms (overview) and 262 ms (rolling windows); previous windows query was approximately 1,013 ms with temporary-disk spill.
- [x] The payment graph is sourced from successful native-asset Horizon payment operations and is bounded to a 150-row API sample and a 20-account / 36-route rendered graph.
- [x] Supabase Security, Performance and Health advisor checks completed without reported issues.

## PFO economy, Horizon, payouts and contract execution

- [x] Premium U2A does not credit PFO.
- [x] Public readiness reports micro-economy as `simulation_only`; live PFO balances, transfers and Pi top-ups are disabled.
- [ ] PFO top-up needs a separately approved Pi-to-PFO rate, private purchase/credit ledger, refunds/reconciliation and owner authorization. No exchange rate is invented.
- [ ] Marketplace rentals and permanent sales need their own verified Pi/PFO settlement path and creator-rights review.
- [x] Horizon is used for read-only Mainnet ledger/fee observation and fee previews. Pi U2A approval/completion uses Pi Platform API.
- [x] `PLATFORM_FEE_BPS=0`; no app service fee is charged in this release. Network-fee estimates are quote-only.
- [x] A2U payouts, Outgoing Wallet, signing, transfers and x402 settlement remain disabled; an Incoming Wallet does not authorize payouts.
- [x] Native recurring Pi Subscription-contract billing remains disabled; this app's Premium product is one-off U2A with manual renewal.
- [x] PFO tokenization/redemption is not live. Future PiDEX/AMM/Launchpad expectations must not be treated as currently available.

## Agent and smart-contract capabilities

- [x] Five vetted Mainnet templates are available for bounded read-only simulation; uploaded executable scripts and arbitrary external actions are not accepted.
- [x] User-owned reviewed agent profiles and catalogue references support versioned JSON import/export.
- [x] 30,000 catalogue entries exist (10,000 each AI agents, smart-contract blueprints and smart-contract agents), all draft-only and Mainnet/Testnet disabled. They are not 30,000 running agents or deployed contracts.
- [x] Direct calls to the public `agent-workbench` Edge Function now require a current paid Pi or verified Hermes entitlement before any action dispatch; ledger errors fail closed.
- [ ] Hosted arbitrary cloud-agent execution requires a trusted Hermes/SoloHost worker bridge, resource limits, monitoring, independent task attestations and owner approval.
- [ ] Smart-contract compilation, signing, deployment and Mainnet invocation require reviewed artifacts, reproducible builds, network-specific tests and signer/custody approval.
- [x] Hermes heartbeat is liveness-only; automatic PFO rewards remain disabled pending independently verified compute attestations and approval.
- [ ] Marketplace listings/sales/rentals remain unavailable for settlement until pricing, creator consent and payment release gates are implemented and verified.

## Links

- Repository: https://github.com/Ze0ro99/Foresight-Paths-M
- PR #91: https://github.com/Ze0ro99/Foresight-Paths-M/pull/91
- PR #92: https://github.com/Ze0ro99/Foresight-Paths-M/pull/92
- PR #93: https://github.com/Ze0ro99/Foresight-Paths-M/pull/93
- PR #94: https://github.com/Ze0ro99/Foresight-Paths-M/pull/94
- Merged PR #147 (Anthropic/Obsidian integration policy): https://github.com/Ze0ro99/Foresight-Paths-M/pull/147
- Merged PR #148 (Hermes local skills): https://github.com/Ze0ro99/Foresight-Paths-M/pull/148
- Merged PR #149 (Pi payment provenance / health metadata): https://github.com/Ze0ro99/Foresight-Paths-M/pull/149
- Current Mainnet CI #991: https://github.com/Ze0ro99/Foresight-Paths-M/actions/runs/47865828656
- Vercel Production release #815: https://github.com/Ze0ro99/Foresight-Paths-M/actions/runs/47866210094
- Cloudflare Mainnet backup workflow #166: https://github.com/Ze0ro99/Foresight-Paths-M/actions/runs/47866209709
- Latest Vercel deployment: https://foresight-paths-mainnet-c15ezgxf7-ze0ro99s-projects.vercel.app
- Pi payment readiness: https://foresight-paths-mainnet.vercel.app/api/pi/feature-readiness
- Agent / contract catalogue: https://foresight-paths-mainnet.vercel.app/agents/catalog
- U2A readiness: [MAINNET_PAYMENT_SUBSCRIPTION_READINESS.md](MAINNET_PAYMENT_SUBSCRIPTION_READINESS.md)
- PFO/Hermes economy: [PFO_HERMES_PRODUCT_ECONOMY.md](PFO_HERMES_PRODUCT_ECONOMY.md)
