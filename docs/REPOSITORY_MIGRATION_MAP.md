# Repository Split — Source Migration Map

**Inventory snapshot:** 14 December 2026.  
**Source:** `Ze0ro99/Foresight-Paths-M`, default branch `main`.  
**Purpose:** map current implementation to the nine specialist repositories without losing provenance or changing production behavior.

## 1. Source repository inventory

- Repository: public Mainnet repository; default branch: `main`.
- Default-branch tree: 757 paths (641 files); 58 SQL migration files.
- Branch inventory: 276 branches (verified across three API pages: 100 + 100 + 76).
- Pull request inventory refreshed 14 December 2026: 270 PRs — 217 merged, 52 closed without merge, and 1 open (#271 release 2.0.28). Five closed PRs are marked draft.
- Latest README snapshot on the default branch: v2.0.27, dated 13 December 2026; PR #271 prepares v2.0.28 but remains unmerged.
- Latest merged PR: #270, restricting the Pi receipt provenance view to SELECT-only service-role access. Main HEAD: `e9c7993ba228ae762c26a41c02916e080a996822f8ea203f6c5720af5dd8b19c`.

The inventory above is a point-in-time repository listing. A branch being present does not mean its code is production-ready. A closed, unmerged PR is not treated as merged. Preserve all source refs until every relevant path has a verified destination and a replacement test passes.

## 2. Path-to-repository ownership map

| Destination | Primary source paths/components | API and data candidates |
|---|---|---|
| `pfo-wallet` | `app/portals/wallet/**`, `components/WalletCenter.tsx`, `components/PiMicroEconomyPanel.tsx`, relevant wallet/account panels | Read-only wallet summary and point ledger contracts; existing wallet/PFO tables and migrations must be ownership-reviewed before extraction |
| `foresight-intelligence` | `components/FullScreenMapCanvas.tsx`, `MapLibreCanvas.tsx`, `TrajectoryMap.tsx`, `MarketIndicatorsPanel.tsx`, `RiskAgentGeneratorView.tsx`, map/observatory views | `/api/global-sense`, `/api/news`, `/api/market-indicators`, `/api/intelligence/overview`; `news-refresh`, `hazard-refresh`; API source registry |
| `foresight-link-sentinel` | `components/LinkScannerPanel.tsx`, link analysis UI and remediation previews | `/api/links/analyze`, `/api/links/ideas`; link analyzer roadmap and defensive scanner tests |
| `foresight-scenario-studio` | `components/FilmScenarioView.tsx`, `ScenarioDetailDrawer.tsx`, `PlanEconomicsEstimator.tsx`, `AgentContractStudioPortal.tsx`, `RiskAgentGeneratorView.tsx`, Obsidian Canvas idea tools | `/api/analyze-event`, `/api/links/ideas`; scenario evidence/uncertainty docs; local Canvas exports |
| `pi-neural-4d-observatory` | `components/PiNeuralNetwork.tsx`, `PiTransactionFlowGraph.tsx`, `Neural4DEngine.tsx`, `NeuralFilamentsCanvas.tsx`, 4D observatory views | `/api/pi/mainnet-activity`, `/api/pi/mainnet-heartbeat`; `pi-mainnet-indexer`; chain analytics tables/views; 4D graph docs |
| `pfo-agent-economy` | `components/AgentCatalogPage.tsx`, `AgentMarketplacePanel.tsx`, agent rental/sale/creator-rights interfaces | `agent-workbench` marketplace modules, catalogue/creator-rights migrations, PFO pricing and ledger documentation |
| `foresight-cyber-defense` | `components/CyberDefensePlaybooks.tsx`, KEV and contract security views | `/api/cyber/kev`; CISA refresh function; post-quantum envelope primitive and PQC readiness docs |
| `hermes-hosting` | `components/CloudAgentView.tsx`, Hermes status and local runtime onboarding UI, SoloHost package | `/api/hermes/status`, `/api/cloud-agent/run`; `hermes-runtime`; `solohost/hermes/**`; local runtime and pairing docs |
| `foresight-community` | New implementation: chat, translated chat, teams, collaboration spaces and moderation | New service-owned schema/API; integration to platform profile, entitlement check and central payment gateway |

## 3. Keep in the platform host

Do not move these during the first extraction wave:

- `app/api/pi/auth/**`, Pi token verification, encrypted sessions and `PiAppStudioSignIn`.
- `app/api/pi/subscriptions/**`, payment approval/completion/reconciliation and entitlement status.
- Middleware, app shell, navigation, portal resolver, `PortalFrame`, common theme/language preferences and shared design tokens.
- Mainnet validation endpoint, Pi SDK bootstrap, app metadata and deployment/network configuration.
- Global privacy/terms/legal pages, central Ads entry point, profile/settings shell and service registry.
- Canonical payment and subscription data, existing receipt references and already active entitlements.

Portals integrate with these host APIs rather than duplicating them. The host must expose only minimal user-scoped data. A service must not receive Pi Server API keys, private signing material or another service's service-role key.

## 4. Branch and closed-PR preservation queue

The full branch inventory contains 276 branch refs. The following closed/unmerged PRs are especially relevant to the split and require review at extraction time:

| PR | Topic | Migration treatment |
|---|---|---|
| #249 | Public Mainnet observatory data and map forecast separation | Compare against merged #250–#256 before taking any code; branch is closed/unmerged |
| #247 | Entitled map layers and public observatory aggregates | Closed/unmerged; compare commit-by-commit with merged security and map fixes |
| #198 | Bundled workflows, local WebGL 4D, marketplace/cyber/link/Hermes changes | Closed/unmerged; do not cherry-pick the bundle blindly; split individual files and tests by destination |
| #197 | Local WebGL 4D Engine | Closed/unmerged; map the renderer/tests to `pi-neural-4d-observatory` only after current-main comparison |
| #196 | Economics, governance, cyber and Pi network workflows | Closed/unmerged; split domain-specific work, keep no financial flag or production activation |
| #195 | Actionable Pi network analysis and agent/contract drafts | Closed/unmerged; route chain analytics to 4D repo and proposals to Agent Economy/Scenario Studio |
| #194 | CISA indicator-based cyber defense drafts | Closed/unmerged; evaluate as defensive-only content in Cyber Defense |
| #192 | Link roadmap and idea/economics fallbacks | Closed/unmerged; split link code and idea/economics UI to their domain repos |
| #156 | Pi Mainnet chain indexer and data migrations | Closed/unmerged; compare with the current canonical `pi-mainnet-indexer` and latest merged Mainnet data model before extracting anything |
| #159 | Pi transaction neural graph | Closed/unmerged; compare with current Mainnet's later graph and privacy/security corrections |

No branch or closed PR should be deleted merely because its PR is closed. Current `main` remains the release source until a destination repository has a tested replacement.


## 4A. Refreshed feature and deployment audit — 13 December 2026

### Mainnet feature branches checked against the current `main`

| Branch | Compared with current main | Finding / disposition |
|---|---:|---|
| `feat/live-global-forecast-and-market-indicators-20261213` | +15 / -8 commits | Its market-indicator route, panel and signal analysis already exist on current main; the merged #248 and later map/forecast work are the current baseline. Do not merge the branch wholesale. |
| `feat/independent-portals` | +6 / -280 commits | The portal frame and navigation concepts are already present on main; this branch is substantially stale and does not create independent GitHub repositories. |
| `feat/integrated-observatory-economy-governance-v2.0.19` | +34 / -68 commits | Neural 4D, cyber playbooks, Agent Contract Studio, marketplace and economics components are already represented in main and later merged PRs. Preserve only a future file-level delta proven to be missing. |
| `feat/agent-marketplace-pfo-sales` | +28 / -174 commits | Sales/rights/pricing migration and domain code are already represented in the main schema and service. Live sale/rental/earnings data is still zero in the current Mainnet database snapshot. |
| `feat/pi-pfo-topup-mainnet-20261212` | 0 / -13 commits | Behind main with no unique commits in the comparison; no cherry-pick required. |
| `feat/subscriber-agents-wallet-and-quotas-20261212` | +28 / -33 commits | Wallet/quotas UI and API were subsequently integrated through merged #237; do not replay the stale branch wholesale. |

The current Mainnet tree contains the separate consumer map/forecast presentation, market indicators, the Pi transaction graph, Neural 4D engine, Cyber Defense Playbooks, Agent Contract Studio, Agent Marketplace, wallet components and the bounded read-only MCP boundary. Closed/unmerged #249 and #247 were superseded by subsequent map/security merges; #192, #194–#198, #197, #156 and #159 remain provenance sources but are not release candidates to merge wholesale. The 14 December PR inventory has one open Mainnet PR: #271 (release 2.0.28); it is not merged. PR #270 (receipt-view privilege reduction), #269 (invoker-secure receipt provenance), #263 (nine portal blueprints) and #258 (cross-repository contracts) are merged. PR #128 is closed without merge; #129 is merged. PR #259 and #260 remain closed without merge.

### Testnet / hackathon branch and release inventory

- `Ze0ro99/Foresight-Paths` currently has 43 branches and 41 PRs: 36 merged, 4 closed without merge and 1 open (#35).
- #16 is a closed draft with older Docker, auth and payment gates; it depended on an older Testnet base and must not be restored wholesale. Later #33, #40 and #41 contain the newer verified-payment boundary and v1.0.2 read-only workbench baseline.
- Open #35 is a dependency update whose actual patch also changes the Next.js version from 15.x to 16.x; keep it out of the release until the framework change is independently validated. The observed Vercel status for this branch previously returned a build-rate-limit failure.
- The current `foresight-paths-observatory` Vercel production deployment is READY on `main` SHA `9220b0ea9f397908f0544d9e66f2ef0e1a71676d`. Its health endpoint reports payments and paid entitlements disabled and `piSandboxMode=false`; therefore confirm its actual Pi Developer Portal registration before treating the deployment as Testnet. It is not the confirmed Pi Next Mainnet production source.
- The Testnet Supabase snapshot contains the private payment-intent and ledger tables, but the current counts for payment intents, ledger transactions, ledger entries, ledger accounts, user wallets, PFO economy entries, Hermes rewards and marketplace sales are all zero. A database schema being installed is not evidence that a payment was received or settled in Testnet.

### Mainnet payment and earnings evidence

- Mainnet currently records 9 completed U2A subscription receipts (1,000 stroops each) and 17 intents (9 completed, 8 approved). These are subscription purchases, not marketplace earnings.
- The 9 receipts have 9 distinct transaction hashes; only 2 hashes currently match a successful operation in the rolling chain-indexer table. The current chain operations table has no memo or signature columns. A matching hash alone is not enough to identify an app-internal settlement; require the successful operation, expected receiving address, asset and amount, plus the server-verified completed Pi receipt.
- Current Mainnet counts are zero for marketplace sales, rental entitlements, rental intents, PFO economy ledger entries and Hermes reward receipts. All wallet rows currently show zero positive PFOs balances, PFO-accrued earnings, legacy-named compatibility-column values and approved rewards.
- No payout/withdrawal table or A2U payout service is present in the inspected Mainnet schema/API registry. Therefore sale/rental-derived withdrawals remain disabled. Subscription revenue must never be re-labelled as Pioneer earnings.

### Release-safe visual separation

- The Pi transaction graph is for network/receipt activity and must not represent all network traffic as Foresight-owned traffic.
- Gold threads are reserved for app-owned receipts that pass the full evidence join described above. Unmatched hashes and records with missing memo/signature evidence remain unclassified/neutral.
- Agent activity is a separate graph sourced from persisted workbench `agent_runs` records. It must show stored timestamps and execution modes, and must not imply continuous autonomous execution when only saved analysis runs exist. The new implementation is tracked in PR #259.

## 5. Database migration ownership

Do not copy all 54 Supabase migrations into every repository.

Assign one owner per domain, then move migrations through a controlled extraction plan:

- Platform host: Pi identity, payment intents/receipts, subscription entitlements, cross-portal profile/session and global settings.
- Wallet: wallet display projections and internal PFO/PFOs point accounting. The canonical payment receipt remains platform-owned.
- Intelligence: normalized event/news observations, source registry, forecast evidence, cached market indicators.
- 4D: Pi index cursor, operation metadata, public activity aggregates and retention, subject to current Mainnet source-of-truth controls.
- Agent Economy: catalogue, creator ownership/permissions, listing/pricing, rental entitlement and PFO accounting; settlement remains disabled until independent release gate.
- Cyber Defense: vulnerability evidence cache, playbook provenance and contract-host lifecycle metadata.
- Hermes: device pairing metadata and runtime health only; provider keys stay with the owner.
- Community: messages, teams, membership snapshots, moderation records and translation entitlement references.

Migration extraction must be additive and backward-compatible first. Use explicit schema ownership, RLS, least privilege, exact production dataset checks, and rollback. Do not apply a Testnet migration to Mainnet without an independent Mainnet migration plan and owner approval.

## 6. Migration sequence

1. Provision all nine repositories and define visibility/owner access.
2. Create each repository from a minimal template and import its mapped code with source SHAs and licenses preserved.
3. Run existing tests for each imported domain, then add independent CI and service contract tests.
4. Add Testnet-only Supabase resources and deploy candidate services to Testnet.
5. Run contract tests against the Mainnet host with mock/read-only data; verify that user IDs and entitlements are server-verified.
6. Enable Mainnet read-only routes one portal at a time.
7. Extract domain-owned SQL only after query/read/write contracts and rollback are tested.
8. Move write paths or paid features only under separate issue/PR/review/release gates.
9. Update the host's service registry and route each portal to its service deployment.
10. Archive—not delete—obsolete source modules only after a release and rollback evidence exist.

## 7. Acceptance checklist per repository

- [ ] Repository exists with approved name, README, license, security policy and CODEOWNERS.
- [ ] All migrated source files have origin commit/PR provenance.
- [ ] No `.env`, secret, seed phrase, user UID, payment ID or transaction private metadata is committed.
- [ ] CI: lint, typecheck, unit tests, contract tests, dependency audit and build.
- [ ] Separate Testnet/Mainnet configuration with no shared keys or database writes.
- [ ] Pi auth consumed only from the platform's server-verified session.
- [ ] Domain data has RLS, data minimization, documented ownership and retention.
- [ ] User UI is responsive, localized, RTL-aware and uses the shared icon/design system.
- [ ] Mainnet payment, rewards, signing, external execution and contract deployment default off.
- [ ] Health, freshness, provenance, error state and rollback are observable.
- [ ] Testnet acceptance evidence exists before Mainnet rollout.


## Refreshed live GitHub inventory — 14 December 2026

- Mainnet `Foresight-Paths-M`: 276 branches; 270 pull requests total (217 merged, 52 closed without merge, 1 open, 5 closed drafts); `main` tree contains 757 entries / 641 files.
- `Foresight-Paths`: 43 branches; 41 pull requests total (36 merged, 4 closed without merge, 1 open, 1 closed draft).
- Mainnet open PR: #271 only (`chore(release): prepare Foresight Paths v2.0.28`); it is not a destination-repository provisioning PR. Testnet repository counts below are retained as the 13 December snapshot, not re-verified in this pass.
- Pi Next Hackathon production is owner-confirmed as **Mainnet**. See `docs/REPOSITORY_DEPLOYMENT_BASELINE.md` for the live deployment mapping and Mainnet receipt/entitlement preservation rule.


## 8. Independent repository provisioning status — 14 December 2026

The nine proposed destinations are confirmed in the merged blueprint set, but none is present in the 51 repositories returned by the connected owner-scoped GitHub repository listing. Names remain proposed targets, not created repositories:

| Target repository | Scope | Provisioning status |
|---|---|---|
| `pfo-wallet` | Wallet presentation and internal points projection; central Pi payment authority remains in the host | Not created |
| `foresight-intelligence` | Global map, events, news, market indicators and evidence-based forecasts | Not created |
| `foresight-link-sentinel` | Passive URL/app inspection and defensive remediation guidance | Not created |
| `foresight-scenario-studio` | Ideas, evidence-linked scenarios, no-code compositions and draft exports | Not created |
| `pi-neural-4d-observatory` | Read-only Pi chain activity and provenance-aware 4D visualization | Not created |
| `pfo-agent-economy` | Agent/contract catalogue, reviews, reputation and gated internal-points projections | Not created |
| `foresight-cyber-defense` | Defensive playbooks, KEV intelligence, PQC readiness and audited contract-hosting lifecycle | Not created |
| `hermes-hosting` | User-owned Hermes/local agent runtime onboarding and health | Not created |
| `foresight-community` | Chat, translation, teams, moderation and auditable collaboration accounting | Not created |

The connected GitHub action set in this execution exposes repository read, branch, file, commit and pull-request operations, but no remote `create repository` operation; the runtime also has no authenticated GitHub CLI session. Therefore no remote repository has been created in this pass. Do not substitute unrelated repositories, SARAVIA, or a hosting project for a GitHub repository.

No Vercel projects or new Supabase projects have been created for these targets. Create/link a Vercel project only after its exact repository exists. Keep the current Mainnet Supabase project as the authoritative Mainnet data plane until separate, explicitly provisioned Testnet resources are verified. New database/project creation may incur cost and must be cost-checked before proceeding.

No application code, payment records, receipts, wallets, subscriptions, entitlements, balances, rewards, contracts, secrets, or production settings were moved or changed. Source modules remain in `Foresight-Paths-M` until each destination has a validated import, CI, Testnet acceptance and rollback plan.
