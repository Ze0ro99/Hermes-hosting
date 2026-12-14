# Reusable repositories and components — review before extraction

This inventory identifies resources owned or made available by the project owner. It does not authorize blindly copying complete repositories. Every extracted component needs provenance, dependency, security, license and test review. Keep the current Mainnet application as the production source of truth.

## Existing Foresight Mainnet components

| Portal | Existing Mainnet source candidates | Extraction decision |
|---|---|---|
| `pfo-wallet` | `components/WalletCenter.tsx`, `components/PiMicroEconomyPanel.tsx`, `app/portals/wallet`, verified payment and subscription APIs | Reuse wallet presentation and read-only views; keep Pi Auth, receipt verification and entitlement writes in the Mainnet platform shell. |
| `foresight-intelligence` | `components/MapLibreCanvas.tsx`, `components/TrajectoryMap.tsx`, global-sense/news/market-indicators APIs | Reuse mapping and evidence display; validate each provider, source timestamp, license and forecast calibration. |
| `foresight-link-sentinel` | `components/LinkScannerPanel.tsx`, URL-analysis API routes | Reuse passive scanning UX only after SSRF/redirect/private-network controls are tested. Do not execute target code by default. |
| `foresight-scenario-studio` | `components/ScenarioDetailDrawer.tsx`, `components/ResearchWorkspace.tsx`, `components/VisualPathBuilder.tsx`, Obsidian Canvas routes | Reuse canvas and scenario composition; preserve source evidence, author ownership and version history. |
| `pi-neural-4d-observatory` | `components/Neural4DEngine.tsx`, `components/NeuralFilamentsCanvas.tsx`, `components/PiTransactionFlowGraph.tsx`, `components/observatory`, `app/portals/pi-mainnet-observatory`, Pi public activity/heartbeat APIs | Reuse only source-verified public activity and visualizer code. Provenance colors require explicit verified class; unknown remains neutral. |
| `pfo-agent-economy` | `components/AgentCatalogPage.tsx`, `components/AgentMarketplacePanel.tsx`, `components/AgentContractStudioPortal.tsx`, creator rights, reputation and reward ledgers | Reuse catalog UI in draft/read-only form; no claim of unique inventory size, no settlement/payout until separate audited approval. |
| `foresight-cyber-defense` | `components/CisaKevPanel.tsx`, `components/CyberDefensePlaybooks.tsx`, audit and post-quantum modules | Reuse KEV and playbook interfaces; independently validate source freshness and crypto claims. |
| `hermes-hosting` | Hermes integration, SoloHost setup package, Windows setup/health scripts | Use SoloHost packaging model and user-owned Hermes. No agent wallet keys, signing, broad shell rights or system-account changes. |
| `foresight-community` | shared profile/locale contracts, community/reward/moderation APIs | Domain extraction still needs detailed source and policy inventory; original messages preserved with translations. |

## Owner-accessible reusable repositories

| Repository | Confirmed license/status | Suitable use | Restrictions / next review |
|---|---|---|---|
| [`Ze0ro99/freellmapi`](https://github.com/Ze0ro99/freellmapi) | MIT; public repository | Optional OpenAI-compatible provider router for text/embedding/image/audio provider fallbacks | Do not assume endpoints stay free or stable; audit encrypted-key handling, provider terms, quotas, SSRF/egress and data retention. Keep credentials out of browser and use local/server side only. |
| [`Ze0ro99/day-trader-skill`](https://github.com/Ze0ro99/day-trader-skill) | MIT; public repository | Optional market/news research or paper-only scenario simulation inside intelligence/scenario portals | Not an automatic trading system. No broker connection, order execution, investment advice, or live trade action. Respect source terms, rate limits and attribution. |
| [`Ze0ro99/solohost`](https://github.com/Ze0ro99/solohost) | MIT; public repository | Package a user-controlled public Docker image with `docker-compose.yml` and SoloHost app configuration for Hermes/agents | This is packaging/install configuration, not app UI or a hosting runtime. Validate image provenance, permissions, ports, data paths and resource limits before publishing a package. |
| [`Ze0ro99/hermes-pi-dev`](https://github.com/Ze0ro99/hermes-pi-dev) | License file not found during review | Architecture reference for staged BMAD-style planning, Hermes orchestration and Pi coding sub-agents | Do not copy, redistribute, or enable its `--yolo` / no-human-gates flow until license is confirmed and approval controls are reworked. Use only as non-redistributable design reference for now. |

## Excluded resources
- SARAVIA / `stunning-kulfi-7a297f` and its Netlify site are unrelated and must not be used as a Foresight codebase, deployment target, or design reference.
- Third-party repositories without clear license are reference-only until rights are established.
- Any resource requiring paid billing, paid APIs, paid domain or paid plan is excluded unless the owner approves the specific cost.

## Free-first integration order

1. Built-in Mainnet code and local free resources first.
2. Existing owner repositories with a clear license and reviewed security posture.
3. Public free-tier API providers with attribution, quota limits, fallback and server-side credential handling.
4. External services only in preview/isolated Testnet until validated.
5. No paid plan, paid credit or billable database creation without cost disclosure and owner approval.
