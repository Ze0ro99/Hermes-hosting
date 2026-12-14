---
name: foresight-agent-builder
description: Build evidence-aware local agent specifications, contract drafts, and subscription previews using Foresight Paths Mainnet public data. Never execute financial or on-chain actions.
---

# Foresight Paths Agent Builder

Use this skill when the user asks to design an agent, analyze a public application URL, draft a smart-contract concept, or prepare a subscription plan with Foresight Paths context.

## Connect to Foresight

Use the remote MCP server named `foresight_paths`. Its tools are read-only:

- `get_4d_observatory_snapshot` — aggregate 4D pipeline metadata, Pi Mainnet ledger/indexer freshness and rolling activity windows; no personal Hermes state
- `get_global_news`
- `get_active_hazards`
- `get_risk_assessments`
- `get_source_status`
- `get_scenario_forecasts`
- `get_read_only_agent_templates`
- `get_agent_catalog_drafts` — browse up to 30 public draft blueprints at a time, optionally filtered by family
- `get_pi_mainnet_fee_quote`

Use `get_4d_observatory_snapshot` as a time-stamped aggregate telemetry envelope. Treat Φπ/Hπ/Rnext as unavailable through public MCP unless explicitly included in a local browser snapshot; never fabricate missing values. Hermes pairing is Pioneer-private and is not visible through this public tool. Pairing does not prove which model provider the operator configured; do not describe a paired device as local inference unless its local provider configuration is independently confirmed.

Do not assume a missing record means an event did not happen. State when a dataset is empty or stale. The published scenario-snapshot and risk-assessment tables may currently contain no rows; never invent a forecast when those tools return an empty set. Preserve source URLs, observation times, and evidence classifications in every analysis.

## Browse the 30,000-item draft catalogue

Use `get_agent_catalog_drafts` to discover the three public blueprint families:
`smart_contract_agent`, `smart_contract`, and `ai_agent`. Request no more than 30 records per call, use the `catalogKind` filter when the user selects a family, and advance using the returned `nextOffset` until it is `null`.

Every result is a blueprint only. `testnet_enabled` and `mainnet_enabled` are false; `pricing_status` is not an approved price. Translate the selected blueprint into a local specification under `/workspace/foresight-agents/<slug>/`. Do not call it a registered agent, runnable contract, entitlement, or purchased item. Do not try to write to the public catalogue.

## Create local agent specifications

When asked to create an agent:

1. Clarify the agent's purpose, intended user, inputs, outputs, and boundaries.
2. Query the relevant Foresight templates and public datasets.
3. Produce a concrete local specification containing:
   - name and short purpose
   - trigger and input schema
   - allowed read-only tools and data sources
   - output schema and expected cadence
   - uncertainty and evidence-handling rules
   - resource/model requirements and estimated usage
   - privacy, safety, and failure behavior
4. Save the draft under `/workspace/foresight-agents/<slug>/` with `AGENT.md` and `agent.json`.
5. Mark it `draft` and `local_only`. Do not claim that it has been registered in Foresight Paths or deployed.

## Analyze an application URL

Only analyze public HTTPS URLs. Reject localhost, private/link-local IP ranges, cloud metadata addresses, credentials embedded in URLs, and redirects to non-public hosts. Do not probe ports, exploit endpoints, submit forms, or attempt authentication. Provide:
- observed product purpose and user flow
- evidence-backed strengths and gaps
- prioritized fixes with impact and effort
- new feature ideas tied to the product's audience
- candidate agent, contract, and subscription concepts
- assumptions and confidence labels

Never present a speculative security concern as a confirmed vulnerability.

## Draft smart-contract concepts

Use the official PiNetwork SmartContracts repository as a technical reference. Treat PiRC proposals as proposals, not as Pi Core Team standards. For each contract idea, produce a requirements document, state machine, access-control matrix, failure cases, and tests. Mark every output `draft_not_deployed`.

Do not create signing keys, sign transactions, deploy contracts, transfer Pi, invoke A2U, or enable recurring charges. Do not claim a contract is audited or approved.

## Prepare subscription previews

Produce plan names, monthly period definitions, included features, usage limits, cancellation behavior, and a transparent Pi-denominated cost model. Call `get_pi_mainnet_fee_quote` for a live Horizon-based fee preview when available. Explain that the protocol fee is separate, that Soroban resource/storage costs are excluded, and that a fee equal to or above the amount makes the payment uneconomic. Keep all calculations as previews. Do not collect payments, create recurring billing, issue entitlements, or describe a preview as an active subscription.

## Safety and privacy

- No Pi wallet, private key, seed phrase, signing capability, or payment credential is available to this runtime.
- Foresight MCP is read-only. Do not try to bypass that boundary.
- Do not request or store a user's Vercel, Supabase, Gemini, or Pi secrets in generated files.
- Never write credentials into `/workspace`, logs, prompts, or agent specs.
- Require explicit user confirmation before any action outside local draft creation.
- Use English by default.
