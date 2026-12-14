# Free-First and Pi-Native Compute Architecture

Status: Architecture decision proposal  
Audit date: 2026-12-07  
Scope: Foresight Paths Mainnet, Hermes/SoloHost, Pi identity, payments, blockchain and future distributed compute.

## 1. Decision

Foresight Paths should be free-first, local-first, and Pi-native wherever Pi exposes a documented capability.

The application must not purchase hosted model tokens or cloud CPU merely because a task needs computation. It should first use deterministic code, cached public data, and a Pioneer-owned local device. It may distribute suitable, non-sensitive work to explicitly opted-in SoloHost workers when an authorized coordinator/worker interface is available. Pi identity and the Pi ledger should provide authentication, transaction records, and—when officially supported and independently tested—payment or settlement.

Free quotas are hard ceilings, not targets to evade. The application must stop, degrade gracefully, queue, or move eligible work to an opted-in local worker before exceeding a provider allowance. It must never create an unapproved bill, bypass a provider's limits, or treat a free plan as unlimited.

## 2. Three distinct Pi resource layers

### 2.1 Pi blockchain consensus

Pi's consensus is adapted from Stellar Consensus Protocol (SCP) and Federated Byzantine Agreement (FBA). It is used by Pi Nodes to agree on ledger state and transaction ordering. It is not a general-purpose execution environment for arbitrary AI prompts, model inference, application algorithms, or GPU jobs.

Use the chain for deterministic state transitions, transaction records, ownership, payment/escrow state where supported, and verifiable commitments. Do not send model weights, prompts, private user data, large matrices, or arbitrary agent loops to consensus or a smart contract.

Reference: https://minepi.com/white-paper/

### 2.2 Pi smart contracts and RPC

Pi's April 8, 2026 RPC announcement described the public RPC service as available on Testnet, with Mainnet release conditional on Testnet performance and reliability. Pi later announced a Mainnet Protocol 28 upgrade on October 16, 2026, including improvements to smart-contract maintenance. A protocol upgrade is not, by itself, proof that a public Mainnet RPC endpoint or every smart-contract capability is available to this application.

The current Pi developer subscription implementation guide still says its Subscription contract is preconfigured for Testnet. The November 2026 Ecosystem Summit showed subscription and x402 demos on Testnet. Therefore:

- Keep the existing verified Pi Platform API U2A payment path for the currently enabled one-time app pass.
- Use Testnet RPC and contract simulation for contract development only.
- Do not switch production subscriptions, x402 settlement, escrow, or worker rewards to a smart contract until Pi publishes the relevant Mainnet endpoint, contract address, network configuration, and production integration guidance, and the implementation passes independent tests and owner approval.
- Read-only RPC calls may be free where the official RPC service supports them; state-changing transactions still require network fees.

References:
- https://minepi.com/blog/rpc-server/
- https://minepi.com/blog/solohost-pi-desktop-0-6-4/
- https://developers.minepi.com/docs/subscriptions/Implementation
- https://minepi.com/blog/ecosystem-summit-begins/

### 2.3 Pi Node / SoloHost compute

This is the layer that can provide off-chain CPU/GPU/RAM for useful workloads. Pi's official announcements establish the following milestones:

- June 28, 2026: SoloHost beta was introduced for locally hosted apps and AI agents; distributed-computing applications were described as in progress.
- August 14, 2026: Pi reported an initial distributed-computing test with five volunteer Node runners. A SoloHost app connected to a Pi coordinator, dispatched jobs, processed them on participant devices, and reported results.
- October 22, 2026: Pi Desktop 0.6.4 improved optional remote access to local apps and added checks intended to restrict each app to its own files and network.
- November 18, 2026: Pi demonstrated AI-assisted SoloHost packaging. Pi described Docker-packaged apps as potential SoloHost workloads.

These are real capabilities and test milestones. They do not establish that every third-party app can currently call a public, unrestricted distributed-compute API. This repository must not invent a coordinator URL, undocumented protocol, worker registry, or entitlement endpoint. The integration must use Pi's official interface if/when the developer documentation or an authorized pilot provides it.

References:
- https://minepi.com/blog/pi2day2026/
- https://minepi.com/blog/pi-node-0-6-2/
- https://minepi.com/blog/solohost-pi-desktop-0-6-4/
- https://minepi.com/blog/pi-ecosystem-summit-2/

## 3. Execution placement policy

Every task must be classified before execution.

| Workload | Preferred execution | Reason and guardrail |
|---|---|---|
| Fee arithmetic, entitlement checks, validation, access policy | Deterministic application code | Exact, testable, no model tokens |
| Public event feeds, news, source metadata | Scheduled source ingestion plus Supabase cache | Fetch once, attribute, timestamp, cache and reuse |
| Private Pioneer notes and local workspace analysis | Pioneer-owned local device/model | Private data stays on the user's device unless explicitly shared |
| General local AI drafting | Hermes + Docker Model Runner on the opted-in device | Uses that device's own CPU/GPU/RAM; no per-token cloud API bill, but hardware, power and time are still consumed |
| Independent, non-sensitive, bounded compute jobs | Opted-in SoloHost worker pool once an authorized coordinator interface exists | Do not use for secrets, private raw data, payments or signing |
| Public UI, assets and static documents | CDN/static hosting | Avoid server rendering when the page does not need it |
| Identity and payment verification | Official Pi SDK + server-side Pi Platform API | Never replace server-side identity/payment verification with a client assertion |
| Ledger commitments and financial state | Pi chain/smart contracts only when official Mainnet support is published and audited | The chain verifies state; it does not perform the AI computation |

