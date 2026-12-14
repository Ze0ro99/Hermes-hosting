# Pi Network alignment and compute-resource boundaries

Audit baseline: 2026-12-07. This document is an architecture contract for Foresight Paths, Hermes and future agent/contract execution. It distinguishes published Pi capabilities, announced experiments and this repository's implemented behavior.

## Non-negotiable distinction

Pi Mainnet is the identity, payment and verifiable-settlement layer for this product. Pi blockchain consensus and smart-contract execution are not, by themselves, a general-purpose GPU pool or an LLM inference API. A payment recorded on Pi does not prove that inference ran on Pi hardware.

Pi's public Node page describes the original Node design and explicitly warns that portions of the page refer to the initial Testnet plan and may not be up to date. It describes ledger validation/consensus roles and a longer-term direction for opted-in collective computation, storage and bandwidth. That page must not be read in isolation as a complete statement of Pi's later distributed-computing work.

Pi subsequently published two relevant milestones:
- On March 5, 2026, Pi described an OpenMind case study exploring how opted-in Pi Node operators could contribute unused computing resources to decentralized AI training and compute tasks.
- On August 14, 2026, Pi announced that an initial distributed-computing functionality test through a SoloHost app had been completed with five volunteer Node runners. Pi said the test exercised automatic task dispatch from a Pi coordinator, processing on participant devices and reporting results.

These announcements establish real research and an initial end-to-end pilot. They do **not**, on their own, establish that an unrestricted public compute marketplace, production scheduler/API, universal worker enrollment, independent task attestation, pricing/dispute process or Mainnet reward settlement is available to every app developer. Product claims must stay within the exact capability documented and tested.

Pi's April 8, 2026 RPC announcement released the RPC server on Testnet and said Mainnet release would depend on Testnet performance and reliability. Treat that as the status at the time of that announcement; verify current official availability before configuring any Mainnet RPC dependency.

## Official references

- Pi Node overview and its historical/initial-Testnet disclaimer: https://minepi.com/pi-node/
- Pi Node 0.6.2 and the August 14, 2026 SoloHost distributed-computing pilot: https://minepi.com/blog/pi-node-0-6-2/
- Pi Node decentralized-computing case study, March 5, 2026: https://minepi.com/blog/openmind-case-study/
- Pi Testnet RPC announcement, April 8, 2026: https://minepi.com/blog/rpc-server/
- Pi developer capabilities and documentation update, September 4, 2026: https://minepi.com/blog/dev-capabilities-documentation/
- Pi Platform API: https://developers.minepi.com/docs/api-reference/Platform
- Pi payments lifecycle: https://developers.minepi.com/docs/accept-payment/Payments

## Current implementation boundary

- Pi SDK / Pi Platform API: Pioneer authentication and the server-verified U2A payment lifecycle.
- Pi Horizon: read-only Mainnet ledger and fee observations; not an inference engine or distributed-compute scheduler.
- Supabase: application metadata, private ownership, quotas, receipts and audit records.
- Vercel: web/API hosting; not Pi-provided compute.
- Hermes on SoloHost: a local agent runtime on the participating Pi Desktop/Node host. Docker Model Runner inference uses that host's CPU/GPU/RAM. This local execution is not automatically the same thing as a coordinator-dispatched distributed-compute job; this repository must not claim that integration without an independently verifiable task-dispatch and result-reporting path.
- Hosted cloud-agent execution remains disabled until a separately authenticated and bounded worker service exists.
- Catalogue entries and imported bundles are drafts/references; they are not running agents or deployed contracts.

## Resource policy for models and agents

1. Prefer local inference on an opted-in Pioneer device (Docker Model Runner or another explicitly configured local OpenAI-compatible runtime). In this mode, prompts and private workspace data should remain on that device unless the user explicitly enables a separate remote service.
2. Keep the default model small for constrained devices. Offer larger models only as explicit choices; users must select according to available RAM/VRAM and disk. The 8,192-token context setting is a conservative configuration baseline, not a guarantee that every model fits every device.
3. Cloud inference is optional and must be separately disclosed, quota-limited and user-configured. A free tier is not a permanent availability or zero-cost guarantee.
4. Use deterministic code for calculations, fee arithmetic, entitlement checks, policy enforcement and contract validation. Do not spend model tokens on tasks that can be handled deterministically.
5. Cache source data and reusable model outputs with freshness and provenance metadata. Do not cache private user data across owners.
6. Bound every agent task by timeout, maximum tool calls, input/output size, resource quota, cancellation and idempotency key.
7. Record actual device/runtime, model identifier, prompt/output token counts when available, wall time, and measured compute evidence. Never infer compute from a heartbeat or user-submitted counter.
8. Only independently verified, unique work segments can qualify for future PFO accounting. Heartbeats are liveness only. Rewards stay disabled until an independently verifiable task-attestation path, abuse controls, transactional settlement and owner-approved reward policy are live.

## Pi-native integration policy

- Authenticate Pioneers through the official Pi Platform API; derive UID server-side.
- Charge for app services only through a verified Pi payment lifecycle: server-side approval, Pioneer signature, completion, read-back, exact destination/amount/network checks, and idempotent ledger reconciliation.
- Use Pi smart contracts only for deterministic state transitions, escrow/entitlements/marketplace settlement where the relevant Pi Mainnet contract capability and RPC are officially available and independently tested.
- Keep model inference off-chain. A Pi-connected compute workflow may use Pi for orders, escrow and settlement while an opted-in worker performs inference on its own hardware. That is different from computation performed by blockchain consensus.
- Never submit LLM prompts, model weights, arbitrary agent loops or large artifacts to a smart contract.
- Describe Pi's 2026 distributed-computing work as an announced case study and initial SoloHost pilot unless the specific production worker protocol and integration being used are independently verified. Do not imply that this repository is enrolled in Pi's coordinator-dispatched pilot unless a successful end-to-end run proves it.

## Release gates before this product enables distributed compute

1. The specific Pi compute coordinator/API and target-network availability are officially documented and accessible to this app.
2. Worker enrollment is opt-in, authenticated and bound to a verified Pioneer/device identity.
3. A scheduler dispatches bounded jobs and validates model/runtime compatibility and available resources.
4. Independent attestation binds task ID, worker identity, model digest, input/output digests, resource measurements and unique work-segment ID.
5. Worker sandboxing prevents arbitrary host access, secret exfiltration and cross-user data access.
6. Any payment/escrow settlement is tested on the appropriate Pi network; Mainnet settlement remains disabled until official support and owner approval.
7. Reproducible benchmarks, fault handling, abuse controls, cancellation and dispute resolution pass CI and a controlled pilot.
8. The product passes a real device-level test that records coordinator dispatch, worker execution, result validation and reporting. A package validator or heartbeat alone does not satisfy this gate.

Until all gates pass, label Hermes as local device compute, cloud model calls as external provider inference, and Pi as the identity/payment/settlement network with an announced and tested distributed-computing pilot—not as proof that this app currently provides open production compute.
