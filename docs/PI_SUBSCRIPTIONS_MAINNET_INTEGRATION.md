# Pi Subscription and Smart Contract Integration — Mainnet

Audit date: 2026-12-02 (UTC)  
Application: `Ze0ro99/Foresight-Paths-M`  
Scope: subscription design, contract provenance, dynamic fee calculation, and Mainnet release gates.

## Executive decision

**Do not activate native recurring Pi Subscription-contract billing on Mainnet in this release.** The official Pi subscription implementation under review here remains a separate Testnet-only contract/simulation track; it is not the app's one-off Premium U2A path. Do not call the Testnet subscription contract, create allowances, or run merchant `process` jobs on Mainnet.

Foresight Paths has a separate **app-defined, one-time U2A 30-day pass**. It is not the native recurring Subscription contract and does not auto-renew: each renewal is a new Pioneer-authorized U2A payment in Pi Browser. The product contract is `0.0001 Pi` for 30 days, with manual renewal. The payment-intent and entitlement migrations are applied and the readiness RPC is reachable. The owner reports that the registered Production app's Incoming Wallet is connected and verified; Vercel Production has the exact public receiving address and server API key configured. Mainnet U2A flags are enabled and checkout is enabled for this Premium pass. The first real Pi Browser transaction remains unverified, so no successful Mainnet settlement is claimed. All user-facing plan/fee previews use native Pi units only; no USD/USDT or fiat conversion is generated.

Official references:
- Pi subscription overview: https://developers.minepi.com/docs/subscriptions/Overview
- Pi subscription implementation: https://developers.minepi.com/docs/subscriptions/Implementation
- Pi subscription additional methods: https://developers.minepi.com/docs/subscriptions/AdditionalMethods
- Pi subscription launch announcement: https://minepi.com/blog/subscriptions-smart-contract/

## Upstream repository review

### PiNetwork/PiRC

- `PiRC2` on `main` contains the earlier v1 design and a setup guide explicitly naming **Pi Testnet** and the Testnet RPC.
- PR #413, `PiRC2: rewrite for the subscription contract revamp`, is **open and Draft** (head `913017092af578c2c63d8cbac1674d7e87943941`, last updated 2026-11-05).
- The draft describes a materially different contract: immutable service terms; versioned subscription records; per-subscription reserved budgets; one-cycle charge windows; expected-period-end checks; subscriber-selected periods; explicit executor roles; bounded `process(caller, service_id, items)`; and a seven-day upgrade timelock.
- The draft says the replacement is a new deployment and existing v1 services/subscriptions do not migrate.
- PR #413 points to `PiCoreTeam/pi-smartcontracts` PR #5 as its reference implementation. That referenced repository/PR was not accessible through the connected GitHub account during this audit; do not assume its code, audit status, or deployment.

### PiNetwork/SmartContracts

The current `main` branch contains the earlier subscription contract implementation and a README that documents merchant-initiated `process(service_id, offset, limit)` billing. It is not evidence of a Mainnet deployment. The related PiRC setup guide identifies the sample contract address and RPC as Testnet.

Relevant open, unmerged proposals reviewed:

| PR | Proposal | Treatment in Foresight Paths |
|---|---|---|
| #11 | Batch processing cap and paginated subscriber queries | Useful scalability/security requirements; do not assume merged or deployed |
| #4 | Prevent free-trial reuse after payment failure/allowance revocation | Critical test case for any future contract implementation |
| #9 | Community security audit | Review findings before any adoption; not an independent formal audit |
| #6 | Pause/resume subscriptions | Product proposal only; no Mainnet contract support verified |
| #3 | On-chain service ratings | Optional future reputation feature, not required for billing |
| #5 | Subscription metadata, transfer, bulk subscribe, plan changes, coupons, refunds and other roadmap ideas | Proposals only; not implemented or contract guarantees |

The current PiRC2 Draft and the older SmartContracts mainline have different method signatures and lifecycle semantics. Do not combine them into a speculative ABI or deploy one as though it were the future official Mainnet contract.

## Foresight Paths implementation

### Non-binding quote API

