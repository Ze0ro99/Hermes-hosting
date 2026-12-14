## [2.0.28] — 2026-12-14

### Added
- Add evidence-backed Pi and agent activity provenance to the Mainnet Observatory, using bounded public samples and privacy-preserving receipt fingerprints.
- Add nine independent portal extraction blueprints, shared UI/brand rules, source-reuse inventory, and cross-repository platform contracts. The destination repositories remain pending separate provisioning.

### Improved
- Keep public Simple Mode maps source-backed and distinguish observed events from approximate, uncalibrated scenario weights; keep Pro-only workspace data behind the server-verified entitlement path.
- Add an evidence-backed activity flow graph and keep public Observatory output limited to bounded, privacy-safe fields.
- Standardize consumer-facing economy terminology on Pi, PFO and PFOs; PFO/PFOs remain internal accounting units, not transferable on-chain assets.
- Exclude Cloudflare Preview events from Mainnet Production exception reporting.
- Keep the Mainnet production and backup Worker releases staged from the same reviewed source commit.

### Security
- Make the verified Pi receipt provenance view invoker-secure and inaccessible directly to anon and authenticated.
- Restrict the view's service_role grant to SELECT only, and query it only from the server-side Mainnet activity route using the validated server-only Supabase credential.
- Retain only receipt/transaction provenance fingerprints in the public projection; raw memo text, raw signatures, transaction envelope data and private Pioneer identifiers are not exposed.

### Financial and operational boundaries
- Pi checkout remains the one-time 30-day U2A pass at 0.0001 Pi with manual renewal; it is not native recurring billing.
- A2U payouts, app-side wallet signing, outgoing transfers, x402 settlement, PFO/PFOs grants/top-ups/transfers/redemption, marketplace settlement and token issuance remain disabled.
- Agent Workbench remains Pioneer-triggered read-only simulation; external actions and wallet signing remain disabled. Smart contracts remain draft-only.
- Observatory coverage is a recent rolling window plus cursor sync, not a complete historical archive. The 15-minute and 1-hour activity windows remain deferred. Public 24-hour chain totals are network activity, not Foresight revenue.

### Validation
- This release candidate must pass exact-head Mainnet CI, Cloudflare Preview, staged Vercel Production deployment, Primary/Backup Worker smoke tests and canonical-domain health checks before publication.

## [2.0.27] — 2026-12-13

### Improved
- Mark map forecast percentages as approximate heuristic scenario weights and show an explicit uncalibrated-model disclaimer in all five supported application languages.
- Add a maintained source registry for the external feeds, public APIs, application endpoints and data-safety boundaries used by Mainnet.

### Safety and scope
- Live source observations remain distinct from model-generated scenario branches; displayed scenario weights are not calibrated real-world probabilities.
- Binance 24-hour indicators remain external exchange movements only, not PI/PFO prices or application revenue.
- No payment, transfer, wallet signing, A2U payout, x402 settlement, PFO/PFOs issuance or settlement, autonomous agent action, or smart-contract deployment is enabled by this update.

### Validation
- Run the exact-head Mainnet CI and staged Vercel / Cloudflare production deployment gates before publishing the release.

## [2.0.26] — 2026-12-12

### Added
- Publish the localized 72-hour recovery and launch announcement in the main workspace and shared portal frame, covering the intelligence map, local 4D view, subscriber agent prototypes, usage limits, and wallet access in Arabic, English, French, Indonesian and Vietnamese.
- Grant a one-time three-day recovery extension to every active, paid Pi Mainnet monthly entitlement eligible on 2026-12-12. Record each gift in a private idempotent audit table and update the associated payment receipt expiry.

### Clarifications and safety
- The recovery gift changes only the application entitlement expiry; it does not create a Pi payment, internal balance, token, transfer or withdrawal.
- Agent workbench remains Pioneer-triggered read-only simulation with the existing Premium quota. External actions, wallet signing, outgoing Pi transfers, on-chain PFO minting and marketplace settlement remain disabled.
- PFO/PFOs wallet values remain internal application accounting units. No general Pi top-up, Pi-to-credit conversion, or in-app Pi transfer route is enabled in this release.
- Global news and hazard coverage remains source-dependent and can be partial or delayed. Scenario indicators are exploratory heuristics, not statistically calibrated forecasts or guaranteed price/collapse predictions.

