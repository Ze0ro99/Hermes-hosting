# Pi Platform Integration Roadmap

**Project:** Foresight Paths Observatory  
**Purpose:** Track Pi Network developer-platform capabilities against this application's current implementation without implying that unconfigured features are live.  
**Reviewed:** 2026-12-04  
**Primary reference:** [Pi Developer Documentation](https://developers.minepi.com/docs)

## Current implementation and release safety

- The application is a web app hosted on Vercel and intended to be opened from Pi Browser.
- Pi sign-in has server-side verification and app-session handling in the existing codebase; changes to authentication scopes or provider settings require a dedicated review and Pi Browser smoke test.
- The Service Status portal reports configuration/readiness states. A configured environment variable is not proof of a live third-party service.
- Pi Mainnet payment activation, recurring subscription collection, App-to-User payouts, wallet signing, transfer execution, and x402 settlement remain disabled unless each documented readiness gate is satisfied.
- Never ask a Pioneer for their Pi Wallet passphrase, private key, or secret seed. Never place the Pi Server API Key in browser code, client bundles, logs, or committed files.

## Pi developer resources mapped to the app

| Pi capability | Integration direction | Required proof / gating |
| --- | --- | --- |
| Developer Portal app registration | Maintain separate Testnet and Mainnet app registrations because network selection is fixed per app; verify app URLs and listing metadata. | Owner completes registration, URL verification, app checklist, wallet setup in Pi Browser Developer Portal. |
| Pi SDK initialization | Load the official `https://sdk.minepi.com/pi-sdk.js` script in each relevant runtime and initialize `Pi.init()` before SDK calls. | Browser and Pi Browser compatibility test; sandbox mode is explicit per environment. |
| Pi authentication | Keep least-privilege scopes. Request `payments` only in a user flow that needs payment; validate the returned access token server-side through Platform API `/me`. | Server confirms UID; session cookie is secure, HttpOnly, appropriately SameSite, and protected against CSRF/session fixation. |
| U2A Pi Payments | Use the documented `Pi.createPayment` callbacks and backend `/approve` and `/complete` handshake. Handle incomplete-payment recovery, retries, duplicate callbacks, and cancellation idempotently. | Sandbox end-to-end payment; verify amount, memo, metadata, recipient, network, payment status and transaction ID server-side; grant paid access only after successful server completion and durable ledger write. |
| Pi automatic subscriptions | Explore subscription UX and contract integration in a separate Testnet-only branch. | Official docs currently describe subscription smart contracts as Testnet availability; no Mainnet auto-renewal or recurring billing claims until official availability and app eligibility are confirmed. |
| Pi Ad Network | Consider rewarded/interstitial ads only if the app and placement meet Pi eligibility and policy requirements. | Developer Portal eligibility and approval; server-side rewarded-ad status verification before granting rewards; user-consent and privacy review. |
| Ecosystem Directory / app staking | Prepare app listing text, screenshots, support/privacy information and user-value description. Evaluate staking/ranking as a community-discovery mechanism, not a guaranteed placement. | Mainnet eligibility, directory review, and any required staking access confirmed by app owner. |
| Third-party notifications | Explore opt-in product updates, research alerts, or membership reminders through the official notification capability. | Confirm notification scope/API availability and user permission; implement preference controls, rate limits, opt-out, and delivery audit. |
| PiNet | Investigate a PiNet entry point and metadata/share previews for supported external audiences. | Domain/URL setup and Pi platform configuration confirmed; verify canonical URL, Open Graph metadata, and privacy boundaries. |
| SoloHost packaging | Use the official packaging flow to prepare a Pi Desktop-friendly app configuration with an AI coding assistant, if distribution to Pi Desktop is desired. | Validate generated configuration, app origin, permissions, and release artifact before publishing. |
| MCP / AI-assisted developer workflow | Use Pi's official developer agent/MCP setup to help audit or scaffold SDK integration; review every generated diff manually. | Never grant an agent secrets or production payment authority; run dependency audit, tests, code review, and Sandbox validation before merge. |
| Pi Browser native features | Assess local storage, app-specific staking data, file/video sharing, wallet, and other native features only when relevant to the app's use case. | Check official SDK reference and whitelist/eligibility requirements. Treat unsupported browser contexts as graceful fallback; don't claim local storage or native sharing works for this app until tested. |

## Suggested implementation sequence

1. **Readiness and audit:** Keep the Service Status portal truthful; add documented evidence, owner action, and runtime verification separately for each integration.
2. **Auth quality:** Confirm the official SDK script is present in every target environment; validate the server token against `/me`; test sign-in cancellation, expired tokens, logout, and session protection.
3. **Payment sandbox:** Implement and test the full U2A handshake in the registered Testnet app, including incomplete payments and idempotent callback retries. Keep Mainnet feature flags off.
4. **Data and entitlement integrity:** Use a durable ledger with unique payment IDs and transaction IDs, strict amount/network/recipient checks, atomic entitlement grants, and reconciliation for partial failures.
5. **Discovery and retention:** Prepare directory/PiNet listing metadata; consider notification and ad features only after eligibility and consent review.
6. **Launch gate:** Run CI, dependency/security audit, preview deployment, Pi Browser route smoke tests, sandbox payment E2E, and owner confirmation of Mainnet portal settings. Promote only through the staged release workflow.

## Official documentation links

- [Pi Docs home](https://developers.minepi.com/docs)
- [Getting Started](https://developers.minepi.com/docs/build-first-app/GettingStarted)
- [Register Your App](https://developers.minepi.com/docs/build-first-app/RegisterApp)
- [Build an App (end-to-end)](https://developers.minepi.com/docs/build-first-app/BuildAnApp)
- [Authentication](https://developers.minepi.com/docs/authenticate-user/Authentication)
- [Client SDK Reference](https://developers.minepi.com/docs/api-reference/SdkReference)
- [Payments](https://developers.minepi.com/docs/accept-payment/Payments)
- [Platform API](https://developers.minepi.com/docs/api-reference/Platform)
- [Pi Network developer capabilities announcement](https://minepi.com/blog/dev-capabilities-documentation/)

## Creator ownership and consent controls

- Saved agents can be registered against the server-verified Pi UID with a SHA-256 fingerprint of the saved snapshot.
- Ownership records are private to the owner and service role; the hash is a tamper-evident snapshot reference, not independent legal proof of authorship or an on-chain timestamp.
- Purpose-specific permissions are opt-in and separately revocable: platform improvement, AI training, third-party rental, and commercial derivatives. Missing or revoked rows do not authorize use.
- In this release, permission changes are records only. They do not expose private missions/source code, transfer copyright, trigger training, enable rentals, grant third-party execution, or authorize payment. Any later use must be implemented behind the exact corresponding permission check and separate release review.

## Change control

This roadmap is documentation only. It does not register or configure an app in the Pi Developer Portal, change Supabase schema or secrets, enable Vercel/Cloudflare production settings, turn on Mainnet payments, or prove app eligibility for ads, staking, notifications, PiNet, SoloHost, or native features. Each implementation requires a reviewed code change and platform-specific validation.