- `POST /api/fees/quote`: quotes a single Pi amount using integer stroops.
- `POST /api/subscriptions/quote`: calculates a per-cycle fee and an illustrative total for 1–120 cycles.
- `PLATFORM_FEE_BPS` is the explicitly configured Foresight Paths service-fee rate. It currently defaults to **0 bps**, so no service fee is quoted unless the owner sets a rate.
- Fee arithmetic uses integer stroops (1 Pi = 10,000,000 stroops); no floating-point rounding is used.
- The platform fee is capped below the payment amount so at least one stroop remains for the recipient. Invalid configuration defaults to zero.
- Pi network fees are not the same as the platform service fee. They are not hard-coded or invented in these quote endpoints.
- Both endpoints are quote-only. They do not create a Pi payment, allowance, subscription, transfer, or entitlement.

The fee preview is a business-planning illustration only. The reviewed legacy contract and the PiRC2 Draft describe payment to the service merchant; neither establishes a Foresight Paths platform-fee split. Do not deduct or claim a platform commission on a recurring contract payment unless the official Mainnet contract explicitly supports the disclosed split or a separately approved, user-visible payment design implements it.

### Future subscription adapter contract

When Pi publishes its official Mainnet contract and SDK guide, implement against the exact released ABI and official wallet flow only. Required safeguards:

1. Register each service in the official Mainnet Developer Portal and verify the returned service ID and merchant wallet.
2. Bind a Pioneer UID to a wallet only after a verified, successful subscribe transaction whose source account and contract invocation match the expected user, service, and app.
3. Use simulation before every signed write; wait for transaction confirmation; treat submitted/pending as not yet paid.
4. Unlock paid access only after a server-side chain read confirms the subscription is active for the wallet already linked to that Pioneer.
5. Support user cancellation, extension, renewal-failure notices, idempotent retries, and recovery from pending/unknown transaction states.
6. If a merchant process job is required by the official contract, run bounded batches with checkpoints, idempotency, monitoring, and a tested retry policy. Never put a wallet seed/passphrase in Vercel, Supabase, GitHub, Gemini, Hermes, SoloHost forms, or chat.
7. Verify contract address, network passphrase, RPC, token contract, ABI hash, and official release status before enabling any Mainnet call.
8. Never infer plan entitlements from a client-side flag, a wallet address typed by a user, or a successful simulation.

### Agent and contract builder boundary

- Agent templates and contract-generation outputs are drafts until source, build, tests, and deployment are independently verified.
- SoloHost and Hermes are not payment processors or wallet signers. They must not receive Pi API keys, Supabase elevated credentials, wallet seeds, session cookies, or payment ledgers.
- Start with read-only, sandboxed agent previews and generated source bundles. Require human review before any deployment or external action.
- No agent may deploy, upgrade, or invoke a Mainnet contract in this release.

## Release status

- [x] Mainnet quote-only fee calculator uses integer stroops.
- [x] Per-cycle subscription quote preview with bounded period count.
- [x] Fee never consumes the full payment amount.
- [x] One-time Mainnet Premium U2A checkout is configured/enabled; the real Pioneer Pi Browser transaction is still pending.
- [x] Native recurring subscription contract, allowance, A2U, signing and transfers remain disabled.
- [ ] Pi publishes the replacement subscription contract and Mainnet SDK guide.
- [ ] Owner verifies Mainnet service registration, contract address, token, network, and merchant wallet in Pi Developer Portal.
- [ ] Implement exact official Mainnet adapter and tests.
- [ ] Complete wallet-to-Pioneer binding, server-side entitlement verification, cancel/extend/recovery, and process-job security review.
- [ ] Run approved end-to-end Mainnet tests and obtain separate owner approval before enabling billing.


## Historical baseline — 2026-12-05 (superseded by Production evidence on 2026-12-06)

- Project: `zbnhrfndkonltgvwsiev`.
- The monthly entitlement and creator-rights migrations are applied; `pi_subscription_ledger_ready()` succeeds and the application readiness endpoint reports the subscription ledger reachable.
- The 30-day pass is an app-defined U2A purchase, not a native recurring subscription. The Pioneer authorizes with their own Pi wallet; funds are directed to the app's approved Incoming Multisig receiving wallet. These addresses are distinct.
- On 2026-12-05 the receiving address was still pending; this is a historical observation superseded by the owner-confirmed 2026-12-06 Incoming Wallet connection and Vercel Production readiness checks. The first actual Pi Browser payment is still pending.
- All monetary previews are Pi-native. No PI/USDT quote, USD conversion, dollar estimate, or market price is part of this subscription interface.