### Validation
- Verify the Mainnet gift audit records and corresponding subscription/payment expiry updates after the migration.
- Validate source status and freshness on the live global-sense and intelligence-overview endpoints before release promotion.

## [2.0.25] — 2026-12-12

### Added
- Add a private Foresight Wallet portal with Pi-session verification, read-only internal PFO/PFOs balances, accounting-ledger history, completed Pi subscription receipts, and Premium entitlement status. Wallet data is queried server-side using the private Supabase key and scoped to the authenticated Pi UID.
- Add an opt-in Pi public wallet-address connection using the Pi Browser `wallet_address` scope. The address remains in page memory only and is not stored by Foresight.
- Expose all eight database-approved Mainnet read-only agent prototypes in the marketplace UI, including financial-distress media triage, global news topic coverage and source freshness audit. Keep market-risk forecasting hidden until a licensed market-data connector exists.
- Increase server-enforced Premium workbench capacity to 100 read-only simulation runs per 24-hour account window, with a 10-second minimum interval, and up to 50 saved agent profiles. The limits are checked after the private Pi/Hermes entitlement gate and reported back to the subscriber UI.
- Keep MapLibre as the default intelligence-map renderer and add a regression contract for the production map and Command Center 4D Neural Engine mount.

### Safety and limits
- Agent execution remains a Pioneer-triggered read-only simulation. External actions, autonomous execution, wallet signing, outgoing Pi transfers, withdrawals, on-chain PFO minting and marketplace PFO settlement remain disabled.
- PFO/PFOs wallet values remain internal application accounting units, not Pi balances or transferable on-chain tokens. No balances or ledger rows are seeded or modified.
- The Pi wallet-address link is opt-in and session-only. No seed phrase/private key is collected, stored, or exposed; no transaction submission is implemented.
- No Supabase subscription ledger, payment record, user wallet row or existing Pioneer data is modified by this release.

### Validation
- Exact-head Mainnet CI covers dependency audit, lint, unit/contract tests, TypeScript, Supabase Edge Function validation and production build.
- Cloudflare Preview and staged Mainnet deployment must pass the standard smoke tests before promotion; GitHub Release publication remains gated on Vercel Production promotion and canonical-domain smoke tests.

## [2.0.24] — 2026-12-12

### Improved
- Pause Service Status health and Pi network-readiness polling while the browser tab is hidden; refresh on visibility return and prevent overlapping requests.
- Give every Cloudflare pull-request Preview a deterministic, valid per-PR `workers.dev` canonical origin while preserving Testnet and Supabase Dev isolation.

### Release scope
- Includes the production Service Status polling improvement from #234 and the Preview-origin correction from #235.
- No Supabase schema/data migration, Pi payment or entitlement change, wallet signing, outgoing transfer, A2U, x402 settlement, PFO settlement, autonomous agent action, or smart-contract deployment is introduced.
- GitHub Release publication remains gated on exact-commit Mainnet CI, a successful Vercel Production promotion, and canonical-domain smoke tests.

## [2.0.23] — 2026-12-11

### Improved
- Replace Pi Mainnet heartbeat's expensive rolling-window and overview reads with bounded latest-ledger and indexer-status queries. Require both core indexer resources and validate freshness before reporting a live state.
- Defer rolling activity windows and unavailable 24-hour aggregates explicitly instead of presenting stale or synthetic zero values. Keep the Observatory and network-insight recommendations aligned with partial-data availability.
- Harden the public, nine-tool, read-only MCP endpoint for Streamable HTTP JSON-RPC notifications, including `notifications/initialized` without a request ID, while still requiring IDs for ordinary requests.
- Clarify that public Hermes MCP access does not require private device pairing; keep signed device liveness and pairing status Pioneer-private.

### Validation
- Mainnet CI, dependency audit, lint, unit tests, SoloHost validation, TypeScript, Supabase Edge Function checks, and production build passed on the merged commit.
- Vercel Production, Cloudflare primary Worker and Cloudflare backup Worker were staged, smoke-tested and promoted on the same commit; all three public `/api/health` endpoints returned HTTP 200.
- Production MCP initialize, initialized notification, ping, tools/list and all nine bounded read-only tool calls passed.
- No Supabase schema/data changes, payment activation, wallet signing, outgoing transfers, A2U, x402 settlement, autonomous agent execution or smart-contract deployment were enabled.

