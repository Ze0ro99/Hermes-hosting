# Mainnet 30-Day Pass and Safe Release Plan

## Current Production status — 2026-12-06

- The Production Incoming Wallet is owner-reported connected and verified in the Pi Developer Portal; Vercel Production has the public receiving address and server API key configured.
- Mainnet U2A and entitlement flags are enabled for the one-time Premium pass; the payment-intent ledger and Supabase readiness RPC are applied and verified.
- Two completed Mainnet U2A payment records and two matching active 30-day entitlements are recorded in the production Supabase ledger on 2026-12-06. The latest active entitlement expiry is 2027-01-05 08:39:48.855089 UTC. Payment IDs, transaction IDs and Pioneer UIDs are intentionally excluded from this document.
- This proves two server-recorded Pi Platform payment-completion/read-back and entitlement-grant paths. It does not by itself verify public Discover listing, the current visitor's Pi Browser device/session, every paid API, or external service availability.
- Pi Developer Portal listing / production URL ownership remains an owner-side check. Confirm the exact production URL in the portal and open that listing in Pi Browser for the final delivery check.
- PFO top-up/credits, marketplace PFO settlement and A2U payouts are separate and remain disabled; Premium U2A does not credit PFO.

## Product contract

- Product: Foresight Paths Premium, plan key `monthly-30d`.
- Price: **0.0001 Pi per purchase** (1,000 stroops).
- Duration: **30 days** from server-confirmed settlement.
- Renewal: **manual**; each renewal is a new U2A purchase. There is no automatic recurring billing.
- Platform service fee: 0 bps in this release. Pi network fees are separate and are not fabricated or folded into this plan price.
- The app grants no time when a payment is merely created, approved, cancelled, pending, simulated, or submitted by the client. The server reads the payment from Pi, validates account, amount, memo, metadata, Mainnet network, U2A direction and exact app-wallet destination, completes it with Pi, reads the final record back, then performs an idempotent database grant.

## Entitlement enforcement implemented in this branch

The server-side entitlement lookup uses the private Supabase server credential and checks the exact plan, active status and future expiry. Client-side flags cannot unlock paid APIs. Production U2A checkout is now enabled for this one-off plan. A completed and verified Pi payment is required before a 30-day entitlement is granted; a pending or approved-only callback must never grant access. Once enabled, ledger outages fail closed for paid routes.

Current paid route gates:
- `POST /api/analyze-event`: advanced event analysis.
- `POST /api/links/ideas`: AI application improvement recommendations.
- `POST /api/agents/workbench`: the private agent workbench.

The public observatory, basic public news/global-signal data and passive URL inspection remain available without a paid entitlement. This branch does not claim that agent rental, autonomous contract deployment, contract execution, or automatic recurring subscriptions are live. Agent/contract outputs that remain drafts or previews are labelled accordingly. More premium products must receive their own server-side entitlement gates before being advertised as included.

## Database migration

Apply `supabase/migrations/202612040001_mainnet_pi_monthly_entitlements.sql` to the dedicated Mainnet Supabase project. It creates private payment and entitlement records, enables RLS, denies anon/authenticated table access, and exposes only service-role RPCs. The grant RPC is idempotent by payment ID and txid, locks per Pi UID, and extends an existing unexpired entitlement by 30 days.

The monthly entitlement and payment-intent migrations are applied to Mainnet project `zbnhrfndkonltgvwsiev`; the URL-inspection quota migration is applied there as well. The payment-intent and entitlement tables have RLS enabled; anon/authenticated cannot execute their service-role RPCs; `pi_subscription_ledger_ready()` reports true. The private `consume_url_inspection_slot()` quota RPC was added on 2026-12-06, and its allow/deny window behavior and role grants were tested.

## Production evidence and remaining delivery checks

Two completed Mainnet purchases and two matching active entitlements are present in the production database. The aggregate check confirmed both payment rows have completed status, Mainnet U2A direction, exact amount, plan and txid, and both entitlements are active and unexpired. This is evidence of two successful server-verified payment/grant records, not proof that all application features or Pi Browser distribution have passed end-to-end testing.

Remaining owner-side delivery checks:

1. Confirm the exact Mainnet app and Production URL in the Pi Developer Portal; this connected session cannot inspect or change that portal.
2. Open the exact published listing in Pi Browser on a Pioneer device and verify the expected production domain loads.
3. Sign in again after any change to the production session secret, then verify Premium status and expiry from the home dialog.
4. Exercise the URL analyzer with a reachable public HTTPS application URL. The missing quota RPC has now been created and tested on Mainnet; confirm the route can authenticate with the Vercel production server key.
5. Verify the Gemini roadmap, event analysis and agent workbench separately. They are gated APIs and need their respective upstream credentials and a live user session.
6. Do not run another real Mainnet purchase just to repeat the test. The existing completed payment and entitlement are sufficient evidence for the first successful grant.

Never include payment IDs, transaction IDs, Pi UIDs, secret values or wallet signing material in public logs or documentation.

Required server settings:
- U2A Production flags are already true for the Premium plan. Do not turn on PFO top-up, A2U, transfers or native recurring subscription flags as part of this test.
- `PI_APP_WALLET_ADDRESS=<verified public G... address>`.
- `PI_API_KEY` or `PINETWORK_API_KEY` (server secret).
- Existing `PI_NETWORK=Pi Network`, Sandbox false, encrypted session secret and validation key.

