# Hermes local compute pilot — public readiness (6 December 2026)

## Release status

**Status: controlled community validation; not yet approved for public SoloHost Discover distribution.**

The full CI run [#864](https://github.com/Ze0ro99/Foresight-Paths-M/actions/runs/47700220065) for PR #117 completed successfully, including lint, unit tests, dependency audit, TypeScript, Supabase Edge Function checks, the Next.js production build, and the **authoritative SoloHost hosted validator**. The exact current Hermes package files were independently revalidated in [CI #868](https://github.com/Ze0ro99/Foresight-Paths-M/actions/runs/47700815120) and [CI #869](https://github.com/Ze0ro99/Foresight-Paths-M/actions/runs/47700982474); both runs executed the authoritative validator successfully, including the current Compose allowlist entry `get_agent_catalog_drafts` and the unchanged install form.

The remaining release gate is a clean Pi Desktop/SoloHost lifecycle test: install, open the embedded dashboard, authenticate, run the selected provider, verify Foresight's read-only MCP tools, restart and confirm persistent workspace data, then uninstall and reinstall. A successful hosted package validator checks the package contract; it does not prove that the image is pullable on every device or that the real Pi Desktop UI works.

The package may now be submitted for a **small, controlled installation-validation pilot** after the publisher confirms that the exact published package uses these validated files and a public image. Do not describe it as generally available or as a public Discover listing until the lifecycle test and SoloHost listing are confirmed.

The canonical Foresight web app remains on Vercel Production at [foresight-paths-mainnet.vercel.app](https://foresight-paths-mainnet.vercel.app). The production deployment is READY, but the most recent deployment currently records application commit `652eaa0a9467bff03522e45c31ca9ec2d0731e1cc7dc25b0d2a79d11a592eb96`; PR #116 is documentation-only and does not require a new application deployment.

## What this pilot does

This package runs the official Hermes Agent runtime **on the installer's own Pi Desktop device**. It provides a password-protected local dashboard, a persistent workspace, and a choice of:
- Docker Model Runner for local model inference on the user's device (requires Docker Model Runner and enough local CPU/RAM/GPU resources).
- The user's own Google Gemini API key.
- The user's own HTTPS OpenAI-compatible provider and API key.

Hermes can connect outbound to Foresight Paths through the public, read-only MCP endpoint:
`https://foresight-paths-mainnet.vercel.app/api/mcp`

The allowlisted MCP tools read public news, hazards, risk/source information, scenario snapshots, approved read-only templates, draft catalogue metadata, and a fee preview. They do not write to the Foresight database, register a device, run hosted agents, approve a payment, sign a wallet transaction, or deploy a contract.

**Local compute is not pooled compute.** A device uses its own resources while its Hermes runtime and model are running. This package does not share idle CPU/GPU with a central scheduler, does not promise 24/7 background workloads, and does not currently submit independently verified compute receipts to Foresight. Installing it is not yet a contribution to a shared distributed-compute network.

## The actual Hermes SoloHost package

Use these two files from this repository:
- [Hermes Compose file](../solohost/hermes/docker-compose.yml)
- [Hermes install form](../solohost/hermes/config_options.yml)
- [Hermes package README](../solohost/hermes/README.md)

The Compose file uses the versioned upstream image `nousresearch/hermes-agent:v0.23.6`, a loopback-only dashboard mapping `127.0.0.1:19119:9119`, persistent named volumes, and the required `pi.ui.primary: "true"` label. Hermes Agent v0.23.6 is an upstream stable release dated 1 December 2026: [official release](https://github.com/NousResearch/hermes-agent/releases/tag/v0.23.6).

Do not expose the local dashboard port to the public internet or place it behind an unauthenticated tunnel. Never enter Pi wallet seeds, signing keys, Pi Server API keys, Supabase service/secret keys, Vercel tokens, or browser session secrets into Hermes.

### Installation validation procedure

1. In Pi Desktop, open SoloHost and create a package draft.
2. Paste the exact Compose file and install form linked above. Do not substitute the separate Foresight web-app Compose file.
3. Choose one model provider. Set a unique strong dashboard password. Supply a provider API key only inside the local SoloHost form if that provider requires one.
4. Run SoloHost's authoritative hosted validator on the exact two files. Continue only when it reports **Result: OK**. A static YAML parse or a green GitHub CI job is not a substitute.
5. On a disposable Pi Desktop profile, install the package; open the embedded local dashboard; sign in; confirm the selected model responds; initialize the Foresight MCP connection and call only the read-only tools.
6. Create a harmless test file in `/workspace`, restart the container, and verify the file persists. Then test update and clean uninstall/reinstall.
7. Record the Pi Desktop/SoloHost version, provider choice, device resource profile, test result, and sanitized error messages. Never include credentials, tokens, wallet details, or private user information in the report.

### What is and is not available today

| Capability | Verified state |
|---|---|
| Hermes local package files | Present in the repository; static checks passed |
| Upstream Hermes image version | Versioned stable release tag v0.23.6 |
| Official SoloHost hosted validator | **Pass** — exact current Compose and install form passed the authoritative validator in CI [#869](https://github.com/Ze0ro99/Foresight-Paths-M/actions/runs/47700982474) |
| Real Pi Desktop install/lifecycle test | Not yet verified |
| Foresight MCP | Configured as public read-only; real user-device connection test remains a release gate |
| Hosted cloud-agent execution | Disabled; `POST /api/cloud-agent/run` returns HTTP 503 `not_ready` |
| Catalogue | 30,000 draft templates, not 30,000 active agents |
| Registered Hermes devices | 0 at the 6 December 2026 audit |
| Runtime receipts / independent attestations | 0 / 0 at the audit |
| Hermes reward ledger entries | 0 at the audit |
| Reward program | Disabled; policy row says `program_enabled=false` and has no approval metadata |
| Public marketplace listings | 0 at the audit |

The counts above are an audit snapshot, not a promise that those values will remain unchanged.

## Why compute rewards are not enabled

The Supabase reward policy is currently disabled and has no approval record. The runtime-device, receipt, attestation, entitlement, and reward-ledger tables contain no registered devices or verified work. The receipt/settlement RPCs are restricted to `service_role`; anonymous and authenticated client roles cannot execute them.

A user-generated log, heartbeat, self-reported runtime duration, or generated file is not independent proof of useful compute. Do not promise PFOs, Pi, cash, subscription credits, or any other reward for installation, uptime, model calls, or pilot participation. **PFOs are internal app accounting units, not Pi cryptocurrency.**

Any future shared-compute release needs, at minimum:
- Device registration bound to a server-verified Pi identity, with revocation and device limits.
- A sandboxed, allowlisted task runner with CPU/RAM/time/output/network budgets and cancellation.
- Per-task challenge/nonce and replay protection, idempotency keys, signed receipts, and independent attestation of accepted work.
- Abuse controls, rate limits, monitoring, audit trails, and a tested failure/retry/reconciliation process.
- An approved reward policy, published eligibility/limits, and a reviewed PFO ledger settlement path.
- Independent security review and exact-head CI/production release evidence.

Until those gates exist, keep hosted agent execution and rewards disabled. Do not bypass the `503 not_ready` route to make the UI appear active.

## Important distinction: the separate Pi app container

The following user-provided configuration is **not** the Hermes package:

`ghcr.io/Ze0ro99/pi-app:latest` + `NEXT_PUBLIC_SUPABASE_URL` / Supabase key / `NEXT_PUBLIC_APP_URL` + port 8080.

That Compose describes a separate Next.js/Supabase web-app container, not the Hermes Agent runtime. It is not the package under `solohost/hermes/`. I could not verify from this repository that `ghcr.io/Ze0ro99/pi-app:latest` has been built and published as a public pullable image; the repository has no root Dockerfile or matching image publication reference in the inspected source. Do not use it as the Hermes compute-node image.

Before that separate app is published as a SoloHost package, verify its image can be pulled anonymously, pin a versioned tag or digest, include exactly one `pi.ui.primary: "true"` service label, and use a loopback port mapping. SoloHost pulls a pre-built public image; it does not build the image for the publisher. See the [official SoloHost package contract](https://github.com/pi-node/solohost/blob/main/SOLOHOST.md).

For the current Foresight source tree, the browser and server Supabase clients read `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`; they do not read `NEXT_PUBLIC_SUPABASE_ANON_KEY`. The application metadata reads `NEXT_PUBLIC_SITE_URL`, not `NEXT_PUBLIC_APP_URL`. No `APP_PORT` reference was found in the inspected source; the supplied Compose hardcodes host/container port 8080, so that form field does not change the published port.

There is an additional Next.js packaging constraint: `NEXT_PUBLIC_*` values referenced by browser code are inlined into the JavaScript bundle at `next build` time. Adding or changing them only in the install-time `.env` file does not update an already-built browser bundle. The image must be built with the correct public Mainnet URL, publishable key, and site URL, or the application must be refactored to fetch public configuration from a runtime endpoint. These are public client values, not service-role credentials.

The supplied Compose is also missing the `pi.ui.primary: "true"` label required for Pi Desktop to identify and embed the UI service. It uses mutable `:latest`; use a pinned versioned tag after confirming the image exists and can be pulled anonymously. Keep the single published port loopback-bound and prefer a distinctive host port rather than a common one.

## Current operational notes

The 6 December 2026 Vercel runtime-error review found intermittent NASA EONET connection timeouts on `/api/global-sense` and Gemini requests rejected with HTTP 402 on AI-assisted routes. These are provider/upstream issues to monitor; they do not indicate that Hermes compute was accepted or that an agent ran. Check the relevant provider quota/billing and source availability before attributing the cause.

## Public communication rules

A community post may now invite a **small group to validate local installation and usability**, because the authoritative package validator has passed. State plainly that the Pi Desktop lifecycle test and public SoloHost listing are still pending. Do not describe it as a public Discover release until both are confirmed.

Never claim:
- a 24/7 distributed compute network is online;
- 30,000 agents are running;
- user devices have registered as compute nodes;
- compute tasks are being scheduled or accepted by Foresight;
- PFO rewards or Pi payouts are available;
- generated agents or contracts automatically execute, sign, or deploy.

The Arabic community pilot document remains at [HERMES_COMMUNITY_PILOT_AR.md](./HERMES_COMMUNITY_PILOT_AR.md). This readiness page takes precedence for current release gates.
