# Pi Developer Portal Compliance — Mainnet identity release

Audit date: **2026-12-02 (UTC)**  
Repository: `Ze0ro99/Foresight-Paths-M`  
Current reviewed branch: `feat/mainnet-independent-foundation`  
Last CI-passed code commit before Pi MCP onboarding additions: `b24ef960ade0d080ef816cb361039a1c2e3b2b6f117f259a879b0f3965745a11`

This is an engineering-to-documentation comparison. It is not Pi Core Team approval, Mainnet listing approval, security certification, hackathon registration, or proof of live Pi Browser behavior.

## Mainnet implementation matrix

| Requirement | Code location | Assessment |
|---|---|---|
| Separate Mainnet app and repository | `Ze0ro99/Foresight-Paths-M` | Dedicated Mainnet codebase, separate from Testnet |
| Pi SDK v2 with Sandbox disabled | `lib/pi-sdk-client.ts`, `app/layout.tsx` | Configured with `sandbox: false` |
| Minimum sign-in scope | `components/PiAppStudioSignIn.tsx` | Username-only sign-in |
| Server-side token verification | `lib/pi-appstudio-auth.mjs`, `app/api/pi/auth/route.ts` | Uses official Pi Platform API `GET /v2/me`; browser UID/username are not trusted |
| Encrypted app session | `lib/pi-appstudio-session.mjs`, `app/api/pi/auth/route.ts` | Server-side encryption and Secure, HttpOnly cookie |
| Validation endpoint | `app/validation-key.txt/route.ts` | Dynamic plain-text endpoint; runtime requires `PI_APP_VALIDATION_KEY` |
| Mainnet Supabase isolation | Vercel environment + Supabase project | Dedicated `foresight-paths-mainnet` project |
| Public database protection | Supabase RLS | Audited public tables have RLS enabled; no anonymous/authenticated public write policies found |
| Financial release controls | payment flags + API routes | Pi payments, A2U, signing, transfers, subscriptions, entitlements, and x402 settlement remain disabled |
| Public name and brand | `metadata.json`, `app/layout.tsx`, `public/foresight-paths-observatory.webp` | English app name and Observatory logo are present; portal preview still requires owner verification |

## Current verified infrastructure

- Supabase project `foresight-paths-mainnet`, ID `zbnhrfndkonltgvwsiev`, region `eu-central-1`, status `ACTIVE_HEALTHY`.
- **12 migrations** are recorded as applied.
- Four Edge Functions are active: `agent-workbench`, `news-refresh`, `cisa-kev-refresh`, and `hazard-refresh`.
- The three scheduled refresh jobs are active: news every 5 minutes; CISA KEV and USGS/NASA hazards every 15 minutes.
- Latest recorded row counts: 47 news articles, 100 CISA KEV cached items, 17 geolocated hazard events, 6 agent templates, and no persisted user-agent or agent-run rows.
- Supabase security and health advisor checks returned no findings at the latest audit. Performance notices were informational unused-index suggestions; do not remove indexes without representative workload evidence.
- GitHub Actions run **#241** passed on the exact reviewed commit `1ec03c14ce0850ee70de6886895ceaad15de2d51162b6d8ef89ba7caeb36adad`: production dependency audit, lint, unit tests, TypeScript, Deno checks for all four Edge Functions, and Next.js production build.
- Vercel has **no READY deployment** for the current head. Its latest recorded Git-source deployment is `ERROR` at `git_clone_failed` before the application build.
- Pi Browser sign-in, validation-key delivery, registered portal domain, PiNet subdomain, and real app screenshots remain unverified without a live READY deployment.
- Added `.cursor/mcp.json` for the official Pi Developer remote MCP and `docs/PI_CODING_AGENT_ONBOARDING.md`. This is connection configuration only: no Pi Developer account has authenticated through this ChatGPT session, and no app registration or portal mutation has been performed.

Counts are point-in-time observations, not uptime or freshness guarantees. GDELT is intermittently timing out and BBC RSS is the clearly attributed fallback. Do not fabricate data to mask unavailable sources.

## Owner configuration and secret boundary

The Vercel project has sensitive Production variable records for `PI_APP_VALIDATION_KEY`, `PINETWORK_API_KEY`, `SUPABASE_SECRET_KEY`, `GEMINI_API_KEY`, and `PI_APP_SESSION_SECRET`. Vercel's environment metadata API redacts the secret values, so record presence is verified but their contents, correctness, and runtime acceptance are **not** verified by that metadata query.

The public Supabase URL and publishable key are configured for the dedicated Mainnet project. Server-side elevated keys must never be placed in browser variables, source control, prompts, logs, or public endpoints.

The Pi Server API key is not required for user-token identity verification. It is reserved for future server-to-server Platform API operations. Optional external-browser OAuth uses the Client ID and redirect URI from the Mainnet registration; native Pi Browser SDK sign-in does not require the OAuth Client ID.

## Financial release boundary

Pi payments, A2U payouts, wallet signing, transfers, automatic subscriptions, paid entitlements, and x402 settlement are disabled. `PLATFORM_FEE_BPS=0`, and fee endpoints are quote-only.

Pi's current subscription documentation states that subscription v1 is Testnet-only and will be replaced before Mainnet. Do not call the Testnet contract from this repository or grant paid entitlements from a preview. A future one-time U2A flow requires the official Mainnet app-wallet and Incoming Multisig approval, durable payment/order records, approval/completion, idempotency, recovery/refunds, payment read-back, entitlement delivery, independent review, and owner approval.

Never request a wallet seed, passphrase, or private signing key in chat.

## Pi coding-agent onboarding

- [x] Repository includes the official Pi Developer MCP endpoint in `.cursor/mcp.json`.
- [x] Owner onboarding, app discovery, no-duplicate-registration guard, and approval gates are documented.
- [ ] Owner signs in through Pi Browser and authorizes the remote Pi Developer MCP session.
- [ ] Connected Pi agent lists existing apps and confirms the existing Foresight Paths Observatory Mainnet app ID and settings.
- [ ] Connected Pi agent verifies the exact production URL and current validation/domain checklist after a READY Vercel deployment.

## Pi Next checklist

- [x] English app name, description, and metadata.
- [x] English default language; Arabic, French, Indonesian, and Vietnamese remain available, with Arabic RTL.
- [x] Repository logo asset and public privacy-policy page.
- [x] Mainnet SDK configuration and server-side identity-verification implementation.
- [x] Source-attributed news, CISA KEV, and geolocated hazard ingestion implemented.
- [x] Exact-head GitHub Actions passed on the commit recorded above.
- [ ] READY Vercel deployment for the same commit.
- [ ] Exact registered Pi Portal production domain and runtime validation-key verification.
- [ ] Native Pi Browser authentication and responsive/PiNet verification.
- [ ] Genuine screenshots and a public demo video of 3 minutes or less.
- [ ] Register the app and all team members and submit before **January 5, 2027, 23:59 PST (January 6, 2027, 07:59 UTC)**.

## Official references

- Pi Next requirements: https://minepi.com/pi-next/
- Pi Next registration: https://developers.minepi.com/hackathon/register
- Pi Sign-in: https://developers.minepi.com/docs/use-native-features/PiSignIn
- Pi Mainnet launch: https://developers.minepi.com/docs/build-first-app/Launch
- Pi subscription overview: https://developers.minepi.com/docs/subscriptions/Overview