## [2.0.22] — 2026-12-11

### Added
- Add global administrative boundary overlays to the OpenFreeMap / OpenMapTiles vector map: enhanced country outlines at world zoom, local administrative subdivisions at closer zooms, and dashed disputed-boundary styling. Keep the classic country-polygon fallback explicitly labelled as Africa-only.
- Add descriptive Observatory charts for six UTC timestamp buckets, live signal distribution by source and signal domain, plus data-integrity indicators for timestamp and coordinate completeness, recognized provider families and records observed within 24 hours.
- Add source and model interpretation notes that distinguish current snapshot counts and completeness metrics from historical incident rates, global geographic coverage, provider credibility and calibrated forecast probabilities.

### Validation
- Add deterministic unit and UI contract tests for boundary-layer configuration, MapLibre source guards, time-bucket aggregation, provider/category distributions and data completeness.
- Verify exact-head CI, Cloudflare Preview, Vercel build, Cloudflare and Vercel staged Mainnet promotion, stable-domain smoke tests and Hermes MCP read-only production smoke.
- No database schema or Supabase function changes; no wallet signing, transfers, contract deployment or payment activation.
## [2.0.21] — 2026-12-10

### Added
- Add a localized in-app release announcement for new map, source coverage, news and analytical indicator improvements. It is shown per visitor for up to 72 hours from first display and can be dismissed; the timer is client-local and does not claim a server-enforced campaign start.
- Expand the bounded RSS fallback to BBC World, Technology, Business, Science & Environment, Health and Middle East feeds plus Al Jazeera, DW, The Guardian, NPR and France 24; update API normalization, regression tests and a review-only source-registry migration to preserve accurate publisher/fallback attribution. Existing XML response-size/time bounds and URL deduplication remain in place; this broadens publisher/topic discovery but does not certify editorial independence or guarantee provider availability.
- Add a detailed read-only Hermes volunteer onboarding brief with exact safety boundaries, test checklist, evidence expectations and a report template.

### Limitations
- News source expansion is implemented in the Edge Function source but is not live until the approved Supabase deployment workflow deploys it. No Production Edge Function was deployed in this change.
- The 72-hour announcement starts on each browser's first display and is stored locally; clearing browser storage can reset its timer. It is not a centrally scheduled 72-hour campaign.
- Pi Browser/device end-to-end verification and live upstream RSS health checks still require a separate approved preview/test run.

# Changelog

## [2.0.20] — 2026-12-08 (candidate; depends on v2.0.19 integration PR)

### Added
- Add a browser-only native WebGL 4D Neural Engine to the Command Center, driven by the currently available Observatory telemetry snapshot.
- Map source-to-analysis-to-draft flow to X, heuristic risk to Y, visual layering to depth/Z, and animated time to T; add phase filters and local .canvas / .md exports.
- Generate draft-only agent and hash-only Soroban concept metadata when the heuristic Rnext threshold or an explicitly paired Hermes telemetry flag is reached.

### Safety and performance
- No new third-party runtime, provider, database migration, or production data write is introduced.
- Unknown/unavailable source feeds never contribute live counts; filaments are visual cues and are not individual records, causal proof, Pi transaction pulses, or calibrated probabilities.
- Cap the visual thread budget at 72, device pixel ratio at 1.5, frame rate at 30 FPS; respect reduced-motion, hidden-tab and Save-Data modes.
- No agent execution, contract signing/deployment, wallet transfer, rental settlement, or automated response is enabled.

### Validation
- Add pure-model tests for source-status filtering, density cap, trigger conditions, Hermes flag semantics and draft-only output.
- Exact-head CI and physical Pi Browser/WebGL performance smoke remain required before release.

## [2.0.19] — 2026-12-08

### Added
- Add saved, no-charge marketplace rental previews with deterministic PFO accounting allocation and server-restored preview history. Real PFO rental and permanent-sale settlement remain behind a strict server-only default-off gate.
- Link selected Observatory risk indicators to parent/child events and nearby source context; expose partial-input coverage and timestamp-basis-safe velocity with 15-minute/45-minute comparison.
- Keep link-analyzer recommendations usable without Gemini by returning a clearly labelled deterministic passive-scan roadmap after Pi identity, entitlement and quota checks.
- Add exact integer PFO planning-budget allocation across discovery, implementation, security/integration, validation and handover; this is not wallet funding or a debit.
- Allow rejected governance proposals to be re-submitted as new proposal rows while preserving prior ballots; show separate owner, security, staging and release gates after a majority.
- Generate source-linked, manual CISA KEV defense drafts for selected CVEs, including asset-exposure confirmation, remediation planning and validation tasks.
- Expand Pi Mainnet network suggestions into actionable, evidence-scoped agent and hash-only Soroban contract draft specifications.

