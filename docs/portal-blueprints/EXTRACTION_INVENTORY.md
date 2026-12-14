# Portal extraction inventory — Mainnet source mapping

**Production source of truth:** `Ze0ro99/Foresight-Paths-M`. The owner confirmed Pi Next is Mainnet. Existing payment receipt, subscription and entitlement records are not to be copied into any newly created portal database.

## Independent portal delivery targets

| Repository | Vercel project target | Data plane | Mainnet/Testnet separation |
|---|---|---|---|
| `pfo-wallet` | `pfo-wallet` | Platform-owned read API initially | No domain-owned financial authority; synthetic Testnet only |
| `foresight-intelligence` | `foresight-intelligence` | Event/market source adapters | Separate feed keys, cache, and test fixtures |
| `foresight-link-sentinel` | `foresight-link-sentinel` | Passive scan jobs, scan reports | Per-network config; scanner test targets only in isolated sandbox |
| `foresight-scenario-studio` | `foresight-scenario-studio` | Scenario store | No payment data; seeded Testnet scenarios |
| `pi-neural-4d-observatory` | `pi-neural-4d-observatory` | Public chain indexer/read API | Separate network ID and indexer namespace |
| `pfo-agent-economy` | `pfo-agent-economy` | Agent manifests, listings, reputation | No live settlement; Testnet/simulation until verified |
| `foresight-cyber-defense` | `foresight-cyber-defense` | KEV and posture data | Isolated tenant data; hosting disabled until audited |
| `hermes-hosting` | `hermes-hosting` | User-controlled local runtime | User's own runtime; no wallet key or signing privileges |
| `foresight-community` | `foresight-community` | Chat/moderation/translation | No public launch before Pi policy/eligibility gate |

Project names above are proposed Vercel project labels, not proof of created Vercel projects. Create Vercel projects only after their matching GitHub repositories exist.

## Mainnet source files confirmed in repository tree

| Code area | Candidate sources |
|---|---|
| Wallet & Pi payment | `components/WalletCenter.tsx`, `components/PiMicroEconomyPanel.tsx`, `components/SubscriptionQuotePanel.tsx`, `app/portals/wallet` |
| Intelligence/map | `components/MapLibreCanvas.tsx`, `components/TrajectoryMap.tsx`, `components/ResearchWorkspace.tsx`, news/global-sense/market APIs |
| Link security | `components/LinkScannerPanel.tsx`, URL analysis routes |
| Scenario/idea | `components/ScenarioDetailDrawer.tsx`, `components/VisualPathBuilder.tsx`, `app/obsidian-canvas` |
| 4D observatory | `components/Neural4DEngine.tsx`, `components/NeuralFilamentsCanvas.tsx`, `components/PiTransactionFlowGraph.tsx`, `components/observatory`, `app/portals/pi-mainnet-observatory` |
| Economy/agents | `components/AgentCatalogPage.tsx`, `components/AgentMarketplacePanel.tsx`, `components/AgentContractStudioPortal.tsx`, `components/CreatorRightsPanel.tsx` |
| Cyber defense | `components/CisaKevPanel.tsx`, `components/CyberDefensePlaybooks.tsx` |
| Hermes | Hermes integration and local agent scripts; SoloHost package configuration |
| Community | Profile/locale, moderation and reward contracts — still needs exact source/table inventory |

## Extraction order

1. Shared shell contracts and shared original brand tokens.
2. Read-only UI and adapters for wallet, intelligence, scanner, scenarios and observatory.
3. Agent economy UI and verified reputation/creator metadata (no settlements).
4. Hermes user-hosting and cybersecurity surfaces after threat modeling.
5. Community chat/translation/team ledgers after Pi policy and moderation eligibility review.

Each repository must start with an audited source manifest and IP/license review. If the repository-creation capability is unavailable, keep working in a branch/PR here and do not represent the nine docs folders as independent repositories.
