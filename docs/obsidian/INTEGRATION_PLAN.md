# Obsidian Integration Roadmap

## Phase 0 — Governance and supply chain (current)
- Record upstream links and licensing decisions in `external/obsidian-tools/UPSTREAMS.md`.
- Keep vendor projects link-only; immutable SHA and license review precede any source copy.
- Require local-first processing and fail closed on unknown file formats.

## Phase 1 — Agent skills (current)
- Author Markdown, Bases, JSON Canvas, CLI safety, and Defuddle guidance under `skills/obsidian/`.
- Generate three draft templates for Evidence Canvas Builder, Scenario Markdown Generator, and Knowledge Base Maintainer.
- Do not interpret skill instructions as executable shell or tool calls.

## Phase 2 — Canvas as an intermediate representation (foundation)
- JSON Canvas 1.0 validator and deterministic evidence/workflow builders are provided.
- Next: map real Observatory source-attributed records into the builder via an explicit local UI action.
- Future Canvas-to-agent and Canvas-to-Soroban conversion must output drafts only and pass a schema + policy validator.

## Phase 3 — Vault and import
- PioneerVault tree and templates are provided.
- Next: local file export/import with preview, path traversal protection, and attachment quarantine.
- Optional Supabase backup requires per-owner RLS and an explicit opt-in.

## Phase 4 — Clipper, importer and plugin
- Browser clipping and bulk import are separate permissioned components.
- An Obsidian plugin must be a separate reviewed package; do not install it from the Foresight web app.
- No browser scraping, extension permissions, or plugin execution in the present release.

## Phase 5 — Analytics and product surfaces
- Local Canvas previews in Observatory and Agent Studio.
- Agent catalog preview remains read-only; marketplace preview only after marketplace gates open.
- Minimal-inspired styling must be independently authored; no copied theme CSS/assets.

## Phase 6 — Pi Compute and local models
- Default to the Pioneer local provider (SmolLM2 initially, user-selected Llama/Qwen alternatives).
- Keep deterministic outputs if no model is available.
- Any future Pi distributed-compute path must have a verifiable job protocol, resource pricing and user consent; this roadmap does not claim Pi Compute is currently available.
- Block new hosted paid-model integrations unless explicitly owner-approved and separately reviewed.
