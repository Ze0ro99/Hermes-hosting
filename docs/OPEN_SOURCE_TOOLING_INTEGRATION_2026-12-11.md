# Open-source tooling integration review — 11 December 2026

This review records how the four supplied repositories can help Foresight Paths without turning experimental developer tools into Mainnet dependencies. The default architecture remains Pi-first, device-local where practical, and read-only unless a separately reviewed user-authorized capability exists.

## Decision summary

| Repository | License / provenance checked | Useful contribution | Foresight decision |
|---|---|---|---|
| [Ze0ro99/freellmapi](https://github.com/Ze0ro99/freellmapi) | MIT fork of tashfeenahmed/freellmapi | Local OpenAI-compatible router, per-key quota tracking, fallback-chain experimentation | Local development / operator-owned lab only. Do not make it a Production or Mainnet inference dependency. The upstream README explicitly says personal experimentation and learning, not production, and says free tiers are not a stable supported inference substrate. |
| [Ze0ro99/day-trader-skill](https://github.com/Ze0ro99/day-trader-skill) | MIT fork of Jakeschincariol/day-trader-skill | Risk limits, source attribution, offline fixtures, repeatable backtests, paper-first workflows | Reuse only generic research, provenance and simulation patterns in a separate optional market-research skill. Do not import its Alpaca broker/order-execution path into Foresight or connect it to Pi wallets, PFO, subscriptions or Mainnet agents. |
| [eslint/code-explorer](https://github.com/eslint/code-explorer) | Apache-2.0 | Visual AST, scope and code-path exploration for JavaScript and TypeScript | Developer workstation / isolated tooling only. It is a separate Vite application (Node.js 24+), not a drop-in Next.js library or a user-facing Mainnet feature. Run it outside the production app when reviewing generated code and skills. |
| [Ze0ro99/hermes-pi-dev](https://github.com/Ze0ro99/hermes-pi-dev) | Fork of azrlb/hermes-pi-dev-team; no repository license declaration was exposed in the repository metadata inspected | Stack detection, complexity classification, structured work planning and failure summaries | Do not vendor or run the autonomous zero-human-gate pipeline. Reuse only independently authored checklists and classification ideas. No Beads, Pi subagent, Telegram, cron, unrestricted shell, auto-merge or auto-deploy workflow is added to Mainnet. Confirm a compatible license before copying source code. |

## Free inference: local experimentation, not a Mainnet service guarantee

FreeLLMAPI already supports an OpenAI-compatible custom endpoint, and the Foresight Hermes SoloHost package already has a custom HTTPS provider option. That is sufficient for an operator to experiment with a self-hosted router without changing Foresight's Production backend.

Important constraints:

- The stated provider/model counts and aggregate token capacity are upstream project claims, not a contractual quota or an entitlement available to every Foresight user.
- Free provider terms, request limits, model availability, geographic eligibility and rate limits belong to each upstream account and can change independently.
- Provider keys must stay in the operator-owned local router. Never place the unified router key, upstream provider keys, encryption key or admin credential in the browser, Foresight database, public source, Pi app configuration or public MCP.
- Do not proxy multiple users' traffic through personal free-tier accounts or treat account pooling/failover as permission to bypass provider limits.
- Keep Docker Model Runner as the no-cloud-key local option. If a user explicitly chooses a custom provider, disclose the provider, model and its own quota/retention terms. Fail closed when unavailable; do not silently switch to a paid model.

No FreeLLMAPI container, database, key, model endpoint or provider quota is added to Vercel, Cloudflare Workers or Supabase by this change.

## Day-trading material: research-only boundary

The day-trader repository contains useful examples of explicit maximum-loss rules, paper trading by default, deterministic offline tests, SEC filing-first research and replay-based strategy evaluation. Its own README describes a broker tool that can submit approved orders, with Alpaca as an integration target. These are not Foresight Mainnet capabilities.

Any later market-research module must be opt-in and separate from Pi economics. It may show attributed market data, filings, simulations and paper-only results, with timestamps and stale-data warnings. It must not send broker orders, recommend trades as guaranteed outcomes, use Pi wallet balances, convert PFO into securities budget, or create autonomous portfolio activity. The supplied Yahoo chart endpoints are unofficial and may lag; SEC endpoints require a real operator User-Agent and polite request pacing.

## Code Explorer: isolated developer tool

Code Explorer is a purpose-built AST/scope visualization app for writing and debugging ESLint rules. It can help developers inspect generated JavaScript/TypeScript and investigate parser/scope behavior. It is not a production runtime dependency and should not be embedded wholesale into the main Next.js application. Keep its Node 24+ Vite build and browser dependencies isolated from the Pi Browser client bundle.

## Hermes and the actual user connection flow

The Foresight-owned `solohost/hermes/` package remains the supported route for a user's device-local Hermes runtime. Its public MCP connection and private device pairing are two separate states:

1. Public MCP is outbound, read-only and does not require a Pi account or a paired device.
2. Optional pairing is started by the Pi-authenticated Pioneer from the private Workbench. A one-time code expires after 30 minutes.
3. The SoloHost pairing client uses only the Supabase publishable key, creates an Ed25519 key locally and keeps the private key in its persistent local volume.
4. Signed heartbeats confirm device liveness only. They are zero-compute-unit events and do not prove model inference, completed work, subscription status or PFO reward eligibility.

A Production read-only inspection during this review found no registered Hermes runtime devices, pairing codes, runtime receipts or Hermes subscription entitlement rows in the inspected Mainnet tables. This is consistent with no device being paired at the time of inspection. It does not prove that no user has ever opened the public MCP connector: public MCP access does not create a device-pairing row.

## Required engineering gates

- Preserve Pi authentication, per-Pioneer RLS and private device status.
- Keep public MCP to its explicit read-only allowlist; never expose pairing codes, device IDs, receipts, attestation records, owner UIDs or local dashboard credentials.
- Keep local inference opt-in and local secrets on the device. Do not insert production provider keys in the client or Supabase public tables.
- Keep agent/contract output as local drafts. No external actions, broker orders, wallet signing, Pi transfers, x402 settlement, rewards activation, contract deployment or auto-merge are authorized by these repositories.
- Use deterministic tests and source freshness metadata. Missing provider/source data must be labelled unavailable or partial, never fabricated as zero or live.
- Review licenses and pin upstream revisions before copying or adapting code; maintain the required MIT/Apache notices.

This document is an integration decision record, not proof that external tools have been installed, that users have paired a device, or that a free inference allowance is guaranteed.
