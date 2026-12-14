# Foresight Paths — nine independent portal blueprints

# Independent portal repository starter contract

## Status and scope
This is an extraction blueprint and build contract, not a claim that a remote GitHub repository exists or that all listed functionality is implemented. Source components are to be audited and transferred with their tests and license/IP provenance. Keep working Mainnet application intact during extraction.

## Platform-wide invariants
- Pi Next Hackathon production is confirmed by owner as Pi Mainnet. The current Mainnet Vercel/Supabase app remains the production source of truth. Never route production receipts, active subscriptions, entitlements, wallet balances or app payments to Testnet.
- Mainnet and Testnet need distinct Pi app registrations, environment secrets, API endpoints, Supabase projects and Vercel deployment targets. Testnet data is synthetic/isolated validation only.
- Pi is the settlement currency. PFO/PFOs are internal application points only; they are not Pi, on-chain tokens, or transferable/redeemable assets. Historical storage identifiers do not define additional product units.
- Existing Mainnet payment and entitlement rows are immutable history: never copy/re-key/backdate/delete/recreate them during extraction. Use auditable compensating ledger entries for any future correction.
- Pi payment UI must show clear status: initiated, approved, completed, failed, expired. A client callback or approved intent is not proof of a completed payment; use official server-side approve/complete/read-back and idempotency.
- No Pi wallet seed/private-key collection, user wallet signing, outgoing payout, transfer, smart-contract deployment, or x402 settlement unless separately reviewed, authorized and tested. Existing gates remain disabled.
- Never fabricate live metrics, source coverage, event facts, probability estimates, agent catalog counts, ratings, reputation, rewards or settled transaction badges.
- Preserve creator IP, attribution, license, source provenance, user consent, privacy minimization, RLS and audit logs.

## Shared UI/design contract
- Single app-shell profile, nav, settings, portal registry and auth/payment authority; portals consume shared contracts, not duplicate identity/payment tables.
- System/light/dark modes; explicit user choice overrides OS preference. Device locale is initial default; explicit language overrides it. Full Arabic RTL and LTR support, including charts, forms, error/empty states and screen-reader labels.
- Mobile portrait/landscape, tablet and desktop; touch targets >=44px, safe-area, visible keyboard focus, no horizontal overflow, reduced-motion and accessible chart/list alternatives.
- Professional consistent 24x24 semantic SVG icon set, 1.75–2px stroke, matching optical weight; icons never convey status without label/legend.
- All data views show source, network, last updated, confidence/coverage and unavailable/stale state. Color is not the only signal.
- Ads are a non-blocking slot only; Pi ad-network/rewarded ads disabled until Pi Core Team approval and server-side reward verification.
- Whitepaper, Terms, Privacy, Community, Creator/IP, Marketplace/Hosting terms and complaints/appeals must be accessible; claims distinguish live/verified from draft/roadmap.

## Repository baseline expected on first provision
- README with scope, feature truth table, setup, architecture and supported networks.
- LICENSE/IP notice after checking original project license and creator rights; never assume permissive licensing.
- AGENTS.md with project boundaries, forbidden actions and review checklist.
- package.json, lockfile, TypeScript strict config, lint, typecheck, unit/integration tests, security/dependency scanning and CI.
- .env.example with names only (no values), Mainnet/Testnet config guards, secret handling and no committed secrets.
- API schemas, event/provenance contract, database migration plan, RLS tests, observability, rate-limit/cache plan and rollback procedure.
- Vercel project or alternate free hosting configured only after a real GitHub repo exists; deployment preview first, Mainnet promotion only with explicit readiness evidence.
- Definition of Done: extracted source inventory + IP/license check + feature parity evidence + automated tests + security review + responsive RTL/LTR design + isolated Testnet validation + deployment/rollback runbook + accurate capability status.

## Cross-repo communication
Platform shell owns Pi identity/payment/entitlements/profile/locale/theme/ads/legal and routes. Portal repositories own domain features and domain-specific schemas only. Shared contracts versioned; each portal sends verified usage/reputation events through a signed or authenticated API and cannot directly mutate wallet balances, subscription status or platform profiles.

## Portal map

| Repository | Domain | Primary source area |
|---|---|---|
| `pfo-wallet` | Pi Mainnet wallet view and internal PFO/PFOs accounting | components/WalletCenter.tsx |
| `foresight-intelligence` | Global events map, market indicators, risk analysis and forecasts | components/MapLibreCanvas.tsx |
| `foresight-link-sentinel` | Passive website/app analysis, vulnerability findings and remediation guidance | components/LinkScannerPanel.tsx |
| `foresight-scenario-studio` | No-code ideas, scenario modeling, past/current/future analysis and creator workflows | scenario/idea canvas features |
| `pi-neural-4d-observatory` | Pi Mainnet activity visualization, 4D transaction graph and economic circulation metrics | components/Neural4DEngine.tsx |
| `pfo-agent-economy` | Agent and smart-contract catalog, creator marketplace, rental/sale, reputation and internal rewards | components/AgentCatalogPage.tsx |
| `foresight-cyber-defense` | Cyber defense, KEV, post-quantum readiness and audited contract hosting | components/CyberDefensePlaybooks.tsx |
| `hermes-hosting` | User-controlled Hermes runtime and BYO-agent hosting on personal devices | Hermes runtime integration |
| `foresight-community` | Community chat, recipient-language translation, teams, collaboration and creator revenue sharing | platform profile/locale contracts |

## Shared brand and reusable source matrix

- [`BRAND_SYSTEM.md`](./BRAND_SYSTEM.md) is the mandatory visual contract for every portal. It preserves the original Mainnet palette and typography.
- [`REUSE_MATRIX.md`](./REUSE_MATRIX.md) maps existing Mainnet components and owner-accessible free-first repositories, including license and security restrictions.
- [`EXTRACTION_INVENTORY.md`](./EXTRACTION_INVENTORY.md) stages the nine independent portal targets and verified Mainnet source map.

## Provisioning gate
GitHub connector currently has no repository-create operation. These blueprints must be copied into newly provisioned repositories after GitHub repo creation; do not call the subfolders in this host repository independent repos. All nine agent/task briefs are posted on the Vercel General board under `dev/foresight-portal-extraction`.
