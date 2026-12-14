# Production and Runtime Audit — 7 December 2026

Audit scope: the merged Mainnet release at `6d1b29ed0c69a51e640a4e39c27052b72182b07012bc553ddfd84626231e61be`.

This is an evidence snapshot, not a claim that every external provider, Pi Browser flow, local device, or payment path has been exercised end to end.

## Release and hosting

- PR #151 is merged into `main`: https://github.com/Ze0ro99/Foresight-Paths-M/pull/151
- Mainnet CI #1006 completed successfully: https://github.com/Ze0ro99/Foresight-Paths-M/actions/runs/47911419179
- Vercel prebuilt staged deployment #831 completed successfully: https://github.com/Ze0ro99/Foresight-Paths-M/actions/runs/47911680918
- Production deployment `dpl_CNFwApXhgeDzBTNJfgja5McPt23X` is `READY`, targets the exact merge commit above, and has the canonical alias `https://foresight-paths-mainnet.vercel.app`.
- Vercel's project-domain record reports the canonical domain as verified. Its current deployment alias list includes the canonical hostname.
- The Vercel runtime-error summary returned no runtime errors in its selected 24-hour window. The Hobby-plan runtime-log query could not return the requested one-hour window because the retention window was exceeded; that query failure is not evidence that no request logs exist.
- The deployed Vercel file tree includes `out/api/mcp` and `out/portals/command-center`. The MCP entry is present in the production deployment output, but file presence alone does not prove a live protocol exchange.


## Direct production HTTP checks — 7 December 2026, 20:58–20:59 UTC

A fresh Vercel deployment fetch was performed against the canonical hostname. The following GET requests returned HTTP 200:

- `/` — application homepage.
- `/portals/command-center` — Command Center page.
- `/api/health` — `operational_with_restricted_features`. Application service is `ok`; Pi identity, data backend, and AI integration are configured but not runtime-verified by this diagnostic; source availability varies.
- `/api/news` — `status=ok`, `coverage=partial`, and `persistence=served_cache` at the check time. Conflict and energy had no returned articles in that response; an HTTP 200 does not imply complete news coverage.
- `/api/intelligence/overview` — `status=connected`.
- `/api/global-sense` — `status=ok`, `dataMode=live`, `coverage=partial`; USGS and NASA EONET reported live status, with 8 USGS and 6 EONET records in the response.
- `/api/pi/feature-readiness` — HTTP 200. Pi identity and session are configured, but identity runtime verification remains false. U2A diagnostics report checkout enabled, a recorded Mainnet payment, and `livePiBrowserTransactionVerified=true` based on private server-ledger evidence. This does not prove the current visitor's identity or session. The monthly pass remains a one-time 30-day purchase with manual renewal; native recurring billing is false. Micro-economy live balances, transfers, and Pi top-ups remain disabled.

The MCP endpoint was also fetched with GET and returned HTTP 405 with `Allow: POST, OPTIONS` and the body explaining that the stateless endpoint uses Streamable HTTP POST. This is the expected method response and confirms routing/method handling, **not** a successful MCP POST, protocol negotiation, tool-list response, or tool invocation. The live POST smoke remains unverified.

## External Cloudflare Git check

The external `Workers Builds: foresight-paths-m` check failed on this documentation-only PR. The same check also failed on PR #151's application branch and on the current main commit, while the relevant Mainnet CI and Vercel Production deployment checks succeeded. This is a pre-existing Cloudflare Git integration check failure, not evidence that this documentation-only commit changed the Worker. Its detailed Cloudflare build log requires access to the Cloudflare dashboard; the check was not bypassed or represented as passing. The separate Cloudflare backup deployment workflow #168 had previously completed successfully, but that workflow is not the same check or service.

## MCP production boundary

The deployed source defines a stateless Streamable HTTP POST endpoint at `/api/mcp`. It advertises exactly eight read-only tools:

- `get_global_news`
- `get_active_hazards`
- `get_risk_assessments`
- `get_scenario_forecasts`
- `get_source_status`
- `get_pi_mainnet_fee_quote`
- `get_agent_catalog_drafts`
- `get_read_only_agent_templates`

The route reads public Supabase datasets using the publishable key, limits request bodies, rate-limits tool calls, and explicitly states that payments, signing, transfers, agent execution, and contract deployment are not available through MCP.

**Live POST smoke status: not independently confirmed.** The repository contains a scheduled, secretless smoke workflow and `npm run smoke:mcp`; the script negotiates the MCP protocol, pings the server, checks the exact eight-tool allowlist and read-only annotations, then calls `get_source_status`. The direct GET check returned the expected HTTP 405 because this endpoint accepts POST. No successful current scheduled-run record was obtained through the available GitHub read interface. Do not report the live MCP POST smoke as passing until that workflow or an equivalent external POST test reports success.

Workflow definition: `.github/workflows/hermes-mcp-production-smoke.yml`.

