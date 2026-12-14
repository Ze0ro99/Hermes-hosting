# Foresight Paths — Multi-Repository Product Architecture

**Status:** Architecture proposal prepared from the 13 December 2026 Mainnet repository inventory.  
**Source application:** `Ze0ro99/Foresight-Paths-M` (Mainnet integration host).  
**Rule:** This document does not authorize production payment changes, wallet operations, token issuance, or contract deployment.

## 1. Target architecture

Keep `Foresight-Paths-M` as the Mainnet application shell and integration host. It owns the canonical Pi identity boundary, the existing Pi U2A payment lifecycle, entitlements, shared navigation, user profile/settings, language/theme preferences, ads entry points, legal pages, and the versioned contracts consumed by the portal repositories.

Each specialist portal owns its own UI, domain logic, tests, domain-specific migrations and service endpoints. The app shell embeds or routes to those portals through versioned service contracts. A portal must not create a second user identity system or write directly to another domain's ledger.

### Repositories to provision

| Repository | Product | Owns | Explicitly does not own |
|---|---|---|---|
| `pfo-wallet` | PFO Wallet | Pi wallet-facing UX, verified balance views, PFOs points ledger, historical schema-field compatibility identifiers, wallet history, reconciliation views and point-use receipts | Pi signing keys, payment Server API key, subscriptions or the canonical Pi payment ledger |
| `foresight-intelligence` | Global Intelligence Map | Map, global events, news observations, hazards, geospatial validation, market indicators, event analytics, forecast models and evidence/source registry | Claims of calibrated probabilities without backtesting; Pi wallet balances or payment records |
| `foresight-link-sentinel` | Link & App Sentinel | Authorized URL/app analysis, dependency/configuration checks, vulnerability triage, evidence, safe remediation guidance and suggested defensive agents/contracts | Unauthorized exploitation, destructive testing, credential harvesting or autonomous external changes |
| `foresight-scenario-studio` | Scenario & Idea Studio | Idea capture, scenario timelines (past/present/future), evidence-linked what-if analysis, no-code workflow composition, reusable agent/contract drafts and exports | Claiming model weights are real-world calibrated probabilities; automatic deployment of generated code/contracts |
| `pi-neural-4d-observatory` | Pi Network 4D Observatory | Pi Mainnet/Testnet read-only chain index views, 4D/graph rendering, transaction-flow animation, coverage/latency and clearly defined turnover proxies | Transaction signing, transfers, wallet ownership inference, unverified mining-origin classification, or labeling accounts as banned without an authoritative source |
| `pfo-agent-economy` | Agent & Contract Economy | Agent/contract catalogue, creator-rights/consent, listings, rental/sale previews and gated settlement, ratings, reputation, achievement rules, weekly leaderboards and PFOs reward accounting | Minting Pi assets, creating artificial balances, or deploying unreviewed contracts |
| `foresight-cyber-defense` | Cyber Defense & PQC | Defensive playbooks, KEV correlation, secure contract hosting lifecycle, security reviews, key-management adapters and post-quantum migration | Wallet secret custody, unreviewed cryptographic claims, or public deployment of draft contracts |
| `hermes-hosting` | Hermes Hosting | User-controlled local Hermes onboarding, health checks, device pairing, model/runtime configuration, local agent hosting and resource limits | Taking custody of user provider keys, unattended wallet access, Pi signing or transactions |
| `foresight-community` | Community & Collaboration | Chat, discussion spaces, teams, collaboration invitations, translated messages, moderation, team revenue-share accounting and chat-translation entitlement consumption | Pi payment completion, arbitrary access to private profile data, or unmoderated public rooms |

The nine repositories above are new specialist codebases. They are not created by copying all 727 paths from the current repository. The current application is the integration host and the migration source of truth until each service has passed its own CI and Testnet acceptance gates.

## 2. Responsibilities that remain in the Mainnet host

