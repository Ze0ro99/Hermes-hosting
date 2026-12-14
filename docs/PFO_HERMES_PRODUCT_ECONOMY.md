# PFO & Hermes — Product Economy and Runtime Guide

## Product at a glance

Foresight Paths Observatory is a Pi Network-oriented application and developer workspace combining source-attributed global intelligence, geospatial awareness, evidence analysis, project inspection, reviewed agent templates, and a growing internal agent/asset marketplace. Production web app: https://foresight-paths-mainnet.vercel.app . Repository: https://github.com/Ze0ro99/Foresight-Paths-M .

The product aims to help users discover information, assess ideas, import/export reviewed agent profiles, prepare contract drafts, and eventually acquire, build, rent, and trade digital work assets in a Pi-connected ecosystem. Generated code and contract drafts remain review-first; the app does not silently deploy code or execute arbitrary target websites.

## PFO is the internal utility unit — not Pi

**Naming rule:** PFO is the singular internal unit and PFOs is plural. There is no FPO symbol, no FPO blockchain asset, and no FPO token issuance. Do not create or advertise a Stellar/Pi asset under code FPO. PFO/PFOs stay internal application-accounting units unless a separate, explicitly approved future product decision changes that boundary.

PFO/PFOs are an internal application economy unit and must not be described as Pi cryptocurrency, a Pi Mainnet token, a stablecoin, or a free reward token.

The intended future PFO journey:
1. User purchases PFOs with Pi through a separate PFO top-up checkout after the owner approves a fixed Pi-to-PFO rate and purchase policy.
2. The verified Pi payment is reconciled against a dedicated order and internal ledger; only then does the server credit PFOs.
3. User allocates PFOs to agent creation, capabilities, compute/workflow services and marketplace rentals/sales.
4. PFOs are consumed/accounted for as internal application utility, never represented as a Pi wallet balance.
5. No blockchain token is part of the current PFO/PFOs economy. Any future token product would require a separate explicit product decision and cannot use the FPO name or be conflated with these internal units.
6. Future PFO withdrawal/redemption is intended to be funded from realized platform earnings—such as agent sales, rentals, smart-contract services and subscriptions—not from a guaranteed fixed exchange rate, unconditional cash value or promised yield.

**Current payment boundary:** Production U2A checkout is configured and enabled for one app-defined Premium pass only: 0.0001 Pi for 30 days, manually renewed. Server-side approval, completion/read-back and idempotent intent/entitlement ledgers are in place. The production readiness endpoint reports checkout enabled, but the first real Pioneer Pi Browser transaction has not yet been independently observed in this audit. This Premium purchase does not credit PFOs. A separate PFO top-up checkout, fixed Pi-to-PFO conversion rate and ledger grant path are not implemented/enabled. Do not claim PFO purchase, on-chain mint, PiDEX listing, redemption or cash-out is live.

## Hermes runtime and fair rewards

Hermes is intended to provide an efficient, long-running runtime/workflow layer. To keep services light and active around the clock:
- Heartbeats are liveness/health signals. They refresh device last-seen status but do not count as compute receipts, consume task receipt quota, consume compute units, or earn PFO.
- Task progress and task completion are separate auditable events. Only unique, independently verified compute/work segments can qualify for PFO accounting.
- A task completion flag is accepted only from a trusted external attestation provider; client self-reports and device signatures alone cannot authorize rewards.
- Idempotency keys, evidence digests, task IDs, unique work-segment IDs, daily abuse limits, and server-side verification protect against replay and duplicate awards.
- The configured 50 daily receipts and 1,000 compute units/device/day are safety limits for task/work receipts, not an uptime timer or heartbeat quota. If product load requires it, limits should be tuned from measured usage and abuse evidence; do not simply remove rate protection.
- Automatic reward settlement should occur only after the user opts into the runtime, the task is completed or a unique partial segment is verified, an approved attestor signs the evidence, and the reward policy is enabled with an owner approval recorded. Settlement must be transactional and idempotent.
- A heartbeat never enters the reward settlement function. It should not create a reward-ledger row.

Current backend gate: reward policy remains disabled until trusted external attestation integration and owner approval exist. Heartbeat liveness is separate from task receipts/compute quotas and never earns PFO. This does not turn on PFO issuance.

## New marketplace and developer value

The long-term marketplace design opens product paths beyond a conventional app:
- Five vetted Mainnet agent templates are currently eligible for bounded, read-only simulation without external credentials. User-owned profiles can be exported/imported as versioned JSON bundles containing only template key, name and mission; the server rechecks the template allowlist on import.
- The 30,000-entry AI-agent / smart-contract catalog is a blueprint library. Production database records are `available_draft`, with `testnet_enabled=false` and `mainnet_enabled=false`; a catalogue JSON file is a reference to a catalogue entry, not executable contract source.
- Catalog blueprints can be saved to a Pioneer-owned private workspace as draft references; smart-contract drafts are not compiled, signed, deployed or called by importing them.
- Eligible user-owned saved agents can be offered for sale or rental under explicit creator-rights consent and platform rules, but marketplace settlement remains a separately gated internal PFO feature.
- Agent capabilities may be metered/priced in internal PFO units once the PFO utility ledger and user-facing purchase/settlement path are released.
- Developers and businesses can prepare service agents, workflow assistants, data analysis tools, customer support agents, and contract automation prototypes without starting each project from scratch.
- Marketplace activity can create circulation: buyers spend PFO for utility; creators earn platform-accounted value from sales/rentals; users may pay for subscriptions or compute; revenue may fund future approved redemption mechanisms.
- Smart-contract templates are drafts until deployed, verified, owned, and security-reviewed. A draft is not a tradable live contract.