### Local model policy

- Default to the smallest validated local model.
- Offer larger models as explicit choices after checking the device's RAM/VRAM and disk.
- Keep the conservative 8,192-token context baseline until reproducible device benchmarks justify more.
- Do not make a cloud model call automatically when a local model is unavailable. Ask for explicit remote-provider configuration/consent or return a clearly labelled deterministic fallback.
- Never label deterministic rules as AI inference or a probability estimate.

## 4. Proposed distributed-job contract

The following is an application-level design, not a claim that Pi already publishes this exact protocol. It can be implemented against an official Pi coordinator when available, or tested as a clearly labelled private pilot with separately consented workers. A private pilot must never be described as Pi's native coordinator network.

Each job manifest should contain:

- A random, globally unique, idempotent job ID.
- An allow-listed job type and schema version.
- An input digest and bounded input reference; no raw secrets or cross-owner private data.
- Model digest and runtime version where applicable.
- Maximum CPU time, memory, disk, output size, and a deadline.
- Worker requirements: supported architecture, model, and memory floor.
- Consent scope: the exact task and data class the Pioneer approved.
- Attempt number and lease expiry to prevent double execution and stale workers.
- Validation policy: deterministic checks, redundant execution, challenge/replay, or human review.

A worker should return a signed receipt containing the job ID, worker/device identity, input and output digests, runtime/model identifier, timestamps, bounded resource measurements, and the result. A coordinator must validate the result independently before it is accepted. A heartbeat is only a liveness signal; it is not proof of useful work and must never earn PFO or Pi.

Initial eligible workloads:
- Public-data classification and normalization.
- Non-sensitive geospatial calculations.
- Deterministic simulation batches.
- Public-input model inference or model evaluation.
- Independent validation of public-source records.

Initially prohibited:
- Private Pioneer data without explicit, scoped consent.
- Private keys, wallet signing, payment approval/completion, or secrets.
- Arbitrary shell execution, unrestricted network access, or Docker control-plane access.
- Financial decisions or actions based only on unverified model output.
- Reward calculation from uptime, heartbeat count, submitted CPU counters, or self-reported work.

## 5. Free-tier operating envelope

Published quotas below are planning references, not guaranteed capacity. Recheck provider dashboards and terms before each production release.

### Vercel Hobby

Current published Hobby allowances include 100 GB fast transfer, 10 GB origin transfer, 1 million CDN requests, 4 active CPU-hours, 360 GB-hours provisioned memory, 1 million Function invocations, and 5,000 image transformations per month. Vercel states that Hobby may pause a team after included usage is exceeded; in most cases the feature remains unavailable until the 30-day period has passed.

Critical policy: Vercel's Hobby plan is restricted to personal/non-commercial use. Its fair-use rules explicitly treat requesting or processing payments from site visitors as commercial usage. Because this application has an enabled Pi U2A paid pass, do not treat Hobby as a compliant permanent production plan for the monetized service. Do not hide or route around that restriction. Use Hobby only for a genuinely personal/non-commercial development environment, or move the commercial production deployment to a provider/plan whose terms explicitly permit the intended use.

References:
- https://vercel.com/docs/plans/hobby
- https://vercel.com/docs/limits/fair-use-guidelines
- https://vercel.com/legal/terms

### Cloudflare Workers / Pages

Published Workers Free limits include 100,000 requests per day, 10 ms CPU time per request, and 128 MB memory. Pages Free currently allows 500 builds per month, one concurrent build, and a 20-minute build timeout; Pages Functions consume Workers request/CPU quotas.

This is suitable for static delivery, small edge routing, authentication handoff, cache headers, and lightweight coordination. The 10 ms CPU limit is not an AI inference runtime and should not be used for heavy synchronous analysis. A Free account is also not an SLA or a guarantee of unlimited production capacity; check the specific product terms and account usage before relying on it for revenue-generating production.

References:
- https://developers.cloudflare.com/workers/platform/limits/
- https://developers.cloudflare.com/pages/platform/limits/
- https://www.cloudflare.com/plans/

### Supabase Free

Current published Free allowances include up to two active projects, 50,000 monthly active users, 500 MB database size per project, 5 GB egress, 5 GB cached egress, and 1 GB file storage. Free projects may pause after one week of inactivity. Edge Function invocations have a separate quota (currently 500,000 per month on Free).

Keep the database as the application system of record, but reduce repeated reads with bounded caching and selective queries. Store large public archives outside the hot transactional tables where possible. Keep RLS enabled and never expose the server secret/service-role key to a browser or worker package.