The following stay centralized in `Foresight-Paths-M`:

- Pi SDK initialization and verified Pi identity/session creation.
- The single Pi U2A approval/completion and payment-reconciliation boundary.
- Existing subscription entitlements, Premium access decisions and any existing completed receipts.
- Profile shell, settings, theme preference (system/light/dark), language preference and RTL layout.
- Shared portal navigation, responsive design system, accessibility and icon standards.
- Ads entry points and app-level consent; actual Pi ad-network monetization is enabled only after Pi approval.
- Whitepaper, Terms of Use, Privacy Policy, acceptable-use, intellectual-property and community-moderation policy.
- Cross-portal API contracts, service registry, health aggregation and release manifest.

A portal may request a checkout or entitlement through the platform API. It must never create a parallel payment record, grant a subscription based on client state, or call Pi's server API using a browser-held credential.

## 3. Network lanes: Testnet and Mainnet

Every repository must build and test against two explicitly separate lanes:

- **Testnet:** isolated Pi Testnet app registration, Testnet endpoint, Testnet Supabase project/schema, Testnet wallet configuration and non-production secrets.
- **Mainnet:** separate Pi Mainnet app registration, Mainnet endpoint, Mainnet Supabase project/schema, Mainnet wallet configuration and production secrets.

Pi's app registration binds an app to its selected network; the network cannot be changed after registration. Do not use one registration or one set of secrets for both networks. Use distinct deploy targets and verify each target's Pi SDK sandbox configuration.

Testnet is the feature-validation lane. Mainnet rollout is a separately approved promotion after tests, source provenance, RLS, data migrations, payment safety and Pi Browser smoke tests pass. Testnet data, users, balances, entitlements, credentials and payment IDs must never be copied into Mainnet.

## 4. Payment, units and existing entitlements

- Pi is the payment/settlement currency where a Pi Network payment is approved and completed.
- PFOs are application utility points under the existing internal ledger policy. They are not Pi, are not represented as an on-chain token, and must not be marketed as redeemable or freely transferable.
- PFO/PFOs are the only application point units. Historical database column names retained for backward compatibility are storage identifiers only; they do not define another currency, point unit, balance, price or conversion.
- Display Pi and PFO/PFOs application points with clear labels. Never present historical schema identifiers as a product unit or silently convert Pi and application points.
- All payment values are stored/validated using integer stroops at the payment boundary; user-facing Pi formatting is presentation only.
- Existing successful Pi receipts and active entitlements are immutable historical facts. Do not rewrite, delete, re-key, backdate, or migrate them as part of repository separation.
- Approved-but-incomplete payment intents are not completed receipts and must not grant access.
- Refunds, corrections and reconciliation must be auditable compensating entries, not history rewrites.
- No A2U payouts, app-side signing, PFO issuance/top-ups/redemption, x402 settlement or paid marketplace settlement may be enabled merely because the code is moved.

The repository's existing payment readiness evidence documents an app-defined Premium pass of 0.0001 Pi for 30 days with manual renewal. This is not native recurring billing and must remain unchanged by the split.

## 5. Requested chat-translation plan

The proposed separate chat-translation entitlement is:

- Price target: **0.000001 Pi per day**.
- User-selected duration: **1–1,000 days**.
- Exact integer accounting target: 10 stroops per day, so the total target is `days × 10` stroops (maximum 10,000 stroops / 0.001 Pi).
- It is separate from the existing 30-day Premium entitlement and must have a separate product/entitlement key, consent, receipt and expiry.
- It is not activated until the exact minimum accepted amount, payment behavior, Testnet end-to-end flow and Mainnet eligibility are verified with the official Pi payment path. A failed/unavailable translation returns the original message and a clear status; it must not silently lose content.
- The platform payment gateway, not the Community service, performs Pi payment approval/completion and grants the translation entitlement only after verified completion.

## 6. Reputation, badges, leaderboards and creator revenue