### Safety and activation boundaries
- Approved governance proposals remain `not_executed`; no autonomous execution, contract signing/deployment or transaction submission is enabled.
- CISA KEV membership is global evidence, not proof of local asset exposure; response tasks are manual and owner-approved.
- Pi network recommendations remain `draft_only` and preserve the recent-window/sample coverage boundary.
- PFO settlement remains disabled until independent funding provenance, wallet/ledger reconciliation, creator consent, abuse controls and owner release approval are complete. No test balances are seeded.
- Gemini AI runtime remains subject to provider billing/quota; deterministic fallback is not represented as Gemini output.

### Validation
- Integrated exact-head CI covers all 611 tests plus lint, TypeScript checks, Supabase Edge Function validation and production build. Re-run required after the release version bump before merge.
- Production deployment, Cloudflare backup promotion, Hermes smoke and release publication are gated on successful Mainnet CI and post-promotion checks.

## [2.0.18] — 2026-12-08

### Added
- Add a dedicated workspace PFO economics calculator with neutral zero assumptions, operating break-even, payback, and 50/100/150% volume scenarios. PFO remains a planning unit; no wallet is charged or reserved.
- Add Link Analyzer plan economics using user-entered cost, revenue confidence, risk-adjusted revenue, profit/loss, ROI, proposed PFO budget, and draft agent-role suggestions.
- Add Pi-authenticated governance voting through an atomic database RPC with four distinct voters, strict majority, tie deferral, duplicate-vote rejection, and explicit non-execution.
- Add server-side post-quantum envelope support using native ML-KEM-768 with HKDF-SHA-256 and AES-256-GCM, context binding, and tamper checks. No production keys are generated or stored.
- Expand selected map-event risk context with timestamps and velocity change; expand Pi Mainnet network analytics and layered operator-run cyber-defense playbooks.

### Security and activation boundaries
- Governance RPC migrations and Agent Workbench function version 13 are deployed to Supabase Production; the existing proposal remains open and not executed.
- PFO wallet/rental RPCs remain available, but Production currently has no positive PFO wallet balances, creator ownership/permission records, or published rental listings. No balances or assets were seeded.
- Post-quantum envelope support is a server-side primitive only; production KMS/HSM key custody and independent cryptographic review are prerequisites before encrypting live sensitive records.
- Cyber-defense playbooks are advisory operator procedures, not autonomous containment. Pi network analytics remain bounded to the indexer's sampled/recent coverage.

### Validation
- Exact-head CI and protected Preview passed for the feature PRs; Production route smoke tests returned HTTP 200 after promotion.
- Governance E2E was run in development in a rollback-only transaction: 3–1 approval, 2–2 tie deferral, 1–3 rejection, duplicate vote rejected, execution state stayed `not_executed`.
- Native Node.js ML-KEM-768 key generation, envelope round-trip, context mismatch, and tamper rejection passed in CI.


## [2.0.17] — 2026-12-08

### Added
- Add focused Observatory risk indicators that follow the selected map event or source signal, preserve source-supported values, and keep forecasts and symbolic markers separate from observed-event scoring.
- Add an adaptive HTML Canvas neural-filament layer behind the existing React Flow graph. Source records and scenario values control bounded visual density; selecting a source node highlights its strands, and pointer movement gently influences curve geometry.

### Improved
- Bound rendering to at most 72 filaments and 30 FPS, scale source density logarithmically, cap device pixel ratio on constrained devices, and pause animation for reduced-motion, Save-Data, hidden-tab, and off-screen states.
- Label analytical indicators as heuristic proxies and filament strands as visual cues only; they are not calibrated probabilities, Pi transactions, live network connections, or agent execution flows.

