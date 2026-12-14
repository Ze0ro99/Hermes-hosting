# Pi Browser Recovery and Mainnet Release Gate

## Goal

Keep the public Foresight Paths Mainnet/Pi Browser experience healthy while treating each financial feature as a separate release: the one-time Premium U2A checkout is configured; PFO top-ups and A2U payouts remain disabled.

## Non-regression boundaries

- The public home workspace remains at `/` and must be accessible without Supabase Auth.
- The official Pi SDK remains loaded from `https://sdk.minepi.com/pi-sdk.js`.
- Ordinary Pi sign-in remains username-scope only. Request `payments` scope only after the Pioneer explicitly chooses the U2A Premium checkout; never request it during general navigation or passive sign-in.
- Existing public APIs and export functions must not be moved behind Supabase login.
- Do not change payment or wallet flags as part of a build/deploy fix. The Premium U2A flags are already enabled following the owner-confirmed Incoming Wallet connection; PFO top-ups, A2U, signing, transfers and x402 settlement remain disabled.
- Do not change the canonical production domain or promote an untested candidate.

## Vercel build failure observed

Production deployment for the merge commit `b1cd5da3c223071fe6f5a629e62ab8f52abecad782edded577565a62b445ac98` failed before build execution with:

- `errorCode: git_clone_failed`
- `errorStep: build-container-init`
- `errorMessage: Cloning failed`

This is a source checkout/hosting build initialization failure, not evidence of a Next.js compile failure. The exact source SHA already passed repository CI previously. Use the repository's SHA-256-safe staged prebuilt workflow only after its exact-main CI gate passes; then verify candidate READY and smoke test routes before promotion.

## Required Pi Browser smoke tests

On the exact production domain, inside Pi Browser:

1. Open `/` in a logged-out state; confirm the workspace renders and can be navigated.
2. Confirm the official Pi SDK is available and the Pi Sign-In button is visible.
3. Complete Pi username authentication; confirm the server validates the token through Pi Platform API and returns a secure session.
4. Reload and verify the session status endpoint without exposing the access token.
5. Sign out; confirm both session endpoints return unauthenticated.
6. Confirm language selection, map interaction, event analysis, export JSON/CSV, and public news/global-sense endpoints.
7. Verify `/api/health` honestly reports restricted feature/payment state.
8. Check CSP in Pi Browser console/network; no Pi SDK or required Pi API blocked.

A desktop Chrome smoke test is useful but does not substitute for Pi Browser testing.

## Mainnet payments

The Production app now has the following configured U2A path; a first real user-side transaction is still required to prove settlement:

- Pi Developer Portal confirms Mainnet app and exact domain.
- Owner completes App Wallet connection in the official portal and Incoming Multisig approval.
- Trusted Pi API credential is server-only and never appears in client bundles, repository, logs, or chat.
- Payment flow follows official Pi SDK create → server approve → user sign/submit → server complete → server read-back.
- Server checks payment ID, Pioneer UID, U2A direction, exact Mainnet network, exact amount in stroops, destination wallet, memo/metadata, and terminal status.
- Idempotent durable payment ledger enforces uniqueness of payment ID and transaction ID.
- Entitlement activation happens only after verified completion and is transactional/idempotent.
- Reconciliation handles duplicate callbacks, incomplete payments, retries, and delayed ledger failure.
- User sees terms, amount, recipient, any app fee, and network fee estimate before authorizing.
- Pi Browser end-to-end tests and security review pass.
- Automatic recurring subscriptions remain disabled until Pi publishes and approves its Mainnet subscription contract. Manual one-time U2A renewal may be offered only after full payment readiness.

## Current state

Production U2A checkout is configured and enabled for one one-off Premium pass (0.0001 Pi / 30 days, manual renewal), with an idempotent payment-intent ledger and server-side entitlement flow. Readiness is configuration/schema evidence, not proof of a real Pioneer payment. Do not claim successful transaction settlement until the user signs in Pi Browser and the Platform API completion/read-back is verified. PFO top-ups, marketplace PFO settlement, A2U payouts and transfers remain disabled.


## Historical follow-up — 2026-12-05 (superseded by current Production evidence)

The previous direct Git clone issue is resolved for the primary production path. The SHA-256-safe Vercel prebuilt pipeline has promoted the exact Main commit `760eec6e7d749ee61fe9ea684bf6f14a0cc8bcb21901b847fb6cfc75f8c30569` to production as deployment `dpl_7GyiR1TyR9TrJW5dPkeqPL9Sjmu5`. The canonical alias points to this deployment and post-promotion smoke tests passed.

The current `/api/pi/feature-readiness` response confirms `piSession.configured=true`, `monthlySubscription.ledgerReady=true`, and `creatorRights.registryReady=true`. The Sensitive `PI_APP_SESSION_SECRET` remains masked; no operator needs to retrieve or copy it while the runtime check passes.

The Pi Mainnet U2A receiving wallet is the approved Incoming Multisig wallet connected to this specific registered app. A Pioneer authorizes payment from their own Pi wallet in Pi Browser; the app receives the payment at its approved U2A address. Production `PI_APP_WALLET_ADDRESS` and the server-only Pi API key are configured; Mainnet U2A flags, payment-intent ledger and entitlement ledger are ready. The readiness endpoint reports `checkoutEnabled=true`. A small Pioneer Pi Browser purchase and final settlement/read-back remain unverified.

PR #49 is now deployed: the risk form and generated outputs are currency-free, and the vector map is the default with the classic map as fallback. HTTP smoke tests do not replace manual Pi Browser visual, sign-in, and payment tests.

The current code version was still `1.0.1` at deployment, so the automated release job correctly declined to create a duplicate release tag. The release-preparation PR bumps the app and lockfile version to `1.0.2`; the release workflow will publish that tag only after its exact deployment is smoke-tested.
