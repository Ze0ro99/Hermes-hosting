# Mainnet Production Evidence — 2026-12-08

Audit timestamp: 2026-12-08 10:44 UTC. This evidence snapshot records the exact deployed source and the read-only checks performed against GitHub, Vercel and Supabase. Counts and rolling-window metrics are time-bound observations, not service-level guarantees.

## Exact source, CI and release

- Repository: `Ze0ro99/Foresight-Paths-M`, default branch `main`.
- Deployed source SHA: `8d850074be8272aa584a7938da7a71ebe1cbc515338a6c90c60e4b116bd6ebef`.
- PR #157 aligned migration history; PR #161 corrected health capability metadata; PR #162 added the bounded Mainnet payment-flow graph; PR #163 optimized the Mainnet analytics views to prevent PostgREST statement timeouts.
- Mainnet CI run `48040752373`: success for the exact source SHA.
- Vercel prebuilt production workflow `48041011865`: success; exact source selected, candidate built and smoke-tested, promoted, and canonical production routes passed their post-promotion checks.
- Cloudflare backup deployment workflow `48041011754`: success; isolated Worker candidate smoke-tested, promoted to 100%, and stable Worker production routes passed.
- Hermes Foresight MCP Production Smoke run `48041304356`: success.
- GitHub Release workflow run `48041304096`: completed, but did not create a new release because `v2.0.13` was still the configured package version at the audit snapshot. This release PR prepares `v2.0.14` for the next verified production deployment.
- No secrets, Pioneer UIDs, transaction IDs, or private payment-ledger rows are included in this document.

## Vercel Production deployment

- Deployment ID: `dpl_Gzygk6C3nJUYMbidxzT6Eq7qyAm2`.
- State: `READY`, target: Production.
- Deployment URL: https://foresight-paths-mainnet-219w6fvtd-ze0ro99s-projects.vercel.app
- Canonical URL: https://foresight-paths-mainnet.vercel.app
- Canonical aliases include `foresight-paths-mainnet.vercel.app` and `foresight-paths-mainnet-ze0ro99s-projects.vercel.app`.
- Vercel deployment inspector: https://vercel.com/ze0ro99s-projects/foresight-paths-mainnet/dpl_Gzygk6C3nJUYMbidxzT6Eq7qyAm2
- Post-promotion HTTP 200 checks: `/`, `/privacy`, `/api/health`, `/api/news`, `/api/intelligence/overview`, `/api/global-sense`, `/validation-key.txt`, `/api/pi/verify`, and `/api/pi/feature-readiness`.
- Health status is `operational_with_restricted_features`; application is `ok`. Agent capability is explicitly `user_triggered_read_only_simulation`; external actions and server wallet signing remain disabled.
- AI is `configured_not_runtime_verified`. A configured key/model and a successful application deployment do not prove that an external Gemini request is currently billable or successful.

## Cloudflare backup Worker

- Stable Worker URL: https://foresight-paths-mainnet-backup.kamelkadah910.workers.dev
- Version ID: `07b04af4-84bd-44f6-a66c-5017590dabf9`.
- The workflow promoted this smoke-tested version to 100% of Worker traffic and confirmed HTTP 200 for `/`, `/privacy`, `/api/health`, `/api/pi/verify`, and `/validation-key.txt`.
- The Worker is a separate backup host. It is not the canonical Pi Developer Portal origin and has not been proven as a full Pi Browser checkout failover. Do not infer payment capability parity from its basic smoke tests.

## Pi Mainnet indexer and analytics

- Public Mainnet Horizon indexer: healthy for both `operations` and `transactions`; latest sync timestamps at audit time were approximately `2026-12-08T10:44:02Z`, with no last error code.
- Latest API sample at `2026-12-08T10:44:04Z`: latest closed ledger `30158665`, protocol version `28`; API status `connected`, `unavailable=[]`.
- The 24-hour indexed window at that sample contained 94,348 successful operations and 89,536 payment operations; observed native payment volume was 11,148,606.556288 Pi. The sample represented 10,183 distinct sender account addresses and 15,497 distinct receiver account addresses (addresses, not verified people). This is a rolling indexed window, not total supply, a wallet balance, or a prediction.
- The API returned a bounded sample of 150 successful native payment operations for the graph. The UI limits the visual graph to 20 accounts and 36 routes to bound rendering work. Animated movement visualizes indexed records; it is not a live transaction stream.
- Coverage mode remains `recent-window-bootstrap-plus-cursor-sync`; full historical archive is false. The indexer does not store complete transaction envelopes, sign/submit transactions, deploy smart contracts, or execute agents.

