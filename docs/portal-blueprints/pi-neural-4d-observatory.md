# pi-neural-4d-observatory — independent portal blueprint

**Semantic icon:** `orbit`  
**Mission:** Pi Mainnet activity visualization, 4D transaction graph and economic circulation metrics

## Existing source inventory to inspect
- `components/Neural4DEngine.tsx`
- `components/NeuralFilamentsCanvas.tsx`
- `components/PiTransactionFlowGraph.tsx`
- `app/api/pi/mainnet-activity/*`
- `app/api/pi/mainnet-heartbeat/*`
- `supabase/functions/pi-mainnet-indexer/*`

## Feature scope
- WebGL 4D graph with real-time/near-real-time transaction flow and heartbeat
- Speed/circulation metrics with transparent formula, sample window and coverage
- Accessible transaction list, 2D mobile fallback, pause/replay and filters
- Origin legend: turquoise verified app Pi receipts; purple only mining provenance confirmed by authoritative source; green verified wallet transfers; gold Foresight app receipts; red authoritative restrictions; unknown neutral

## Security and network boundaries
- Public chain transaction alone cannot prove mining source, blacklist status, P2P context or personal identity
- No deanonymization, wallet clustering into real-world identities, or labeling wallets blocked without official evidence
- Fingerprint only verified Foresight receipt txids; don't expose raw memo or weak public memo hashes
- Rate limits, source freshness, chain/network IDs and Mainnet/Testnet isolation

## Acceptance tests
- [ ] colors require a verified provenance class and unknown defaults neutral
- [ ] tx graph deduplicates and handles reorg/indexer gaps
- [ ] memo and personal fields absent from public endpoint
- [ ] live update throttling and reduced-motion/mobile fallback

## Repository build contract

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

## Extraction plan
1. Trace each source file, route, API, DB table, RLS policy, edge function, scheduled job, dependency and existing test; record owner and usage before copying.
2. Move domain UI and logic into this repository behind typed API contracts; do not duplicate Pi auth, payment verification, subscription entitlement or platform profile authority.
3. Create domain-owned migrations with explicit forward/rollback scripts and RLS; validate against a disposable schema and Testnet before production.
4. Add adapter tests, contract tests, lint, typecheck, build, dependency audit, secret scan and accessibility/mobile RTL smoke tests.
5. Build preview and compare feature parity, network separation, data provenance and failure behavior. Keep the current Mainnet host stable until verified replacement.
6. Mark each feature as implemented, tested, draft or blocked. No roadmap item may be presented as a live service.

## Blockers / approval gates
- Repository provisioning must create a real independent GitHub repo before code extraction can be claimed.
- Mainnet deployment and any real Pi payment, payout, token issuance or contract deployment require separate explicit release authorization and network-specific evidence.
- Original project IP/license and third-party provider terms must be checked before redistribution.