### Operations and limits
- Mainnet release commit `1d53997acadd6c0b259878f624db92ef450b6faef38bbc6d7b95e1de4b58163a` passed exact-head CI run #1089, Vercel Production workflow #912, Cloudflare backup workflow #188, and Hermes read-only Production smoke #19.
- Vercel Production deployment `dpl_8fcPuGCEx3QoT6PHqPXPmrmyowJc` is READY at `https://foresight-paths-mainnet.vercel.app`; canonical post-promotion smoke checks returned HTTP 200 for `/`, `/privacy`, `/api/health`, `/api/news`, `/api/intelligence/overview`, `/api/global-sense`, `/validation-key.txt`, `/api/pi/verify`, and `/api/pi/feature-readiness`.
- Cloudflare backup Worker version `42586d15-d86d-45ba-9565-ac1141ec4343` was candidate-tested, promoted to 100%, and passed the stable Worker route smoke tests at `https://foresight-paths-mainnet-backup.kamelkadah910.workers.dev`.
- No Supabase schema/data changes were required. No Pi payment, wallet signing/transfer, A2U, PFO/PFOs settlement, x402 settlement, native recurring subscription, or autonomous agent execution flags were enabled by this release.

## [2.0.16] — 2026-12-08

### Added
- Persist an immutable Pi Mainnet Horizon fee-estimate snapshot against an already-approved U2A monthly payment intent. The snapshot records the base/p50/p95 statistics, selected estimate basis, Horizon ledger reference, and server quote time; it is audit metadata, not a debit or fee override.
- Restrict the fee-snapshot RPC to Supabase `service_role`, lock the matching approved payment intent by owner UID and payment ID, and make retries idempotent.
- Require the staged Vercel Production release gate to verify Mainnet U2A checkout configuration, approval flags, payment/entitlement ledger reachability, and completed Pi Platform read-back evidence before promotion.

### Improved
- Refresh the PiOS/Mainnet readiness and payment release documents using the current production hostname and the live ledger counts.
- Keep the paid monthly product clearly described as a one-time 0.0001 Pi / 30-day U2A pass with manual renewal; native recurring contracts are not enabled on Mainnet.
- Keep A2U, wallet transfers, marketplace settlement, x402 settlement, and PFO/PFOs issuance/redemption disabled until separately approved and end-to-end tested.

### Operations and limits
- Mainnet commit `a14b826fe3ad7c854e9cee225f6bf3e7963bf022ca3562f3616c69777a39cce5` passed CI, Hermes MCP Production Smoke, Vercel staged/canonical route smoke, and Cloudflare backup Worker candidate/stable smoke.
- Vercel Production deployment `dpl_5hyrCvoVytZgakdV9e5WJUk8uPQv` was promoted to `https://foresight-paths-mainnet.vercel.app`.
- Cloudflare backup Worker version `147add3a-9381-411b-bc15-b95df3c6a6d7` passed its backup route smoke test. Its Pi payment and entitlement flags remain disabled; it is not a checkout failover.
- Supabase migration `20261208130000_pi_subscription_fee_estimate_snapshot` was applied. The private payment ledger still contains eight completed Mainnet U2A payments and eight active unexpired entitlements. Existing rows were not rewritten; fee snapshot rows will be created only for a future approved U2A event.
- Gemini fallback probe returned HTTP 402; the existing Vercel Production secret was left untouched. Gemini-powered analysis may remain quota/credit restricted.
- The marketplace has no published Pi-settled listings/sales/rentals yet. Agent Workbench remains read-only/simulation and the eight monitored templates remain prototypes, not autonomous agents.

## [2.0.15] — 2026-12-08

### Added
- Added three source-aware, read-only Mainnet quality monitors: Financial Distress Signal Watch, Global News Trend Watch and Source Freshness Auditor.
- Added regression tests and an activation pack documenting data provenance, prototype capability boundaries and deployment gates.

### Improved
- Expanded the database-enforced Mainnet prototype allowlist from five to eight reviewed templates. The migration replaces the allowlist constraint transactionally and fails closed unless exactly eight approved templates are enabled.
- Deployed Agent Workbench Edge Function version 12 with the new monitor runtimes.