## Analytics timeout remediation

- Production had PostgREST SQLSTATE `57014` statement timeouts when reading `pi_chain_network_overview` and `pi_chain_activity_windows`, while both underlying indexer resources were healthy.
- PR #163 replaced the repeated window expansion and redundant scans with bounded aggregate queries and per-account last-seen rollups. Both views remain `SECURITY INVOKER` and preserve their public output contract.
- The migration was first tested in a rolled-back transaction. The old and replacement views returned identical rows (zero differences in both `EXCEPT ALL` directions).
- Applied Supabase migration: `20261208103238 optimize_pi_mainnet_analytics_views`.
- Post-apply `EXPLAIN ANALYZE` under the public `anon` role: overview approximately 88 ms; three-window view approximately 262 ms. The previous three-window plan was approximately 1,013 ms and spilled roughly 25 MB to temporary storage. The new plan uses in-memory hash aggregation with no comparable external sort spill.
- Post-migration PostgREST log query for the immediate verification window returned no matching HTTP 500 / statement-timeout events.
- Supabase Security, Performance and Health advisor checks completed with no reported issues.

## Pi U2A Premium checkout and entitlements

- Production checkout remains one app-defined U2A pass: 0.0001 Pi (1,000 stroops) for 30 days, manual renewal. This is not native recurring billing.
- Read-only Supabase reconciliation: 8 completed payment intents with 8 distinct transaction IDs; 8 active, unexpired entitlements; all 8 entitlements join to a completed payment for the same Pioneer.
- 6 other payment intents are still `approved`, not `completed`; they do not count as completed receipts and do not grant entitlement.
- Private payment rows, Pioneer UIDs and transaction IDs are excluded from this evidence.
- The live readiness record proves that at least one Pi Platform Mainnet U2A payment was completed and read back. It does not prove the identity, session or entitlement of the current visitor in Pi Browser.
- `PLATFORM_FEE_BPS=0`. No platform service fee is charged by the current production configuration.
- A2U payouts, server-side wallet signing, transfers, x402 settlement, PFO top-ups/redemption and marketplace Pi/PFO settlement remain disabled.

## Agents, catalogue and Hermes readiness

- Five approved templates remain eligible for bounded, user-triggered, read-only prototype/demo simulations with no external credentials.
- Live Supabase counts: `user_agents=0`, `agent_runs=0`; no claim is made that deployed cloud agents or autonomous runs exist.
- The 30,000 catalogue rows remain `available_draft` and `awaiting_owner_approval`: 10,000 `ai_agent`, 10,000 `smart_contract`, and 10,000 `smart_contract_agent`. None are enabled for Testnet or Mainnet, and none have approved pricing.
- Content quality audit: each catalogue kind's 10,000 entries shares one common prompt blueprint. All 10,000 smart-contract rows share the same 284-character Soroban `version()` scaffold. These are draft reference rows, not 30,000 unique compiled agents/contracts.
- Hermes reward policy remains disabled; approval fields are unset. No Hermes runtime devices, receipts, attestations or reward-ledger rows were present. Rewards must not be enabled without owner-approved policy and trusted task attestation because activation creates PFO liabilities.
- Referral snapshot: 25 profiles, 0 referrals and 0 referral rewards. No referral milestone has been earned in this snapshot.
- Creator ownership verification remains unconfirmed; no owner attestation or rights evidence is inferred from catalogue rows.

## Remaining owner-dependent gates

1. Gemini: public health remains `configured_not_runtime_verified`. The existing Vercel Production secret was preserved; verify the owning Gemini API project’s billing/quota and perform a live authenticated provider smoke test. Never paste the key into chat or source control.
2. Pi Browser: the owner must verify the currently signed-in Pioneer identity and that Pioneer’s own entitlement through the registered Mainnet app on the actual Pi Browser device. Do not submit another payment merely to repeat an already recorded settlement.
3. Hermes/PFO: explicit owner approval of reward parameters, trusted attestation source, refunds/reconciliation and reward liability controls is required before activation.
4. Agents/contracts: catalogue items require differentiated specifications, source code, tests, security review and rights/price approval before promotion. Draft rows must not be marked deployable merely to satisfy a catalogue count.
5. Pi Next: real app screenshots, the short demo video, team registration and final Developer Portal submission remain owner-operated steps.

This document is an operational evidence snapshot. It does not represent Pi Network endorsement, independent smart-contract audit, legal ownership verification, or a guarantee of future service availability.
