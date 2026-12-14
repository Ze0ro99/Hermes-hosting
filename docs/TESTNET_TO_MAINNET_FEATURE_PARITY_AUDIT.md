# Testnet-to-Mainnet Feature Parity Audit

**Audit date:** 2026-12-03  
**Testnet repository:** `Ze0ro99/Foresight-Paths`  
**Mainnet repository:** `Ze0ro99/Foresight-Paths-M`

This audit compares the current repository implementations and the recent feature branches. It is not permission to copy Testnet payment records, credentials, environment values, or database migrations into Mainnet.

## Already present in Mainnet

| Capability | Mainnet evidence | Status |
|---|---|---|
| Pi identity token validation | `lib/pi-appstudio-auth.mjs`, `app/api/pi/auth/route.ts`, `app/api/pi/oauth-auth/route.ts`; validates the access token against official Pi Platform API `GET /v2/me`, trusts server-returned identity, and encrypts session cookies | Ported as Mainnet-specific identity flow |
| SHA-256-safe prebuilt Vercel deployment | `.github/workflows/vercel-prebuilt-deploy.yml`; exact validated Mainnet SHA checkout, VERCEL_TOKEN check, Vercel CLI pull/build/deploy | Proven by successful prebuilt deployment run #24 for app SHA `22709df` |
| Source-attributed global news | `/api/news`, GDELT DOC 2.0 with BBC RSS fallback and separate publisher/observation timestamps | Live endpoint verified HTTP 200; coverage remains partial |
| Global hazards and geospatial layers | Mainnet source registry includes GDACS, NASA EONET, USGS earthquakes, WHO outbreak news, NASA CNEOS fireballs, CISA KEV, GDELT and BBC RSS | Mainnet overview returns connected; eight source entries enabled |
| Map and evidence features | Mainnet PR #9 geospatial evidence overlay; PR #19 MapLibre/Africa vector map; PR #23 NASA VIIRS satellite imagery; PR #24 GDACS multi-hazard feed; PR #26 feed/coverage diagnostics | Already merged into Mainnet; no wholesale Testnet branch cherry-pick needed |
| Agent workbench and reviewed templates | Mainnet PR #12 community agent test bench; `components/AgentMarketplacePanel.tsx`, `components/CloudAgentView.tsx`, `supabase/functions/agent-workbench/index.ts` | Six templates visible in Mainnet overview; user-scoped and simulation/preview-only safeguards remain |
| Evidence and prompt-injection boundaries | `app/api/analyze-event/route.ts`, `tests/ai-analysis-route-contract.test.mjs` | Client inputs are treated as untrusted; model inference, uncertainty, and evidence assessment are requested; no fabricated sources are allowed |
| User language preference | Mainnet PR #32 and shared locale store; Arabic, English, French, Indonesian, Vietnamese | Deployed in app SHA `22709df`; selector verified in home and six portal routes |

## Deliberately not copied from Testnet

- Testnet Pi payment/demo checkout and its 0.1 / 1 Pi plans, payment intents, transaction records, or sandbox flags.
- Testnet database rows, validation keys, OAuth data, balances, credentials, or environment secrets.
- Any Mainnet payment, A2U, signing, transfer, paid entitlement, subscription, or x402 settlement activation.

Mainnet identity is configured separately from Testnet payment verification. The production readiness endpoint still reports financial operations disabled. A future Mainnet payment release needs separate official app registration and owner approval, durable order/entitlement handling, idempotency, recovery/refunds, authoritative read-back, and independent end-to-end security review.

## Branch policy

The inspected Testnet branches include older agent-workbench, GDELT fallback, global-sensing, and Gemini evidence-provenance work. Several are stale or diverged from the current Testnet main branch. Mainnet already contains the current safe versions of the corresponding map, agent, news, and identity capabilities. Do not merge these branches wholesale; compare each new commit/path against Mainnet, port only a specific missing non-financial improvement, and run the exact Mainnet CI plus a reviewed prebuilt release.

## Current live verification

- Mainnet app SHA `22709dfc479273ce6067ef5b1c80ffe578d3bc39700ec43072acf72f1a969e6d`: CI #418 passed and prebuilt deployment #24 is READY.
- Production canonical alias and six portal routes returned HTTP 200 through the connected Vercel fetch.
- `/api/intelligence/overview` returned `connected`, eight enabled source entries, and six agent templates.
- `/api/health` reports `operational_with_restricted_features`; Pi Browser identity, data, and AI are configured but still require real end-to-end runtime verification.
- Mainnet production remains on the last READY app SHA while the Vercel Hobby daily deployment cap replenishes. A scheduled retry is configured for 17:15 UTC; it must not bypass CI or financial safety gates.