- Agent/contract ratings must be tied to verified usage or a clearly labeled review, with abuse detection and moderation.
- Reputation must show its calculation, age, evidence and appeal path. Distinguish user reputation from agent/contract quality.
- Weekly leaderboard snapshots are deterministic and auditable, with clear eligibility rules and anti-sybil controls.
- PFOs rewards are internal ledger entries only. No reward is a Pi transfer or token issuance. Reward issuance remains feature-flagged until funding source, budget, anti-abuse policy, expiry, ledger reconciliation and release approval exist.
- Team earnings are recorded against an immutable membership snapshot for each earning period/settlement. Equal shares are calculated from eligible members at that snapshot, with dispute/refund/exit rules; never retroactively rewrite a past distribution.
- Creator ownership, license scope and consent are recorded before listing, rental or sale. A generated draft/template is not automatically owned by the user and must not be listed as a completed contract.

## 7. Chain observatory semantics

The 4D display must distinguish verified chain facts from interpretations:

- Every edge/node resolves to source transaction/operation identifiers, observed ledger/time, amount (when available), source and destination.
- Turquoise, purple and green line categories may be used only when their provenance rules are validated and source fields exist. If origin (for example, a Pi team mining distribution) cannot be established from trusted data, show **unclassified** rather than infer it.
- Red is reserved for a verified restriction/violation from an authorized authoritative source and must show provenance, last checked time and appeal/review state. Do not publish a red/ban classification from a heuristic or a user report alone.
- Unknown or partial data is visible as unknown; do not fabricate transaction rows, addresses, throughput or wallet labels.
- "Real time" may be claimed only after a streaming/low-latency feed, freshness SLO and end-to-end latency measurement are proven. A periodic indexer snapshot is not a real-time transaction stream.
- Turnover/speed is a documented proxy with its exact denominator, time window, coverage and missing-data treatment. It is not a Pi Network official metric unless Pi Network publishes that metric.

## 8. Security, contracts and local hosting

- The Link Sentinel scans only assets the user owns or is authorized to test. Default scans are non-destructive and rate-limited; exploit validation requires a separate explicit scope and safe test environment.
- Generated remediation is advice or a patch proposal. External changes require owner review and explicit apply/deploy approval.
- Smart-contract blueprints remain drafts until source, ownership, target-network compatibility, static analysis, tests, independent security review and deployment authorization are recorded.
- A user or company can host an approved contract/service; access is least-privilege, isolated, metered, logged and revocable. No hosted contract receives wallet credentials by default.
- Hermes is bring-your-own-device / user-controlled compute. Device owners remain responsible for OS/runtime/model access and local secrets. Local agent runtime cannot sign Pi transactions or access wallet secrets.
- The existing ML-KEM-768 envelope primitive is server-only groundwork; it is not proof of PQC deployment for user sessions, wallet records or contracts. Production activation requires reviewed KMS/HSM custody, key rotation/recovery, compatibility testing and independent review.

## 9. Cross-repository release process

1. Provision the repository from the approved name and visibility list.
2. Import only its mapped paths and their required history/dependencies; retain source commit and PR provenance.
3. Establish a separate CI workflow, dependency policy, CODEOWNERS and security policy.
4. Run unit, integration, contract, accessibility, type, dependency and production-build checks.
5. Deploy a Testnet candidate and pass Pi Browser, auth, entitlement, domain and network-isolation checks.
6. Register/verify each Pi app URL and network only through the authorized Developer Portal owner workflow.
7. Integrate into the Mainnet shell in read-only mode first; verify data, RLS, caching and health.
8. Promote Mainnet features independently, with payments/rewards/contracts disabled by default until their own written gates pass.
9. Record deployed commit SHA, migrations, Worker/Vercel/Supabase evidence and rollback target.

No source branch, release tag, old PR, payment receipt or database migration is deleted as part of this split.