## Supabase health and source freshness

- Project `zbnhrfndkonltgvwsiev` reports `ACTIVE_HEALTHY` (PostgreSQL 17.12).
- Supabase security, performance, and health checks completed with `issues=[]` for the warning-severity query.
- All five deployed Edge Functions are active: `news-refresh` v5, `hazard-refresh` v4, `cisa-kev-refresh` v1, `agent-workbench` v11, and `hermes-runtime` v1.
- Recent source-registry reads show successful refreshes for BBC News RSS, CISA KEV, NASA EONET, USGS earthquakes, WHO Disease Outbreak News, and NASA/JPL CNEOS.
- Two provider limitations were visible at audit time: GDELT DOC had no recorded successful refresh and its latest error was `GDELT_TimeoutError`; GDACS had a recent successful refresh followed by a timeout. These are source availability/freshness limitations, not reasons to fabricate replacement records.
- The last-24-hour Edge Function request-log aggregate contained 974 HTTP 200 responses and three HTTP 503 responses across the queried function endpoints. The 503s were two `news-refresh` calls and one `cisa-kev-refresh` call; later source-registry successes indicate recovery for those refresh paths. Continue monitoring provider timeouts.

## Hermes device and reward safety

The live policy row reports:

- `program_enabled=false`
- `pfo_per_compute_unit=1`
- `max_receipts_per_device_daily=50`
- `max_compute_units_per_device_daily=1000`
- `minimum_tasks_for_three_months=100`
- `subscription_months=3`

Live row counts at audit time were zero for:

- `hermes_runtime_devices`
- `hermes_runtime_receipts`
- `hermes_runtime_attestations`
- `hermes_reward_ledger`
- `hermes_device_pairing_codes`
- `pi_economy_reward_approvals`

The pairing, heartbeat, receipt, settlement, and approved-reward database functions are executable by `service_role` and PostgreSQL only; `anon` and `authenticated` execution privileges are false. RLS is enabled on the inspected pairing/device/receipt/reward tables. The attestation and approval tables have no client-facing policies in the inspected policy list.

The deployed `hermes-runtime` function supports one-time code pairing and signed liveness heartbeats. Heartbeats are explicitly non-rewardable and contribute zero compute units. The settlement function blocks when the reward policy is disabled and requires an independently verified external attestation before any PFO credit.

**Do not enable rewards or represent Hermes as a live distributed-compute network from this state.** There are no registered devices, accepted work receipts, independent attestations, or reward ledger entries. The current package is a local runtime pilot, not pooled compute.

## Owner-side and device-side gates not completed by this audit

1. In Pi Developer Portal, confirm the existing registered Mainnet app uses `https://foresight-paths-mainnet.vercel.app`. Do not create a duplicate app.
2. Compare the deployed root `/validation-key.txt` response with the private validation key issued in the existing Portal. A successful HTTP/route check does not prove equality with the owner's Portal value.
3. Open the app in Pi Browser and test native Pi sign-in, sign-out, mobile layout, Arabic RTL, Command Center interactions, and Canvas/Markdown exports.
4. On a disposable Pi Desktop profile, validate the exact Hermes SoloHost package lifecycle: install, local dashboard authentication, provider response, Foresight MCP connection, workspace persistence after restart, uninstall, and reinstall. Prior package-validator CI does not replace this real device test.
5. Obtain a green current live MCP POST smoke run before describing the production MCP exchange as verified.

The Pi Browser and SoloHost steps require the owner's Pi account/device and cannot be completed from this server-side audit session.

## Explicitly unchanged boundaries

- Hosted arbitrary cloud-agent execution remains fail-closed; the cloud-agent route is not an enabled general execution service.
- Hermes rewards remain disabled until independent attestation, abuse controls, owner approval, and a reviewed settlement path are operational.
- The 30,000 catalogue entries are draft blueprints, not 30,000 running agents.
- PFO/PFOs are internal application accounting units, not Pi cryptocurrency. Do not imply a Pi wallet balance or cash redemption.
- The Cloudflare backup Worker is not the canonical Pi app URL and its payment flags are disabled; it is not a payment-ready failover.
- Package version remains `2.0.13`; this audit does not create a new release or tag.

## Evidence links

- PR #151: https://github.com/Ze0ro99/Foresight-Paths-M/pull/151
- Mainnet CI #1006: https://github.com/Ze0ro99/Foresight-Paths-M/actions/runs/47911419179
- Vercel deployment workflow #831: https://github.com/Ze0ro99/Foresight-Paths-M/actions/runs/47911680918
- Production app: https://foresight-paths-mainnet.vercel.app
- Command Center: https://foresight-paths-mainnet.vercel.app/portals/command-center
- Hermes pilot readiness: https://github.com/Ze0ro99/Foresight-Paths-M/blob/main/docs/HERMES_PUBLIC_PILOT_READINESS_AR.md

## Live verification addendum — 7 December 2026, 21:07 UTC