References:
- https://supabase.com/pricing
- https://supabase.com/docs/guides/functions/pricing
- https://supabase.com/docs/guides/platform/billing-on-supabase

## 6. Cost-control rules

1. No provider may silently switch from free to billable on-demand usage.
2. Configure provider spending limits where available; keep Cloudflare Workers billing mode and any paid add-ons under explicit owner control.
3. No paid AI provider fallback by default. User-owned external API keys may be used only after clear opt-in, with quota and data disclosure.
4. Cache public feed responses by source and freshness window; use conditional requests and avoid duplicate refreshes.
5. Serve static content from CDN; use SSR only when it materially changes the response.
6. Keep one canonical production deployment workflow. Avoid scheduled rebuilds, duplicate pushes, and unnecessary Preview deployments.
7. Set per-user and global rate limits; use idempotency keys; bound payload sizes, function duration, model tokens and tool calls.
8. When a quota is near its limit, degrade in this order: cached public data → deterministic local result → opted-in local device execution → queued job. Do not exceed quotas by creating extra accounts, rotating identities, or evading provider controls.
9. Publish resource and availability status in the application so a user can distinguish live, cached, local, and unavailable results.

## 7. Phased implementation

### Phase A — now: free-first control plane

- Keep the current Vercel release stable while auditing the actual account usage meters.
- Measure current Supabase database size, egress, Edge Function invocations and source-refresh frequency.
- Keep static pages and assets cacheable; eliminate unnecessary SSR and repeated source requests.
- Retain one production deployment after successful CI; keep preview deployments limited to code that needs visual verification.
- Add quota-aware status reporting and fail-closed behavior. No paid provider fallback.

### Phase B — local Pi Desktop / SoloHost compute

- Finish the current local model selection package and run the official SoloHost validator.
- Test install, model pull, inference, restart, persistent volume and isolation on a disposable Pi Desktop profile.
- Publish the package as draft/unlisted for controlled volunteer testing before any public listing.
- Require explicit opt-in, visible resource requirements, local cancellation, and uninstall/revoke instructions.
- Record local task evidence without awarding rewards for heartbeats.

### Phase C — authorized distributed Pi compute

- Obtain the official Pi coordinator/worker integration specification or authorized pilot access.
- Implement a narrow adapter behind a feature flag; do not hard-code undocumented endpoints.
- Run a small set of non-sensitive, reproducible jobs with redundant validation and signed receipts.
- Compare output determinism, worker availability, failure rate, latency and actual resource consumption.
- Only then expand the workload catalogue.

### Phase D — blockchain-backed commitments and settlement

- Keep inference off-chain.
- Use the Pi ledger/smart contracts for ownership, job commitments, accepted-result digests, escrow and settlement only when the relevant Mainnet contract/RPC capability is officially available and audited.
- Keep Testnet simulations separate from Mainnet assets and ledgers.
- Obtain owner approval for any Mainnet contract deployment, reward policy, payout or escrow activation.

## 8. Release gates

A feature must not be marked as Pi distributed compute or blockchain-settled until all applicable gates pass:

- Official Pi API/coordinator access and target-network support are documented.
- A Pioneer explicitly opts in and can see/control the work and resource limits.
- Worker isolation and the Pi Desktop 0.6.4 app-scope checks pass.
- Job inputs, execution limits, leases, cancellation and idempotency are enforced.
- Receipts are cryptographically signed and independently verified.
- Reproducible end-to-end jobs complete on more than one volunteer device.
- No sensitive data or secrets leave the authorized trust boundary.
- Any payment/reward/contract path is independently tested and explicitly approved.
- Costs, quota consumption, fallback behavior and failure modes are observable.

## 9. Current repository boundary

The current Hermes package is a local SoloHost agent integration. Its local Docker Model Runner mode consumes the participating device's resources. The existing Hermes runtime pairing/heartbeat endpoint is not a distributed-job scheduler, and a heartbeat is not a compute receipt. The hosted cloud-agent endpoint remains fail-closed. PFO reward and compute settlement must remain disabled until the release gates above are satisfied.

The current Mainnet web app, Pi Platform API integration, Supabase records, and Pi ledger are distinct layers. A working Pi login or U2A payment proves neither a distributed-compute job nor an on-chain compute execution.

## Official Pi references

- SoloHost beta / Pi2Day 2026: https://minepi.com/blog/pi2day2026/
- Five-runner distributed-computing test / Pi Node 0.6.2: https://minepi.com/blog/pi-node-0-6-2/
- Pi Desktop 0.6.4 isolation and remote-access changes / Protocol 28: https://minepi.com/blog/solohost-pi-desktop-0-6-4/
- Summit AI/SoloHost app packaging: https://minepi.com/blog/pi-ecosystem-summit-2/
- Developer Web Console and MCP: https://minepi.com/blog/developer-web-console/
- Pi Platform API: https://developers.minepi.com/docs/api-reference/Platform
- Pi subscription implementation: https://developers.minepi.com/docs/subscriptions/Implementation
- Pi SCP/FBA whitepaper: https://minepi.com/white-paper/
