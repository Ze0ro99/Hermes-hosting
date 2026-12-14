# Pi Next 2026 Submission Readiness

This checklist tracks the official Pi Next requirements for the Foresight Paths Mainnet application. It is an internal release checklist, not evidence of Pi Core Team approval or hackathon registration.

Official references:
- Pi Next: https://minepi.com/pi-next/
- Pi Next registration: https://developers.minepi.com/hackathon/register
- Pi Mainnet launch: https://developers.minepi.com/docs/build-first-app/Launch

## Official submission requirements

- [x] English application name: **Foresight Paths Observatory**.
- [x] English application description and Open Graph metadata.
- [x] English is the default UI language; Arabic, French, Indonesian, and Vietnamese are selectable, with Arabic RTL layout.
- [x] Mainnet Pi SDK initialization (sandbox: false) and server-side identity verification.
- [x] Optimized Observatory logo asset included in the repository at public/foresight-paths-observatory.webp.
- [ ] Upload the accepted logo file to the Mainnet Pi Developer Portal and verify its preview.
- [x] Public privacy policy at /privacy.
- [x] Pi validation endpoint implemented at /validation-key.txt (must be verified against the registered Mainnet app after deployment).
- [ ] Confirm the exact production URL in the Mainnet Pi Developer Portal.
- [ ] Configure the PiNet listing/subdomain and verify metadata previews in Pi Browser.
- [ ] Confirm the portal accepts the supplied logo dimensions and file format.
- [ ] Capture genuine screenshots of the deployed Mainnet application; do not use mockups as live-product evidence.
- [ ] Publish a public demo video no longer than 3 minutes covering the problem, target users, feature walkthrough, and Pi integration.
- [ ] Register the project and every team member in the Pi Next Hackathon tab before submission.
- [ ] Submit the app in the Developer Web Console by **January 5, 2027, 11:59 PM PST (January 6, 2027, 07:59 UTC)**. Only one team member should submit each app.

## Product and technical release gates

- [x] Separate Mainnet repository and Supabase project; no Testnet payment ledger is reused.
- [x] Source-attributed news, global hazard feeds, and event mapping are present.
- [x] Public URL inspection is passive, SSRF-protected, rate-limited, and does not execute target code.
- [x] Agent, contract, marketplace, and subscription artifacts are labelled as drafts/previews.
- [x] Public health and Pi verification endpoints avoid exposing secret names or key formats.
- [x] Exact-head GitHub Actions passed dependency audit, lint, unit tests, TypeScript, Deno checks for all four Supabase Edge Functions, and production build.
- [ ] Obtain a READY Vercel deployment for that exact commit and run the documented smoke tests. Vercel's Git clone still fails before build.
- [ ] Verify Pi Browser authentication on the exact registered Mainnet app domain.
- [ ] Verify news ingestion and global map coverage with live upstream sources.
- [ ] Review the privacy policy contact method and retention process before public submission.
- [ ] Complete accessibility, mobile, tablet, desktop, and PiNet embedding checks.

## Pi payments and subscriptions

The application currently keeps payments, A2U, signing, transfers, paid entitlements, and x402 settlement disabled.

The official Pi subscription documentation currently describes the v1 subscription contract as Testnet-only and says it will be replaced before Mainnet. Therefore, Foresight Paths must not advertise automatic recurring Mainnet subscriptions or call the Testnet subscription contract from this Mainnet app. Keep monthly plans as non-payment previews until Pi publishes and approves the Mainnet subscription contract and the project completes its wallet, ledger, reconciliation, cancellation, and security work.

Official references:
- Pi subscriptions overview: https://developers.minepi.com/docs/subscriptions/Overview
- Pi subscription implementation: https://developers.minepi.com/docs/subscriptions/Implementation
- Pi Mainnet launch and app wallet checklist: https://developers.minepi.com/docs/build-first-app/Launch

## SoloHost and Hermes

- [x] Agent and contract generator provides downloadable draft artifacts and a Hermes-oriented AGENTS.md build brief.
- [x] The cloud-agent endpoint remains fail-closed; no unrestricted shell, wallet, payment, or contract execution is enabled.
- [ ] Build and publish a public, versioned container image before submitting any SoloHost package.
- [ ] Generate both required SoloHost files (docker-compose.yml and config_options.yml) against the exact image and pass the official SoloHost validator.
- [ ] Verify clean install, restart, update, uninstall, and reinstall on a disposable Pi Desktop host.
- [ ] Connect only a user-owned Hermes runtime with explicit permissions; never mount Vercel/Supabase service keys, Pi Server API keys, wallet seeds, or session tokens into Hermes.

## Current release status

The source branch is under development. GitHub Actions passes on exact head a4cb0e3 (lint, tests, TypeScript, Deno checks, dependency audit, and production build). Vercel's Git deployment still fails during repository cloning before build. No old deployment is accepted as proof of current-head readiness.
