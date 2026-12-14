# Foresight Paths Mainnet — Hermes MCP integration

Foresight Paths exposes a stateless, read-only MCP endpoint for Hermes and other compatible MCP clients:

`https://foresight-paths-mainnet.vercel.app/api/mcp`

## Hermes configuration

Add this entry to Hermes `~/.hermes/config.yaml` (or let the SoloHost package add it):

```yaml
mcp_servers:
  foresight_paths:
    url: "https://foresight-paths-mainnet.vercel.app/api/mcp"
    timeout: 30
    connect_timeout: 15
    tools:
      include:
        - get_4d_observatory_snapshot
        - get_global_news
        - get_active_hazards
        - get_risk_assessments
        - get_source_status
        - get_scenario_forecasts
        - get_read_only_agent_templates
        - get_agent_catalog_drafts
```

## Exposed read-only tools

- `get_4d_observatory_snapshot` — versioned aggregate 4D pipeline metadata, public source registry, Pi Mainnet ledger/indexer freshness, and rolling activity windows. Browser-derived Φπ/Hπ/Rnext and personal Hermes device status are intentionally excluded from public MCP.
- `get_global_news` — recent public news, source metadata, and evidence class
- `get_active_hazards` — active public hazard records and coordinates
- `get_risk_assessments` — public assessment summaries and confidence labels
- `get_scenario_forecasts` — published scenario snapshots with horizon, impact, and evidence labels
- `get_source_status` — enabled source registry and refresh status
- `get_read_only_agent_templates` — approved Mainnet read-only agent templates
- `get_agent_catalog_drafts` — browse the public 30,000-item blueprint catalogue, filtered by family, paginated with a zero-based `offset`, and limited to 30 records per call

The `get_agent_catalog_drafts` tool reads only `public.agent_catalog_templates` rows whose status is `available_draft`. Its query uses a fixed table/column allowlist, accepts only the three catalog-family filters (`smart_contract_agent`, `smart_contract`, `ai_agent`), and caps each response at 30 items. The public view exposes draft metadata and use cases only; no owner workspace, device registration, runtime receipt, price approval, signing or reward ledger is exposed. Both network execution flags are false for every generated blueprint.

The endpoint reads only through the Supabase publishable key and public RLS-protected tables. At the time this integration was prepared, the public `scenario_snapshots` and `risk_assessments` tables contained no published rows, so their tools may return empty results until the app saves reviewed forecasts. It also applies a best-effort per-instance limit of 60 tool calls per minute per client IP, caps each query at 30 records, supports bounded catalogue paging across the 30,000 draft rows, truncates long text fields, and times out Supabase requests. It never accepts a table name, URL, SQL fragment, service-role credential, or arbitrary query from the caller.

The 4D snapshot reads only aggregate public Pi views; it does not expose transaction account identifiers, Hermes devices, receipts, attestations, or user ownership. The signed-in Observatory may separately show a Pioneer’s own Hermes liveness through an owner-scoped, server-authenticated route.

It does not create or execute agents, deploy contracts, start subscriptions, approve payments, sign transactions, transfer Pi, or perform x402 settlement. Risk scores and forecasts remain explicitly provisional; returned records include provenance fields where available.

## Operational boundary

The Hermes runtime is a device-side service separate from the Vercel web application. A verified, fresh pairing heartbeat confirms device liveness only; it does not identify whether the operator selected a local or remote model provider. The Pioneer-only Observatory route checks this status server-side, while the public MCP deliberately omits personal pairing state. The MCP endpoint is a public data connector, not an execution bridge. Any future write-capable tools must be added separately with Pi identity verification, per-user authorization, explicit confirmation, rate limits, and audit records.


## Official Pi developer MCP versus Foresight MCP

The repository also keeps the official Pi Developers MCP server under the exact name `pi-developers` in `.cursor/mcp.json`, using `https://developers.minepi.com/mcp`. Cursor must complete any authorization prompt in the user's own session. This is a developer-documentation/integration server, separate from the `foresight_paths` MCP server configured for Hermes. The Hermes runtime is deliberately limited to Foresight's public read-only datasets; it is not granted Pi app-registration, wallet, payment, or deployment tools.

## SoloHost package

The existing SoloHost package is in `solohost/hermes/`:

- `docker-compose.yml` — pinned official Hermes Agent image, built-in dashboard, loopback-only UI, and persistent named volumes
- `config_options.yml` — local Docker Model Runner, Gemini, and custom HTTPS provider choices
- `skills/foresight-agent-builder/SKILL.md` — local agent, contract-draft, and subscription-preview workflow
- `README.md` — install and safety notes

The package configures Hermes to connect outbound to this Foresight MCP endpoint. It does not reuse the Vercel `GEMINI_API_KEY`; the operator chooses a local model, supplies a dedicated Gemini key in SoloHost, or supplies a custom provider key. No Pi wallet or payment credentials are requested. The hosted app does not call the local dashboard, so no inbound tunnel is required.


## Public MCP and private device pairing are different

The public Foresight MCP connector does not require a Pioneer login or a paired device. It exposes only the allowlisted public read-only tools. Device pairing is optional and belongs to the authenticated Pioneer Workbench; it registers a local SoloHost Hermes device so its signed liveness can be shown to that Pioneer. The public MCP response must continue to report pairing as private and unavailable to public callers.

A user who wants only Foresight news, hazards, public source records, or aggregate Pi telemetry can configure the MCP connector and skip pairing. A user who also wants their local device to appear in the private Workbench must generate the one-time, 30-minute pairing code while signed in with Pi, enter it into the SoloHost settings with the Supabase publishable key, save/redeploy, and then clear the pairing code. The local Ed25519 private key stays in the persistent Hermes volume. A signed heartbeat reports device liveness only: it is not task attestation, compute, a subscription, or an automatic PFO reward.


## Related integration review

See [the open-source tooling integration review](./OPEN_SOURCE_TOOLING_INTEGRATION_2026-12-11.md) for the decisions on FreeLLMAPI, day-trader-skill, ESLint Code Explorer and hermes-pi-dev, including the Mainnet safety boundaries.