This addendum supersedes the earlier statements above that the MCP production POST exchange was still unverified.

### MCP production POST smoke — PASS

A live external HTTP POST sequence was sent to the canonical production endpoint `https://foresight-paths-mainnet.vercel.app/api/mcp` through the Supabase project's `pg_net` HTTP client. This used the public read-only MCP route and did not send an API key, mutate application data, initiate a payment, sign, transfer, or execute an agent.

Observed responses:

- JSON-RPC `initialize`: HTTP 200, protocol `2025-11-25`, server `foresight-paths-mainnet`.
- `notifications/initialized`: HTTP 202.
- JSON-RPC `ping`: HTTP 200 with a valid result.
- `tools/list`: HTTP 200. The server returned exactly the expected eight tool names listed above. Every tool advertised `readOnlyHint=true` and `destructiveHint=false`.
- JSON-RPC `tools/call` for `get_source_status` with `{ "limit": 1 }`: HTTP 200, `isError=false`, and `structuredContent.ok=true`. The returned data contained one source record (NASA EONET), with a reported last-success timestamp of `2026-12-07T20:58:26.100838Z`.

This verifies the deployed POST transport, protocol negotiation, initialization notification, ping, exact read-only tool catalogue/annotations, and one live read-only tool invocation. It is an equivalent external execution of the repository smoke-test sequence; it is **not** a recorded GitHub Actions `workflow_dispatch` run, and it does not claim that all eight tool handlers were individually invoked.

The scheduled workflow remains configured for daily execution at 03:17 UTC and supports manual `workflow_dispatch`. No scheduled run for this audit commit was present when checked. Workflow: `.github/workflows/hermes-mcp-production-smoke.yml`.

### Post-merge CI, production, and Cloudflare recheck

- PR #152 (the original audit documentation change) is merged. Its merge commit is `881128f34e545f68a743a1d573465d36f191b158ec31003d6bd7ed303ecc8e5c`.
- Mainnet CI #1009 completed with conclusion `success`; all validation stages, including production build, passed: https://github.com/Ze0ro99/Foresight-Paths-M/actions/runs/47918130197
- GitHub Pages workflow #182 completed successfully: https://github.com/Ze0ro99/Foresight-Paths-M/actions/runs/47918127912
- The latest `foresight-paths-mainnet` Vercel production deployment remains `READY` on the previously validated application commit `6d1b29ed0c69a51e640a4e39c27052b72182b07012bc553ddfd84626231e61be`. No new Vercel build was created for the documentation-only PR #152. A fresh `/api/health` request at 21:06 UTC returned HTTP 200 and `operational_with_restricted_features`.
- Supabase warning-severity security/performance/health query returned `issues=[]`, with all three check groups complete.
- The Cloudflare GitHub App check `Workers Builds: foresight-paths-m` completed with conclusion `failure` on the exact PR #152 merge commit (check run 146974963726). The prior failures on PR #151 and the preceding main commit remain relevant baseline evidence. The check supplied no annotations; its detailed build log still requires the Cloudflare dashboard. This external failure remains unresolved and is not represented as a successful Worker deployment. The separate Cloudflare backup Worker deployment workflow is a different service/check.

### Safety state remains unchanged

No application code, Pi payment configuration, signing, transfer, smart-contract, Hermes reward, or agent-execution settings were changed in this addendum. U2A evidence remains a prior server-ledger payment record, not proof of the current visitor's Pi Browser session. Hermes rewards remain disabled; heartbeats remain non-rewardable; no claim of pooled compute is made.

### Individual MCP tool-handler verification — 7 December 2026, 21:09 UTC

After the protocol smoke sequence above, each of the eight advertised `tools/call` handlers was invoked individually with bounded read-only arguments. All eight ultimately returned HTTP 200, JSON-RPC `isError=false`, and `structuredContent.ok=true`:

- `get_global_news`: successful after one retry. The first Supabase `pg_net` client attempt ended with an HTTP/2 framing error before an HTTP response was recorded; the retry returned a public BBC economy item. Its record was labelled `evidence_class=unverified`, so the handler output must not be treated as an independently verified event.
- `get_active_hazards`: returned one current public USGS hazard record.
- `get_risk_assessments` and `get_scenario_forecasts`: both handlers succeeded but returned zero records at the check time. This is empty dataset coverage, not a protocol or handler failure.
- `get_source_status`: returned one registry record.
- `get_pi_mainnet_fee_quote`: returned a quote-only estimate for one Pi, with `billingEnabled=false`; no payment was created.
- `get_agent_catalog_drafts`: returned one draft blueprint with Testnet and Mainnet execution both disabled.
- `get_read_only_agent_templates`: returned one read-only template; this call did not create or execute an agent.

This extends the earlier smoke check to every individual tool handler. It still does not establish completeness of upstream datasets, calibrated risk/forecast records, live agent execution, payment settlement, or any transfer/signing capability.
