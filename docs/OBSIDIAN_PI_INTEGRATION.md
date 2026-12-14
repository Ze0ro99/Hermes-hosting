# Obsidian-Compatible Knowledge Layer for Foresight Paths

**Status:** Phase 0/1/2 foundation proposal implemented as a local-format library and templates; no production import, cloud sync, browser clipper, or device plugin is enabled.  
**Owner boundary:** Foresight Paths Mainnet — Pi-first, local-compute-first.

## Architecture principle

Obsidian is an open-format knowledge layer, not a permission to execute note content. Foresight generates and validates Markdown, YAML Bases, and JSON Canvas as documents. It does not run code found in those files. Canvas and note transformations are deterministic and operate on the Pioneer device/browser or the local Hermes runtime; they do not call Gemini, a paid API, or a hosted model.

Pi identity remains the gate for any future account-bound action. A local note export must work without a network connection. If a user opts into private Supabase backup later, only that user's files may be stored behind per-owner RLS and the export must remain available locally. No Pi distributed-compute capability is assumed to exist today; future Pi Compute is a separate integration when the network exposes a verifiable workload protocol.

## Format boundaries

- **Markdown (.md):** treat frontmatter, body, embeds, wikilinks, callouts, HTML, and links as untrusted text. Parse only an allowlisted frontmatter subset. Never evaluate HTML, scripts, Dataview expressions, shell blocks, JavaScript, or plugin directives.
- **Bases (.base):** YAML configuration only. No dynamic evaluation of formulas or filters in the Foresight application. The starter Base uses folder filtering and a table view. Formulas remain disabled until a constrained parser and type checker are reviewed.
- **Canvas (.canvas):** JSON Canvas 1.0 only. Validate schema, IDs, dimensions, edge references, URI protocols, file paths, object counts, and size before import/export. Only text/file/link/group nodes and ordinary edges are accepted; code execution is not a node type.
- **Attachments:** treat every attachment as untrusted binary data. No auto-open, OCR, script execution, macro execution, or remote embed fetching during import.

## Local-first and Pi boundary

1. Local computation: canonicalization, validation, layout, Markdown generation, and Canvas generation run without network access.
2. Identity: Pi Platform validation is required only when the user saves an account-scoped artifact or requests a protected service.
3. Storage: local PioneerVault is the primary copy. Supabase backup is an optional future user-owned private storage feature, not a shared public vault.
4. Models: a future writing assistant must prefer a model running on the Pioneer (DMR/SmolLM2/Llama/Qwen) and clearly identify model-generated text. Deterministic templates remain available when no local model is running.
5. Economics: no new PFO, subscription, marketplace, contract fee, or reward rule is implied by a vault, Canvas file, or generated agent template.

## Current implementation

- Focused skills authored under `skills/obsidian/`.
- Safe JSON Canvas 1.0 builder and validator under `lib/obsidian/json-canvas.mjs`.
- Original PioneerVault starter tree and Evidence Base template.
- Three draft-only agent briefs: Evidence Canvas Builder, Scenario Markdown Generator, and Knowledge Base Maintainer.
- Upstream repository manifest; no vendor clones, theme CSS, or plugins included.

## Deferred integration gates

- Browser clipper: permissions review, user-initiated capture only, source URL/time provenance, content sanitization, no remote page code execution.
- Importer: upload quarantine, archive traversal protection, extension/MIME/size allowlist, malware scan, ZIP bomb caps, owner-scoped private storage, user preview before catalog draft.
- Obsidian plugin: separate plugin repository/package, manifest, version compatibility, signature/provenance and security review; never auto-install it from Foresight.
- Agent Studio Canvas UI: local-only preview/editor, schema validation on every save, no execution button; only draft conversion.
- Contract Canvas: produce a plain-language specification and draft Soroban source only; a security review and human approval gate remain mandatory before any deployment.

## Explicit non-goals

This phase does not mirror eight upstream repositories, scrape a vault, run Obsidian CLI commands, install browser extensions, connect Sync/Publish, evaluate Bases formulas, generate Soroban bytecode, submit contracts, or enable paid external model APIs.
