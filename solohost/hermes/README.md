# Foresight Paths — Hermes Agent (SoloHost)

This package installs the official Hermes Agent runtime and its built-in web dashboard on a Pi Desktop device through SoloHost.

## What it provides

- A local Hermes dashboard for creating and managing agent workspaces.
- A persistent named-volume workspace at `/workspace` for agent specs, Soroban contract source, tests, and reports.
- A password-protected dashboard available only through the local Pi Desktop/SoloHost port.
- A local Docker Model Runner option with no cloud API key.
- A native Google Gemini provider option using the Gemini API key entered in the SoloHost form.
- A custom HTTPS OpenAI-compatible provider option.
- A one-way, read-only MCP connection to Foresight Paths Mainnet aggregate 4D telemetry, Pi ledger/indexer health, public news/hazards/risk/scenario/source records, approved agent templates, and the 30,000-item draft blueprint catalogue.
- Six local Foresight skills for agent specifications, evidence research, skill authoring, contract design review, Obsidian curation, and subscription previews in `/workspace`.

## Install

1. Open SoloHost in Pi Desktop and create a new app.
2. Paste `docker-compose.yml` into the Compose field.
3. Paste `config_options.yml` into the install-form field.
4. Choose a model provider and set a unique dashboard password.
5. Install the package. The UI is published only on `127.0.0.1:19119`.

The dashboard authentication secret is generated on first start and stored in the persistent `hermes_home` volume. It is not printed or committed. The Foresight MCP URL is preconfigured; it requires no API key. All six skills are refreshed from an immutable Foresight repository revision on startup. Each download is size-capped and checked for its expected skill name and heading; if refresh fails, the last local copy is retained.

## Model choices

- **Local Docker Model Runner:** no provider API key is needed, but Docker Model Runner must be enabled in Pi Desktop and the device must have enough CPU/RAM. The default model is a small starter model; change the hidden model identifier only to one that Docker Model Runner can pull.
- **Google Gemini:** uses Hermes' native Gemini provider and the `GEMINI_API_KEY` entered in the SoloHost form. This key is local to the SoloHost installation and is not copied from Vercel. Google free-tier quotas may be insufficient for long-running agent sessions.
- **Custom:** requires an HTTPS OpenAI-compatible endpoint, exact model ID, and provider key.

## Foresight MCP connection

Hermes connects outbound to `https://foresight-paths-mainnet.vercel.app/api/mcp` and can call only the allowlisted read-only tools documented in `docs/HERMES_MCP_INTEGRATION.md`. The `get_4d_observatory_snapshot` tool returns aggregate Pi Mainnet ledger/indexer telemetry and public source status without exposing personal or device data. The `get_agent_catalog_drafts` tool exposes at most 30 public blueprints per request across the three catalog families. All entries remain drafts; Testnet and Mainnet execution flags stay disabled. It does not connect directly to Supabase, receive service-role credentials, or write data back to Foresight Paths. The hosted app does not call the local Hermes dashboard; no tunnel or public dashboard exposure is required.

The skills use public Foresight data only where required to create local agent specs, evidence briefs, Soroban contract design dossiers, skill templates, and Obsidian documents under `/workspace`. Outputs remain local drafts and are not registered, deployed, or charged automatically.

The Foresight MCP route becomes available only after its Mainnet pull request is merged and a successful SHA-256-safe Vercel production deployment completes. Until then, Hermes can run locally, but its Foresight tools will be unavailable. Do not treat a green workflow that skipped deployment as a successful release.

## Security boundary

- Do not enter `PINETWORK_API_KEY`, `PI_APP_VALIDATION_KEY`, `SUPABASE_SECRET_KEY`, wallet seeds, signing keys, or payment credentials into Hermes.
- Agents may draft code and tests in the local workspace. Review generated code and test it before use.
- Mainnet signing, contract deployment, wallet actions, payments, A2U, and subscription processing are not enabled.
- The dashboard port is loopback-bound. Do not change the host binding to a public interface or expose it through an unauthenticated tunnel.

The upstream-reuse, provenance, licensing and local-agent boundaries for this package are documented in the [Foresight open-source agent tooling integration policy](../../docs/ANTHROPIC_OBSIDIAN_LOCAL_AGENT_INTEGRATION.md).

## Verification boundary

The image tags are pinned to the Hermes Agent `v0.23.6` release. The package has not been started locally in this environment because Docker is unavailable. Run the official SoloHost hosted validator before publishing the package, then install it on a disposable Pi Desktop profile and verify login, model selection, workspace persistence, restart, and uninstall.

## Optional Foresight device pairing

The optional pairing client starts only after you supply a one-time code from the Premium-gated Foresight Workbench, or after a device has already been paired. It stores an Ed25519 private key under the persistent local `hermes_home` volume and sends only its public key during enrollment. Later signed heartbeats are zero-compute-unit liveness records; they do not run tasks, earn PFOs, grant subscriptions, or prove useful compute. Only the public Supabase publishable key is permitted in SoloHost settings. Never enter a Supabase secret/service-role key, Pi access token, Pi wallet seed, or payment credential. Clear the one-time pairing code from SoloHost settings after pairing.


## Two separate connection states

**Public Foresight MCP does not require device pairing.** The Hermes MCP server connects outbound over HTTPS using the preconfigured URL and can read the allowlisted public datasets after the Hermes provider and MCP configuration are loaded. Pairing is a separate, optional step used only to display this local device's signed liveness in the authenticated Pioneer Workbench. A missing pairing must not be interpreted as an MCP transport failure.

To register a local device:

1. Sign in to the existing Mainnet Foresight app with Pi and open the authenticated Workbench.
2. Use the Hermes device-pairing action to generate a single-use code. It expires after 30 minutes; do not share it or store it in source control.
3. In this SoloHost app's settings, provide the Foresight Supabase publishable key (the value starts with sb_publishable_) and the one-time pairing code. The endpoint is preconfigured.
4. Save and redeploy the SoloHost app once. The pairing client creates its Ed25519 key locally, enrolls the device, and then sends signed liveness heartbeats. Clear the one-time code from settings after successful pairing.
5. Return to the authenticated Workbench and refresh the Hermes status. A device is considered live only after a recent signed heartbeat.

The publishable key is used only by the device-side pairing client; it is not a service-role secret. Never substitute a Supabase secret key, Pi access token, wallet seed, or signing credential. If the one-time code is absent, the container does not start the pairing heartbeat process and the public MCP connector remains independently usable.

A successful heartbeat proves only that the paired device can sign a liveness message. It does not prove model inference, task execution, useful compute, an active subscription, or PFO reward eligibility. Heartbeats remain zero-compute-unit events.