### Operations and limits
- PRs [#165](https://github.com/Ze0ro99/Foresight-Paths-M/pull/165) and [#166](https://github.com/Ze0ro99/Foresight-Paths-M/pull/166) were merged after exact-head CI checks passed.
- Supabase migration `20261208120000_enable_safe_quality_monitor_agents` was applied and the eight approved prototype templates were verified in Production.
- Vercel Production deployment `dpl_8jpY1ti8xb8v4aQ6iptdMCxZgoA8` was promoted from commit `1d0764c860a5c9862465a3e47ca4d8dfd9534350748ea022cb35e83551221a11`; staged and canonical-domain route checks passed.
- Cloudflare backup Worker version `8c30d5bf-6ac0-41d5-b1d2-53144b24513f` was candidate-tested, promoted to 100% and passed stable-host route smoke tests.
- Hermes MCP Production Smoke passed against the stable MCP endpoint. This verifies public MCP transport and read-only tools, not Pioneer sign-in or the complete SoloHost lifecycle on a user device.
- The five existing and three new Mainnet-enabled templates remain qualitative/read-only prototypes. The 30,000 catalogue records remain draft references, not active agents.
- `market-risk-monitor` remains disabled. Pi wallet payments, A2U, transfers, signing, rewards, PFO/x402 settlement and autonomous external actions remain gated off. Micro-economy remains simulation-only.
- BBC, CISA KEV, USGS and NASA EONET have recent successful refreshes. GDELT has a timeout and GDACS, WHO and NASA CNEOS have intermittent timeout history; source completeness is therefore not claimed.

## [2.0.14] — 2026-12-08

### Added
- Added the bounded Pi Mainnet native-payment flow graph to the Observatory, backed by successful native payment operations from the public Horizon indexer.
- Corrected health capability reporting so agent runs are described as Pioneer-triggered, read-only simulations rather than preview-only or autonomous execution.
- Added the 8 December Mainnet production evidence snapshot, including deployment provenance, current operational boundaries and payment/indexer reconciliation.

### Improved
- Reworked `pi_chain_network_overview` and `pi_chain_activity_windows` into bounded aggregate views to prevent PostgREST statement timeouts. The views preserve their public column contract and `SECURITY INVOKER` semantics.
- Reduced the 24-hour analytics window query from approximately 1,013 ms to 262 ms in a read-only `anon`-role plan, with no comparable external sort spill.
- Kept the graph response sample bounded and the rendered graph capped to 20 accounts and 36 routes.

### Operations and limits
- Mainnet CI run `48040752373` passed on deployed SHA `8d850074be8272aa584a7938da7a71ebe1cbc515338a6c90c60e4b116bd6ebef`.
- Vercel Production deployment `dpl_Gzygk6C3nJUYMbidxzT6Eq7qyAm2` was promoted only after staged and canonical-domain HTTP 200 checks.
- Cloudflare backup Worker version `07b04af4-84bd-44f6-a66c-5017590dabf9` was smoke-tested and promoted to 100%; it remains a separate backup host, not proven Pi Browser checkout failover.
- Supabase migration `20261208103238_optimize_pi_mainnet_analytics_views` was applied. The production analytics endpoint returned `connected` with no unavailable sources after the migration.
- Current ledger, agent, catalogue, payment and reward limits are recorded in [Mainnet Production Evidence — 8 December 2026](docs/MAINNET_PRODUCTION_EVIDENCE_2026-12-08.md).
- The 30,000 catalogue records remain draft references, not 30,000 unique deployed agents/contracts. Hermes rewards, A2U, transfers, x402, PFO settlement and smart-contract deployment remain disabled.
- Gemini remains configured but not runtime-verified; a successful application deployment is not proof of provider billing or quota availability.

## [2.0.13] — 2026-12-06

### Added
- Added private, Pi-UID-owned Pro analysis history with a server-verified Pi session and active-entitlement gate.
- Added a localized history panel for English, Arabic, French, Indonesian and Vietnamese.
- Added bounded allow-list storage, credential/email/precise-location redaction, no-store API responses, and 30-day retention with scheduled cleanup.

### Security
- History lives in the non-exposed Supabase private schema; RLS is enabled and only service_role can access the history RPCs.
- Existing public/demo history tables, Pi payments, subscriptions, entitlements, wallets, marketplace records and PFO accounting remain unchanged.
- Snapshot persistence is best-effort and cannot block a successful AI analysis.

## [2.0.12] — 2026-12-06

### Added
- Added a read-only Pi Mainnet protocol readiness endpoint that reports the protocol version observed from the newest Pi Horizon ledger, without claiming that upstream Stellar capabilities are enabled on the Pi fork.
- Added a compatibility checklist for Protocol 28/29/30, XDR/address handling, and future Soroban integration gates.

### Improved
- Added a localized deterministic roadmap fallback when Gemini cannot complete a passive-scan recommendation request. Supported requested locales are English, Arabic, French, Indonesian and Vietnamese.

### Safety
- The protocol readiness route is read-only. It does not enable Soroban deployment, wallet signing, A2U transfers, or x402 settlement.
- Existing Pi Mainnet U2A subscriptions, payment intents, entitlements, and user financial records are unchanged. No API secrets or provider quotas were consumed by these changes.

## [2.0.11] — 2026-12-06

### Improved
- Updated the default Gemini fallback from `gemini-3.1-flash-lite` to the current stable `gemini-3.5-flash-lite` model, preserving the primary `gemini-3.8-flash` model and bounded single retry behavior.
- Added/updated regression assertions so fallback configuration and retry routing stay aligned with the current model IDs.

### Safety
- This is a server-side model configuration improvement only. No API keys, billing settings, user records, Pi payment flows or Mainnet settlement gates are changed.
- A live Gemini API call still requires a configured server-side key and runtime verification; CI cannot prove the external provider credential or quota is valid.

## [2.0.10] — 2026-12-06

### Added
- Read-only Pi Mainnet Horizon `/fee_stats` estimate in the Premium checkout panel, localized in English, Arabic, French, Indonesian and Vietnamese. The estimate is displayed separately and is never added to the fixed 0.0001 Pi one-time pass or passed as a Pi SDK fee override.
- SHA-256-safe, exact-head CI-gated Vercel Preview deployment for the contribution branch, with Production deployment staged and smoke-tested before promotion.

### Fixed
- Pi verification status now distinguishes a prior Pi Platform-completed payment that was read back from Mainnet from the identity/session of the current visitor. An existing payment record no longer causes the endpoint to claim that a first live transaction is still unverified.

### Operations and limits
- Exact Mainnet CI for the deployed application commit `e06702b79b7c748d42566b3065daadc4ad0ce3a87ba82a0b7142ff2ed4f0cb61` passed 413 tests with 0 failures, dependency audit, ESLint, TypeScript, Deno, Supabase Edge checks and Next.js production build.
- Vercel Production deployment `dpl_6WNSQUxBYmd72kPCK6k6pAaC3q18` was promoted only after all staged route smoke tests returned HTTP 200; the canonical production domain passed post-promotion checks.
- Cloudflare backup Worker version `5eb91aa5-e634-464f-8909-98bc8e48b55c` was candidate-tested, promoted to 100% and passed stable-host smoke tests. Vercel remains the primary Pi Developer Portal origin.
- Production currently supports the one-time U2A Premium pass for 30 days with manual renewal. The network-fee value is an estimate; Pi Wallet remains authoritative for the final signing cost.
- A2U payouts, wallet signing/transfers, native recurring billing, x402 settlement, live marketplace settlement and PFO conversion remain disabled. Agent templates remain draft-only and the micro-economy remains simulation-only.

## [2.0.9] — 2026-12-06 (released)

### Added
- Pi Mainnet U2A checkout for a one-time Premium pass: 0.0001 Pi for 30 days, manually renewed. Approval, completion/read-back, private payment-intent ledger, and idempotent entitlement delivery are configured in Production.
- Versioned JSON import/export for user-owned reviewed agent profiles. Bundles contain only an approved template key, profile name, and mission; imports are rechecked against the Mainnet template allowlist.
- Versioned smart-contract/agent catalogue reference bundles. Imports are revalidated against the existing Mainnet catalogue and saved as private draft references only.
- Release and readiness evidence for the Incoming Wallet, Production payment flags, Supabase payment ledger, and canonical deployment.

### Fixed
- Hermes heartbeat receipts update liveness only and no longer consume task-work quotas or create PFO rewards.
- Payment intent approval/completion callbacks are durably recorded with UID, payment ID, exact plan/recipient/metadata and unique transaction ID; retries are idempotent and mismatches fail closed.

### Operations and limits
- Exact Mainnet CI passed: 377 tests, 0 failures; dependency audit, lint, TypeScript, Deno Edge Function checks and Next.js production build passed. The official SoloHost validator was skipped.
- Production commit `dda339dba212673ab465defddb761562f5e31dffbad2123a0ab0d0a5d7e787c6` was promoted on Vercel after staged smoke tests and canonical-domain verification. The Cloudflare backup Worker was separately built, smoke-tested and promoted.
- The first real Pioneer Pi Browser U2A payment remains unverified. PFO purchases/top-ups and marketplace PFO settlement remain simulation-only; A2U payouts, native recurring subscriptions, on-chain PFO mint/redemption and deployed smart-contract execution are not enabled.
- The 30,000 catalogue entries are draft references, not 30,000 running agents or deployed contracts.

## [2.0.8] — 2026-12-05 (released)

### Added
- Permanent sale of eligible user-owned saved agents using PFOs, with explicit Creator Rights `permanent_transfer` consent, independent algorithmic/seller sale pricing capped at +15%, active-rental blocking, idempotent settlement, ownership transfer, and audit history.
- Snapshot-change invalidation: editing an attested agent revokes its permissions, marks ownership disputed, and disables sale until the owner re-attests the changed snapshot.
- A buyer-facing permanent-purchase action separate from agent rental.

### Safety
- Permanent sale transfers only the saved-agent application record, not legal copyright, private source code, Pi, or on-chain assets. Previous seller permissions are removed; the new owner must grant their own permissions.
- Smart-contract sale/rental remains unavailable while contract items are draft templates rather than owner-verified deployed assets.


## [2.0.7] — 2026-12-06 (released)

### Added
- Hermes `task_progress` receipts award PFOs proportionally for unique, non-overlapping work segments; only distinct completed task references count toward the free three-month threshold.
- Each Hermes award is recorded as an idempotent positive PFO movement in the shared economy ledger with its attestation reference and digest.

## [2.0.6] — 2026-12-06 (released)

### Added
- Independently attested `task_progress` receipts award PFOs proportionally for unique, non-overlapping work segments; only distinct completed task references count toward the free three-month threshold.
- Each Hermes award is recorded as an idempotent positive PFO movement in the shared economy ledger with its attestation reference and digest.

### Fixed
- Premium entitlement resolution now accepts independently verified Hermes three-month rewards as well as a completed Pi monthly pass.
- The membership status API and UI identify earned Hermes Premium as free and expose the shared Premium feature set.
- Added tests for active, expired, and unavailable paid/Hermes entitlement ledgers.

## [2.0.5] — 2026-12-06 (released)

### Added
- Proportional Hermes rewards in PFOs based on independent compute attestation, with partial-work credit and a three-month subscription after 100 verified completed tasks. The programme remains disabled until an attestation provider and owner approval are in place.
- Server-side marketplace pricing for user-owned agent listings: algorithmic workload/demand reference pricing or seller-set pricing capped at 15% above the current reference.
- PFO point burning and separate creator PFO accounting credits, plus price history and a Hermes progress panel.

### Safety
- Pi U2A checkout, blockchain token issuance/withdrawal, Hermes awards, and smart-contract asset trading remain disabled or unavailable pending their separate release gates.
- The current workload measure is a bounded data-processing proxy, not a physical CPU/GPU or energy meter.


## [2.0.4] — 2026-12-05

### Added
- Per-portal onboarding completion persistence: each portal guide is shown on the first visit to that portal, can be dismissed permanently for that portal, and can still be reopened manually.
- UTC solar apparent-longitude and mean lunar-phase context for events that contain complete ISO timestamps. Astronomical values are descriptive timing metadata only and do not affect scenario probabilities or establish causation.

### Improved
- Great-circle distances now retain millikilometre precision and validate WGS84 coordinates.
- Geodesic parent-event lookup uses an indexed map, avoiding repeated linear scans.
- Trajectory arcs expose elapsed-time propagation speed and omit malformed or non-chronological edges.
- Added regression coverage for portal guide persistence, antipodal geometry, invalid coordinates, lunar phase reference instants, solar equinox context, and incomplete timestamps.

### Operations
- Verified Mainnet CI, Vercel staged production smoke tests and promotion, and Cloudflare backup Worker candidate tests and promotion at 100% traffic.
- Pi Mainnet payments remain disabled pending a valid approved Incoming Multisig app wallet and a real Pi Browser U2A verification.
- Hermes PFO rewards remain disabled pending approved reward parameters and trusted external runtime attestation. No PFO rewards are created by Hermes.
