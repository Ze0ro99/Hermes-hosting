# Safe Quality Monitor Agent Activation Pack

## Scope

This release candidate adds three reviewed, read-only analysis templates to the existing Mainnet workbench. It is designed to increase useful agent coverage without opening cloud execution, wallet permissions, external actions, or paid compute.

## Added monitors

- **Financial Distress Signal Watch** — filters indexed public news in economy and energy categories. It reports source-attributed media signals and research next steps. It cannot score insolvency, predict bankruptcy, estimate credit risk, or issue trading/investment signals because licensed market, balance-sheet, and credit time series are not connected.
- **Global News Trend Watch** — groups the currently retrieved news sample by category. Counts represent connected-index coverage, not real-world event prevalence, trend calibration, or independent source corroboration.
- **Source Freshness Auditor** — summarizes enabled source-registry last-success timestamps as recent/aging/stale/unknown using the workbench's existing timestamp rules. It audits stored metadata; it does not independently probe provider uptime or validate article truth.

## Existing enabled read-only template set

The migration maintains a narrow allowlist of eight prototypes:
cyber-threat-watch, global-disaster-watch, news-source-verifier, public-health-watch, space-anomaly-observer, financial-distress-watch, global-news-trend-watch, source-freshness-auditor.

Each template requires no external credentials, runs only in the existing bounded simulation workbench, and must not write to Pi Mainnet, sign transactions, grant entitlements, or execute arbitrary tools.

## Production deployment order

1. Review this PR and pass exact-head CI.
2. Apply the migration 20261208120000_enable_safe_quality_monitor_agents.sql to the dedicated Mainnet Supabase project.
3. Deploy the matching Edge Function source (supabase/functions/agent-workbench) with the repository's approved Supabase deployment workflow.
4. Verify the workbench returns the three new template keys with mainnet_enabled=true, capability_level=prototype, and requires_external_credentials=false.
5. In Pi Browser, authenticate with a subscribed test Pioneer, save each new template as a private agent, run one simulation each, and verify source attribution, freshness, limits, and zero external actions/transactions/entitlements.
6. Confirm all results are partial/unavailable when source data is missing; never interpret missing records as an all-clear.
7. Record actual runtime results and only then update production evidence.

## Hermes and continuous operation

The Foresight public MCP endpoint is read-only and the Hermes SoloHost package is local-device compute. A real Pi Desktop/SoloHost install, provider response, workspace persistence, restart, and reinstall lifecycle still require a user-device test. This PR does not enable shared compute, cloud agent runs, rewards, payment signing, or autonomous continuous tasks. Existing scheduled news, hazard, CISA, and Pi Mainnet indexer refreshes remain separate server-side ingestion jobs; their health must be read from source registry timestamps and workflow/cron evidence, not inferred from UI availability.