Never test with real Mainnet funds without an explicit owner-approved test and a confirmed safe payment route. The CI suite uses fixtures only and must never initiate a live Pi transaction.

## GitHub Actions and Cloudflare

Required GitHub Actions secrets for the primary Vercel production workflow:
- `VERCEL_TOKEN`

Optional Cloudflare backup secrets (needed only after explicitly enabling the Worker backup):
- `CLOUDFLARE_ACCOUNT_ID`
- `CLOUDFLARE_API_TOKEN`

The Vercel CLI redacts Sensitive values in environment-file pulls, so those files are not used to copy them into Cloudflare. The optional Cloudflare backup instead runs the secret-packaging helper through `vercel env run --environment=production`, which passes supported runtime values directly to the protected process. Only missing supported values require their existing GitHub Actions fallback (for example, `PI_APP_VALIDATION_KEY`, `SUPABASE_SECRET_KEY`, `GEMINI_API_KEY`, and optional `PINETWORK_API_KEY`).

The Vercel `PI_APP_SESSION_SECRET` is a separate server-side cookie-encryption key for the Vercel hostname. The backup Worker has a different `workers.dev` hostname, and both Pi cookies are host-only (no `Domain` attribute); therefore the backup does not need to decrypt Vercel cookies. Its first bootstrap generates a different random `PI_APP_SESSION_SECRET` directly in the protected runner and stores it only as a Cloudflare Worker secret. Later uploads omit that key and Wrangler preserves the previously configured Worker secret. No `PI_APP_SESSION_SECRET` GitHub Action secret or Vercel rotation is required for this separate-host backup.

GitHub Actions variables (not secret):
- `PI_APP_WALLET_ADDRESS`: verified public app wallet address.
- `PI_MAINNET_PAYMENTS_ENABLED`: currently `true` for the one-time 30-day Premium pass only; PFO top-ups and additional paid products remain disabled.

Do not use the backup deployment to change the Pi Developer Portal Production URL. A same-hostname failover would require a separate, owner-approved cookie/session-key migration.

### First Cloudflare deployment

Cloudflare does not allow `wrangler versions upload` as the first deployment of a new Worker. The first deployment must create the Worker using `wrangler deploy`. This bootstrap is intended for an unregistered backup host; keep the Pi Developer Portal pointed at its current validated production URL until the Cloudflare Worker passes the route checks and is verified in Pi Browser.

After the first successful bootstrap, the workflow detects the existing Worker through the Cloudflare API. All later deployments use the isolated version upload and promotion path; the Worker session secret is preserved because it is not included in subsequent secrets files.

### Every subsequent Cloudflare update

1. Download the exact commit archive identified by Git SHA-256.
2. Validate the secret inputs and build the OpenNext Worker.
3. Upload a new version with the persistent `candidate` preview alias.
4. Smoke-test the candidate's home page, privacy page, health route, Pi identity readiness and `/validation-key.txt` without printing the validation key.
5. Promote that exact version only if every candidate check passes.
6. Smoke-test the stable production Worker after promotion.

Cloudflare versions separate upload from production traffic assignment; a failed build or candidate smoke test leaves the existing production Worker serving traffic. The first bootstrap is the one-time exception because the Worker does not yet exist.

## Pi Browser production URL

Pi Browser routes the app through the exact Production URL configured in the Pi Developer Portal. Do not change the Pi Developer Portal Production URL to Cloudflare as part of the current release. Vercel remains the canonical production host. A future Cloudflare backup migration requires an explicit owner decision, successful Worker deployment, exact validation-key and route checks, Pi Browser verification, and a separately approved Developer Portal URL change.

The ChatGPT-connected session cannot edit the Pi Developer Portal; this final URL and domain verification must be performed by the app owner.

## Operational honesty

- A successful GitHub CI run is not a production deployment.
- A Cloudflare version upload is not a production promotion.
- A health response marked configured is not proof of real Pi authentication or a successful payment.
- A successful payment approval is not settlement.
- No premium entitlement is active until the payment is completed by Pi and the database grant RPC succeeds.


## Historical baseline — 2026-12-05 (superseded by the 2026-12-06 Production evidence above)

- Canonical Vercel deployment: `dpl_7GyiR1TyR9TrJW5dPkeqPL9Sjmu5` (commit `760eec6...`), and the release-preparation pipeline subsequently published `v1.0.2` after deploying the versioned commit.
- `/api/pi/feature-readiness` reports `piSession.configured=true`, `monthlySubscription.ledgerReady=true`, and `creatorRights.registryReady=true`.
- `PI_APP_SESSION_SECRET` is already working in Vercel runtime. It is an application-cookie encryption secret, not a Pi wallet seed or Server API Key.
- The app's approved Incoming Multisig receiving address has not yet been configured in `PI_APP_WALLET_ADDRESS`; Mainnet payments stay disabled until the Developer Portal address is supplied/verified and an end-to-end U2A payment test succeeds.
- This pass is one-time U2A, manual renewal, 0.0001 Pi/30 days; it is not recurring billing and does not invoke the native Testnet subscription contract.