## Why users and companies may join

For users: discover insights, test ideas, use reusable agents, and get a clear path from app features to practical digital services.

For developers: reduce repetitive scaffolding, explore reusable agent/contract patterns, and reach potential customers through a Pi-oriented audience and marketplace.

For companies: prototype internal workflows and customer-facing automation, evaluate agent offerings, and potentially rent or buy eligible digital assets rather than staffing every automation project from scratch. Enterprise adoption still depends on security review, data protection, uptime, support, and real-world validation.

For creators: package work into reusable products and monetize through actual sales, rentals, and subscriptions, subject to rights, platform rules, and payment availability.

## Network alignment and protection

- Pi SDK sign-in and Pi Mainnet identity configuration are separate from PFO accounting. The live U2A code currently serves the 30-day Premium pass only; it does not add PFO balance.
- Never represent PFO balances as Pi balances or use Pi branding to imply endorsement.
- Premium Pi U2A payments require the official app Incoming Wallet, server-side approval, completion/read-back, idempotent payment records and transaction reconciliation. Two completed Mainnet U2A payment records and two active 30-day entitlements are now present in the private server ledger. The current visitor's Pi Browser session must still be verified separately.
- The app's U2A Incoming Wallet is not an A2U Outgoing Wallet. Withdrawals/payouts require a separately authorized outgoing wallet and custody/signing controls.
- Pi Horizon is a read-only ledger/fee observation surface used here for fee estimates. It cannot authorize/complete U2A payments or execute compute jobs; payment approval uses the Pi Platform API, while compute requires Hermes/SoloHost runtime workers and trusted task attestation.
- No secrets, wallet seed phrases, private keys, or server API keys belong in client code, README examples, logs, or public repositories.
- Do not issue PFO for fabricated tasks, self-asserted compute, repeated receipts, heartbeats, or unverified code execution.
- PFO/PFOs are internal units only. No FPO token minting, blockchain transfer, redemption, or cash-out is part of this application.
- Smart contracts require audit, deployment evidence, and clear owner rights before they can be listed as live marketplace assets.

## Current state / release gates

- The production web app is deployed at the canonical Vercel URL. `GET /api/pi/feature-readiness` returned HTTP 200 with U2A `checkoutEnabled=true`, `livePiBrowserTransactionVerified=true` and `completedMainnetPaymentRecorded=true`.
- Supabase contains two completed Mainnet U2A payment records and two active/unexpired 30-day entitlements. The current user’s session and entitlement are not exposed through public endpoints.
- Premium U2A is enabled only as a one-time 0.0001 Pi / 30-day pass with manual renewal. No Pi purchase/top-up for PFO credits is available; native recurring billing is not enabled.
- PFO balances, transfers, marketplace spending and rewards are not enabled as a live money/token system; the readiness endpoint still reports micro-economy simulation-only with live balances, transfers and Pi top-ups disabled.
- PFO/Hermes schema and reward ledger exist, but automatic reward issuance remains gated off pending trusted independent attestation and owner approval.
- The merged heartbeat fix keeps liveness-only signals outside task quotas and reward ledger; it does not provide a hosted 24/7 compute worker by itself.
- Pi Network announced Pi Launchpad, DEX and AMM for Mainnet in Q1 2027. That is the announced future target, not a currently enabled Mainnet withdrawal path: https://minepi.com/blog/ecosystem-summit-begins/.
- A2U withdrawals, PiDEX tokenization, future earnings-funded PFO redemption and deployed smart-contract marketplace functions must not be marketed as active before their own official availability, policy, ledger and security release gates.

## Interoperability and runtime limits

- Agent profile bundles use the `foresight-paths-agent` v1 JSON format. They contain only a reviewed template key, user-selected name and mission text; import requires Pi sign-in and a currently enabled read-only template. No uploaded code, shell script, private key, token, wallet seed or arbitrary tool is accepted.
- Catalogue bundles use the `foresight-paths-catalog-reference` v1 format. They are references to an existing Mainnet catalogue row. The server matches the UUID, catalogue key and kind, then saves a private draft only. The 30,000 catalogue entries are not live services; all current catalogue rows are draft-only and disabled for Testnet/Mainnet.
- A different app can parse these versioned JSON formats, but it needs its own trusted adapter/runtime and policy review. Exporting a bundle does not remotely install it into a third-party app.
- Hermes/SoloHost compute is intended to move processing to user-controlled or approved Node/desktop workers. Today the heartbeat-only patch is deployed, but the web app's cloud-agent execution route remains disabled; no remote compute or 24/7 agent execution is claimed.

## Public links

- App: https://foresight-paths-mainnet.vercel.app
- GitHub: https://github.com/Ze0ro99/Foresight-Paths-M
- Pi Browser release guide: docs/PI_BROWSER_RELEASE.md
- Mainnet payment readiness: docs/MAINNET_PAYMENT_SUBSCRIPTION_READINESS.md
- Security and evidence gates: docs/SECURITY_AND_EVIDENCE_GATES.md
