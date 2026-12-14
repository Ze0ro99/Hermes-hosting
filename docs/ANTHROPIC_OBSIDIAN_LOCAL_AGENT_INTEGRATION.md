# Open-Source Agent Tooling Integration: Anthropic + Obsidian + Pi Compute

**Status:** Draft integration policy / documentation-only branch  
**Date:** 2026-12-07  
**Target:** Ze0ro99/Foresight-Paths-M Mainnet, Agent Studio, Observatory, PioneerVault, Hermes/SoloHost  
**Policy:** Free-first, local-first, Pi-identity-gated, no paid provider fallback by default

## Purpose

Use selected public Anthropic and Obsidian repositories as engineering references and optional authoring assets to improve Foresight's skills, agent blueprints, document generation, workflows, and evaluation. Do not wholesale clone or execute upstream projects in the production runtime. Upstream repositories are starter material, not proof of free inference, Pi-native compute, production security, or compatibility with Foresight's existing agent and financial gates.

## Anthropic repository map

| Repository | Foresight use | Integration mode / guardrail |
|---|---|---|
| [claude-code-playground](https://github.com/anthropics/claude-code-playground) | Study CLAUDE.md, hooks, workflows, demo structure and skill authoring | Reference only. Anthropic DevRel describes it as a playground, not an official product or canonical best-practice set; entries may break and are not accepting outside contributions. Do not install its hooks in production. |
| [skills](https://github.com/anthropics/skills) | Learn Agent Skills packaging; selectively adapt document creation, structured analysis and validation patterns | Review skill instructions, scripts and per-folder license. Convert approved patterns to Foresight-owned, local-first skills; never assume every skill is safe to run or has identical licensing. |
| [claude-plugins-official](https://github.com/anthropics/claude-plugins-official) | Catalog/reference for extension and MCP plugin design | Discovery/reference only. Plugins can grant filesystem, shell, network or MCP access; no automatic installation or production execution. A plugin that messages Claude via Telegram is not a Foresight bot runtime. |
| [launch-your-agent](https://github.com/anthropics/launch-your-agent) | Study guided agent setup, configuration and scheduling UX | Adapt the interview and task-plan concepts into draft-only Foresight Agent Studio flows. Any schedules must use Foresight's existing owner authorization, quotas, kill switch and audit policy; no upstream hosted runtime is adopted. |
| [knowledge-work-plugins](https://github.com/anthropics/knowledge-work-plugins) | Study role-based skills for research, finance, legal, marketing and operations | Extract domain checklists and prompt structures after license/security review. Keep analysis source-attributed, bounded, and non-authoritative; never give legal/financial plugins transaction or signing permissions. |
| [claude-quickstarts](https://github.com/anthropics/claude-quickstarts) | Study deployable app patterns, support bot structure, tool calling and data reader examples | Architecture/reference only. Claude API examples may require a paid or quota-limited external provider; do not port provider calls into Mainnet or create a hidden fallback. Rebuild eligible patterns using local models and Foresight APIs. |
| [prompt-eng-interactive-tutorial](https://github.com/anthropics/prompt-eng-interactive-tutorial) | Internal training and evaluation examples for prompt quality, chaining and tool-use policies | Learning/test reference, not a runtime dependency. Revalidate examples against current local models; tutorial examples may target older models and do not guarantee production performance. |

## Obsidian compatibility map

| Repository | Foresight use | Integration mode |
|---|---|---|
| [obsidian-skills](https://github.com/obsidianmd/obsidian-skills) | Markdown, Bases, JSON Canvas, CLI and Defuddle authoring patterns | Foresight-owned, reviewed skills under `skills/obsidian/`; no automatic shell/CLI execution. |
| [jsoncanvas](https://github.com/obsidianmd/jsoncanvas) | Interchange format for evidence, scenarios and agent flow diagrams | JSON Canvas 1.0 serialization/validation; Canvas is a document, never executable workflow. |
| [kepano-obsidian](https://github.com/kepano/kepano-obsidian) | Bottom-up vault organization | Original PioneerVault folder/template, with attribution and no wholesale clone. |
| [obsidian-minimal](https://github.com/kepano/obsidian-minimal) | UI design inspiration | Independently authored Foresight tokens/components; no theme CSS, assets, logos or proprietary visual material copied. |
| [obsidian-clipper](https://github.com/obsidianmd/obsidian-clipper) | User-triggered page capture/export flow | Future optional handoff; no background capture, extension install or remote-page code execution. |
| [obsidian-importer](https://github.com/obsidianmd/obsidian-importer) | Import workflow and supported source formats | Future quarantine-and-preview importer; size caps, archive traversal defense, type allowlist and draft-only output. |
| [obsidian-sample-plugin](https://github.com/obsidianmd/obsidian-sample-plugin) | Separate plugin scaffold reference | No plugin is auto-installed or executed by Foresight. Any future plugin must be separate, versioned, permission-reviewed and owner-installed. |
| [obsidian-help](https://github.com/obsidianmd/obsidian-help) | Link users to official product documentation | Link-only until license and redistribution rights are confirmed. |

Existing integration docs and manifest remain authoritative for licensing, local storage and data safety: [OBSIDIAN_PI_INTEGRATION.md](OBSIDIAN_PI_INTEGRATION.md), [UPSTREAMS.md](../external/obsidian-tools/UPSTREAMS.md), [FREE_FIRST_PI_NATIVE_COMPUTE_ARCHITECTURE.md](FREE_FIRST_PI_NATIVE_COMPUTE_ARCHITECTURE.md).

## Architecture: reuse patterns, not external runtimes

1. **Skill intake:** read upstream README, license, security notes and scripts; record immutable commit SHA, license, provenance and intended use. Treat upstream skill content as untrusted.
2. **Adaptation:** write Foresight-owned skill folders with frontmatter, purpose, allowed inputs/outputs, required gates, offline fallback, tests and source attribution. Never import an upstream instruction that asks to bypass auth, exfiltrate secrets, use unrestricted shell, or auto-install plugins.
3. **Execution order:** deterministic code → cached/source-attributed public data → user-opted local SoloHost model → explicitly consented and separately configured external provider only if a future release allows it. Current default is no external paid provider.
4. **Local inference:** use the current SoloHost Docker Model Runner choices (SmolLM2 low-resource default, Llama 3.2 general, Qwen3 reasoning, Qwen3 Coder). Keep the conservative 8,192-token context and device memory limits. Do not assume these models can run on every Pioneer.
5. **Pi boundary:** Pi identity authenticates users; Pi ledger/contract features represent deterministic financial or ownership state only where official Mainnet support exists. SCP consensus is not general AI compute. Pi's distributed compute milestones do not authorize an undocumented public coordinator API.
6. **Agent artifacts:** an agent package is a draft bundle of `.md`, `.canvas`, `.base`, JSON manifest and tests. Import/export, preview and validation can be enabled without enabling task execution, remote shell, contract deployment, payments or rewards.
7. **Hermes:** current pairing/liveness proves device key possession and device availability only. Heartbeat remains zero compute units. Do not convert presence into compute reward, verified task execution or Premium entitlement.
8. **Data:** private PioneerVault remains local. Any future Supabase sync must be opt-in, owner-scoped, private-schema/RLS protected, size-limited, encrypted where appropriate and removable/exportable. Imported documents are untrusted and never executed.

## Proposed implementation phases

### Phase A — Inventory and compatibility tests (safe, no production runtime change)
- Add an upstream repository inventory with license/provenance/last-reviewed SHA and selected folders.
- Build a test harness to validate Foresight skill metadata, allowed tools, output schema, network policy and safety tags.
- Create source-attributed sample tasks for research memo, document/PDF outline, evidence Canvas and structured data analysis.
- Add a prompt regression suite using deterministic fixtures and local-model optional tests; never assert model output is factual without source checks.

### Phase B — Agent Studio skill library (draft-only)
- Add reviewed Foresight skills: Evidence Analyst, Markdown Report Builder, Canvas Evidence Mapper, Scenario Brief Writer, Data Table Auditor, Safe Import Triage and Local Agent Package Builder.
- Add skill catalog metadata: compute location, model requirement, network access, data sensitivity, capability scope, max input/output, expected cost, deterministic fallback and approval gate.
- Restrict new skills to read-only and draft-producing tools by default.

### Phase C — Obsidian workbench integration
- Extend the current local Canvas route from schematic preview to coordinate-preserving editor only after accessibility, large-file and safe-link tests.
- Add Markdown generation and safe YAML Base templates; do not evaluate formulas, Dataview, HTML, scripts or plugin directives.
- Add explicit local export/import, provenance metadata and user preview. Do not implement cloud sync or browser extension permissions in the same PR.

### Phase D — Local agent packaging
- Generate a draft bundle: `agent.md`, `workflow.canvas`, `inputs.schema.json`, `outputs.schema.json`, `skill-manifest.json`, tests and a readiness report.
- Validate schema, resource bounds, source attribution, tool allowlist and Pi Compute Boundary before catalog insertion.
- Catalog insertion remains draft-only; no auto-publishing, marketplace activation, contract generation execution or reward ledger writes.

### Phase E — Optional distributed worker pilot (separate release)
- Wait for documented/authorized Pi coordinator integration or label a separately consented private test as non-Pi-native.
- Permit only independent, bounded, non-sensitive jobs; signed receipts, idempotency, leases, output validation, replay resistance and worker opt-out are required.
- Do not transmit wallet material, Pi tokens, session secrets, private raw notes, payment data or signing tasks.
- Keep task settlement and PFO reward flags disabled until independent verification and owner-approved policy.

## Release acceptance criteria

- No upstream repository is wholesale copied into production or executed at install time.
- License and attribution checks pass for every adapted asset or code segment.
- No external model API is called by default; missing local model yields a clearly labeled deterministic/draft fallback.
- Markdown, Canvas, Bases and imported files are treated as untrusted data.
- Pi identity and existing Premium/payment gates remain unchanged.
- No change to PFO economics, Mainnet wallet, payments, contracts, marketplace, Hermes rewards or device enrollment.
- Tests cover malicious links, path traversal, oversized files, prompt injection in notes, unsafe plugin instructions, malformed JSON, schema drift and unauthorized tool requests.
- Exact-head GitHub CI, official SoloHost package validator and relevant preview smoke tests pass.
- Production deployment requires separate release review; docs/skills-only work does not trigger or claim a production rollout.

## Links

- https://github.com/anthropics/claude-code-playground
- https://github.com/anthropics/skills
- https://github.com/anthropics/claude-plugins-official
- https://github.com/anthropics/launch-your-agent
- https://github.com/anthropics/knowledge-work-plugins
- https://github.com/anthropics/claude-quickstarts
- https://github.com/anthropics/prompt-eng-interactive-tutorial
- https://github.com/obsidianmd/obsidian-skills
- https://github.com/obsidianmd/jsoncanvas
- https://github.com/kepano/kepano-obsidian
- https://github.com/kepano/obsidian-minimal
- https://github.com/obsidianmd/obsidian-clipper
- https://github.com/obsidianmd/obsidian-importer
- https://github.com/obsidianmd/obsidian-sample-plugin
- https://github.com/obsidianmd/obsidian-help
