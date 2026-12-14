# Mainnet Pi U2A Payment Readiness — Production Wallet Connected

Audit date: 2026-12-07 (UTC). App: **Foresight Paths Observatory** (foresight-paths-mainnet).

Audit history: the detailed sections below preserve the 7 December 2026 snapshot. The following 8 December live reconciliation supersedes earlier payment counts without changing the product terms.

## Superseding live audit — 2026-12-08 UTC

- Vercel Production is `READY` on source SHA `8d850074be8272aa584a7938da7a71ebe1cbc515338a6c90c60e4b116bd6ebef`; the canonical app and payment-readiness API are HTTP 200.
- Supabase Mainnet contains **8 completed U2A payment intents with 8 distinct transaction IDs**, and **8 active, unexpired entitlements**. All 8 entitlements were reconciled against a completed payment for the same Pioneer.
- **6 other payment intents remain `approved` but incomplete**. They are not completed receipts and do not grant entitlement. Do not manually mark them completed or grant access.
- Product terms are unchanged: one app-defined 0.0001 Pi / 1,000-stroop Premium pass for 30 days with manual renewal. This is not automatic recurring billing.
- The public readiness flag confirms a prior Mainnet U2A completion/read-back record, not the current visitor's identity, Pi Browser session or user-specific entitlement.
- A2U payouts, Outgoing Wallet signing, transfers, PFO purchase/redemption and marketplace/x402 settlement remain disabled. `PLATFORM_FEE_BPS=0`.
- Gemini is configured but `configured_not_runtime_verified`; AI availability is not inferred from the healthy deployment.
- No new payment was submitted for this audit. Private UIDs, payment IDs and transaction IDs remain excluded from documentation.



## Owner portal confirmation

The owner reports that the Pi Developer Portal Production/Mainnet Incoming Wallet is connected and verified as a personal wallet, KYC verified, with the Portal showing a 10,000 Pi cap for Pioneer-to-App payments. This is an owner-provided portal confirmation; ChatGPT has not itself authenticated to the Pi Developer MCP or read the Portal wallet address. Independent server-side settlement evidence is recorded below; it is distinct from a manual test of the current visitor's Pi Browser session.

## Implemented U2A flow

The application already contains the official Pi SDK v2 production initialization and the end-to-end U2A callback flow for the app-defined 30-day Premium pass:

1. Checkout authenticates in Pi Browser with username and payments scopes.
2. The backend verifies the Pioneer access token with Pi Platform API GET /v2/me and checks the verified UID and payment scope.
3. The SDK's onReadyForServerApproval(paymentId) calls the same-origin approval route.
4. The server reads the payment from Pi Platform API, validates exact U2A direction, Mainnet network, UID, fixed amount (integer stroops), memo, app/plan metadata, cancellation state and the app's exact receiving address, then calls POST /payments/{paymentId}/approve.
5. The Pioneer signs and submits the transaction in Pi Browser / Pi Wallet.
6. onReadyForServerCompletion(paymentId, txid) calls the completion route.
7. The backend reads the Pi payment, calls POST /payments/{paymentId}/complete, reads the record back, and checks server completion, transaction verification, txid, destination, UID, network, direction, amount and metadata.
8. Only after the verified result does the private Supabase RPC grant the 30-day entitlement. Payment ID and txid are uniquely recorded; completion retries can reconcile an already completed Pi payment without granting duplicate subscription time.
9. The server-side entitlement lookup protects the Premium workbench; client state or localStorage cannot grant paid access.

Routes:
- POST /api/pi/subscriptions/approve
- POST /api/pi/subscriptions/complete
- GET /api/pi/subscriptions/status

The client callback flow is not a receipt on its own. A real Pi Browser Mainnet payment remains the final end-to-end proof.

The current plan is fixed at **0.0001 Pi (1,000 stroops) for 30 days**, with manual renewal. This price is an app-defined price, not a Pi Network fee or a native recurring subscription. Do not silently change it or treat it as a price for other services.

## Current product boundary

- **Premium:** one-time U2A 30-day pass with manual renewal; no automatic recurring charge.
- **Agent workbench / paid features:** currently protected by the verified Premium entitlement. Only services expressly listed in the server entitlement policy are unlocked.
- **Agent marketplace rental:** listing prices are PFO-denominated internal utility prices; they are not automatically converted to Pi and must not be charged through Pi until a disclosed, server-fixed Pi price/order model is implemented.
- **PFO top-up:** not enabled. The 0.0001 Pi Premium payment does not credit PFOs. PFO top-up still requires an owner-approved, published Pi-to-PFO rate, separate purchase intent/ledger, server-side crediting on verified completion, duplicate prevention, reconciliation, refund/cancellation policy, UI and testing. Do not infer a rate from Pi price or the 10,000 Pi cap.
- **Native Pi recurring subscriptions:** not integrated. This app plan is a one-off U2A payment with 30 days of access and manual renewal. Pi’s November 2026 ecosystem announcement described on-chain subscription contracts as Testnet capability; do not call this app-defined pass a native recurring subscription.
- **A2U payout / withdrawal:** separate capability. It requires a verified app Outgoing Wallet, Mainnet eligibility, custody/signing controls, limits, idempotency, payout audit and owner approval. The incoming U2A wallet does not authorize payouts.
- **PFO withdrawal/tokenization:** future PiDEX/AMM/launchpad listing plus verified treasury/earnings model; not a Pi U2A payment callback and not currently enabled. Pi Network announced a target of Q1 2027 for Mainnet Launchpad, DEX and AMM; this is a future announced timeline, not evidence those services are available today: https://minepi.com/blog/ecosystem-summit-begins/.

## Required production configuration

The following settings were checked against Vercel Production on 2026-12-06. Readiness exposes only non-secret presence/state; secret values are not printed:
- PI_NETWORK=Pi Network
- PI_MAINNET_APP_ENABLED=true
- PI_SANDBOX_MODE=false and NEXT_PUBLIC_PI_SANDBOX_MODE=false
- PI_API_KEY or PINETWORK_API_KEY (server-only Pi Server API Key)
- PI_APP_WALLET_ADDRESS (the exact public Mainnet receiving address copied from the verified Portal app; never guess it)
- PI_MAINNET_PAYMENTS_APPROVED=true (after app-specific wallet approval is reflected in the Portal)
- PI_PAYMENT_INTENT_LEDGER_READY=true and PI_ENTITLEMENT_LEDGER_ENABLED=true (only after ledger schema/RPC and idempotency checks pass)
- PI_MAINNET_PAYMENTS_ENABLED=true (only after the exact app address, server key, ledger and owner-authorized test are verified)
- PI_APP_SESSION_SECRET remains server-only and must not be exposed or rotated for this change.

The owner-provided Portal confirmation and live Production readiness agree: the public receiving address, server API key, approval flag, payment-intent flag, entitlement flag and Mainnet checkout flag are present/enabled; Supabase reports the ledger ready. Never print key values, session secrets, signing material or seed phrases. The user reports a 10,000 Pi U2A cap in the Portal; that is a Portal limit, not a target transaction amount.

## Production verification snapshot — 2026-12-06 UTC

- Live `GET /api/pi/feature-readiness` at 2026-12-06 23:39:30 UTC returned HTTP 200. It reported `checkoutEnabled=true`, `missingRequirements=[]`, `livePiBrowserTransactionVerified=true`, and `completedMainnetPaymentRecorded=true`. Pi session configuration is present, but the endpoint does not verify the current visitor's session.
- Supabase Mainnet aggregate audit: **4 completed payment rows**, **4 distinct transaction IDs**, and **4 distinct Pioneer owners**; **4 active unexpired entitlements** for **4 distinct owners**. A read-only join by `last_payment_id` verified all 4 active entitlements match a completed payment for the same owner, with the expected `Pi Network`, `monthly-30d`, and **1,000 stroops** values. There are **0** active entitlements without a completed-payment link, **0** owner mismatches, and **0** non-canonical linked payments. Aggregate only; no payment IDs, txids or Pioneer UIDs are published.
- The payment table is populated by the service-role RPC after the completion endpoint reads the payment back from Pi Platform API and checks completed status, transaction verification, exact txid, Pioneer UID, Mainnet U2A direction, amount, metadata and destination wallet. The public evidence flag is derived from the private completed-payment ledger.
- Live `GET /api/health` at 2026-12-06 23:39:28 UTC returned HTTP 200 and `operational_with_restricted_features`. It reports `mainnet_u2a_payment_recorded` and `manual_monthly_pass_with_completed_record`; A2U, signing, transfers and x402 remain disabled. Agents remain preview-only and smart contracts draft-only. AI analysis is configured but not runtime-verified by this health request.
- Live `GET /api/pi/subscriptions/status` without a Pi session at 2026-12-06 23:44:26 UTC returned the expected HTTP 401 `signed_out`, while reporting `paymentsReady=true` and the configured **0.0001 Pi / 30-day** plan.
- GitHub Mainnet CI passed after the read-only PFO reconciliation migration was merged (run #879). The Vercel prebuilt production workflow for that commit (run #684) failed at its Gemini API preflight: the GitHub Actions `GEMINI_API_KEY` probe returned **HTTP 402**. The workflow therefore did **not** synchronize that key to Vercel, build, upload, smoke-test or promote a candidate. The existing Vercel Production Gemini secret was left unchanged. The current Production deployment remains `READY` on the earlier application commit; this database migration did not change the deployed application bundle.
- Google’s Gemini API announcement explains that HTTP 402 is returned when the project’s Gemini API prepayment credits are depleted; it is not a transient 429 rate-limit response. Check the key's owning project and the AI Studio Prepay balance at https://aistudio.google.com/billing and the billing guide at https://ai.google.dev/gemini-api/docs/billing#prepay. A separate Google Cloud billing balance or trial credit is not proof of an active Gemini AI Studio Prepay balance.
- The failed probe tested the GitHub Actions secret, not the current Vercel Production secret. Therefore this run does **not** establish that the existing Production AI key is failing. The public health route still labels AI as configured but not runtime-verified. No Production error/warning logs were returned for the queried 45-minute window; absence of logs is not a live AI success test.
- Follow-up Vercel deploy run #692 (commit `af274e9...`) passed source selection and Vercel authentication, but stopped at Gemini verification. The log confirms `vercel pull` redacted five Production Secret values and `vercel env run` did not inject `GEMINI_API_KEY`, producing `GEMINI_API_KEY_MISSING`. The separate GitHub Actions fallback probe returned `HTTP_402`. No key was synchronized, no candidate was built or promoted, and the existing Vercel Production Gemini secret was not changed. This run still does **not** establish whether that existing Vercel secret works.
- Mainnet CI #885 for the workflow update passed all stages, including dependency audit, lint, unit tests, SoloHost validation, TypeScript, Supabase Edge Functions and production build. The protected deployment gate itself still needs a safe rerun after the optional-Gemini-gate change is merged.
- The Production readiness response reports the micro-economy as `simulation_only`: live PFO balances, transfers and Pi payments are not enabled. Hermes rewards remain disabled and unapproved. The PFO wallet reconciliation RPC is read-only and currently reports balanced wallet/ledger aggregates.

## Latest Production verification snapshot — 2026-12-07 UTC

- GitHub Mainnet CI run **#887** for commit `d1ecda1786d69f292bb542563c652613ad8c4e5cb605196a174d4874eb857a84` passed all stages: workflow/shell validation, Cloudflare secret packaging fixtures, dependency audit, lint, unit tests, official SoloHost validation, TypeScript, Supabase Edge Function checks and the Production build.
- Protected Vercel Production deploy run **#695** completed successfully. It built and uploaded candidate `dpl_FZU7popE13NXwtwjFZivwQbvVhDc`, waited for `READY`, passed the staged Production smoke tests, promoted that exact candidate, and passed all post-promotion canonical-domain checks. The current Production deployment is `READY` on commit `d1ecda1…` (full SHA above); the prior Production deployment remains available as a rollback candidate.
- Staged and post-promotion route checks returned HTTP 200 for the home page, privacy page, `/api/health`, `/api/news`, `/api/intelligence/overview`, `/api/global-sense`, `/validation-key.txt`, `/api/pi/verify`, and `/api/pi/feature-readiness`. The staged catalog page and catalog API also returned HTTP 200.
- Staged JSON safety/readiness assertions passed: `health.status=operational_with_restricted_features`, application health `ok`, Pi identity configured, Pi session configured, monthly subscription ledger ready, creator-rights registry ready, and micro-economy still `simulation_only` with live balances and Pi payments disabled. The AI-agent catalog returned the expected 10,000 draft-only records and `execution.mainnet=false`.
- The staged U2A readiness diagnostic reported all required non-secret flags true: integration implemented, checkout enabled, Server API key configured, receiving wallet configured, Portal approval, payment-intent ledger, entitlement ledger and ledger schema reachable; the existing live Pi Browser transaction evidence flag was true and `missingRequirements=[]`. This is a readiness snapshot, not a new live payment.
- The optional Gemini fallback probe returned **HTTP 402**. The workflow deliberately left the existing Vercel Production `GEMINI_API_KEY` untouched and continued the core deployment. The existing Production secret is still not runtime-verified by that probe; AI analysis remains configured/not runtime-verified until a valid Gemini project/key passes a live provider request. Do not infer Gemini availability from a successful application deployment.
- Production runtime error/fatal/warning log query for the 15-minute release window returned no entries. This absence is not independent proof of Gemini success.
- Supabase Mainnet project `zbnhrfndkonltgvwsiev` remains `ACTIVE_HEALTHY`. The read-only PFO reconciliation audit reports `balanced=true`, 4 wallet accounts, 0 ledger entries, 0 wallet/ledger mismatches and zero PFO/PFO-accrual totals. No wallet or ledger values were changed.
- Read-only subscription reconciliation remains consistent: 4 completed payment records, 4 distinct txids and owners, 4 active unexpired entitlements, and 4/4 active entitlements matching a canonical completed Mainnet payment for the same owner; no missing links, owner mismatches or non-canonical linked payments.
- Supabase security, performance and health checks completed with no warning- or critical-severity findings. Informational RLS-without-policy findings were examined: the application-owned wallet, economy, subscription-intent and marketplace tables deny direct `anon` and `authenticated` SELECT grants while granting service-role access where required. These remain intentionally server-controlled; do not add public RLS policies just to silence the informational linter. Unused-index observations are informational and are not grounds for dropping indexes without workload evidence.

## Release and test gates

- [x] Pi SDK v2 is loaded and initialized with sandbox:false for the Mainnet app.
- [x] Checkout requests the payments scope only when a user chooses to pay.
- [x] Server-side approve and complete callbacks exist and use Authorization: Key <Server API Key>.
- [x] Payment is read from Pi Platform API before approval and after completion; client callbacks are not trusted for settlement.
- [x] Server verifies fixed amount in stroops, app metadata, UID, direction, Mainnet, recipient and final transaction verification.
- [x] Supabase subscription/payment ledger is private and grants access only through server-side RPC.
- [x] Exact Production receiving address is configured; readiness reports it present without disclosing the address.
- [x] Pi Server API key is configured in Production; readiness reports presence without disclosing the key.
- [x] Mainnet checkout, wallet approval, payment-intent ledger, entitlement ledger and schema-readiness flags are enabled/ready in Production.
- [x] Live Production GET /api/pi/feature-readiness returned HTTP 200 with checkoutEnabled=true, missingRequirements=[], and server-recorded Mainnet payment evidence.
- [x] Supabase records four completed Mainnet U2A payments and four active unexpired 30-day entitlements; all four active entitlements are linked to a completed payment for the same owner.
- [x] Production GET /api/health reports the recorded U2A settlement separately from still-disabled A2U, signing, wallet transfers and x402.
- [x] Production GET /api/pi/subscriptions/status returned the expected signed-out HTTP 401 when no Pioneer session was supplied; it reported paymentsReady=true and the configured 0.0001 Pi / 30-day plan.
- [x] Four completed Mainnet U2A payments have server-side completion/read-back records and corresponding active 30-day entitlements, confirmed by read-only owner/payment matching.
- [ ] Owner manually confirms the current production checkout UI, Pi Browser prompt and their own user-specific Premium access on their device; do not make another payment merely for testing.
- [ ] Exercise cancellation, rejection, stale/incomplete payment, duplicate callback, API timeout and reconciliation against safe controlled fixtures.
- [x] Owner-authorized Production checkout flags are enabled; do not toggle them off/on just to repeat the setup.
- [ ] Confirm the Pioneer sees the active entitlement and Premium features in their own Pi Browser session; server-side aggregate evidence does not replace this device check.
- [ ] Restore Gemini AI capability by funding the key's Gemini AI Studio Prepay project or supplying a valid key from a distinct Free Tier project, then verify the Gemini roadmap and event-analysis endpoints with a live authenticated Pioneer session. This is an AI-feature gate only; the core Production deployment is live and healthy without changing the current Vercel Production secret.

## Official Pi docs

- SDK reference: https://developers.minepi.com/docs/api-reference/SdkReference
- U2A payments: https://developers.minepi.com/docs/accept-payment/Payments
- Developer payment flow: https://developers.minepi.com/docs/accept-payment/DevPayFlow
- Platform API: https://developers.minepi.com/docs/api-reference/Platform
- Mainnet launch: https://developers.minepi.com/docs/build-first-app/Launch
- Production app access and real transaction test: https://developers.minepi.com/docs/build-first-app/Production


## Latest live audit — 2026-12-07 (UTC)

This section supersedes older aggregate counts and deployment references in the historical snapshots above. It records the current state checked against the production project and the deployed Vercel release.

### Payment authority and application records

- Pi Network's blockchain is the authoritative record of Pi value transfer. The Vercel application is the API/UI layer; it is not a second financial ledger.
- Supabase retains the minimum private receipt references and entitlement state needed to bind a Pi-confirmed payment to the authenticated Pioneer and to enforce idempotency. These records do not replace or override the Pi blockchain.
- The current Mainnet U2A path remains the app-defined **0.0001 Pi / 30-day** pass with manual renewal. The Pioneer signs the payment in Pi Browser / Pi Wallet; the backend reads and verifies the Pi Platform payment before granting service access.
- Live aggregate checks on 2026-12-07 found **6 completed Mainnet Pi payment receipts**, **6 active unexpired entitlements**, and **8 payment intents**: 6 completed and 2 still approved but not completed. All 6 active entitlements link to a matching completed receipt for the same Pioneer, with the expected Mainnet network, `monthly-30d` plan and 1,000-stroop amount; all 6 linked transaction IDs are distinct. The two approved-but-incomplete intents are not receipts and do not grant entitlement.
- A production retry check was run inside an explicit transaction and rolled back. Replaying an already completed payment returned `was_granted=false` and `expiry_unchanged=true`; replaying its completed payment intent returned `idempotent=true`. No entitlement or payment record was changed by these checks.
- Keep the single approved-but-not-completed intent for normal Pi reconciliation. Do not infer settlement from an approval callback, create a second charge to replace it, or manually add subscription days.

### Sender address and coin provenance

- The Pi Platform `PaymentDTO` exposes `from_address`, `to_address`, `direction`, `network`, `transaction.txid` and transaction-verification status. The verified `from_address` identifies the sending wallet for that payment.
- A sender address does **not** prove whether the individual Pi units in that wallet were mined, migrated, purchased from an exchange, or received from another Pioneer. Pi is fungible; a payment DTO does not attach a per-unit acquisition history.
- A separately maintained, evidence-based address-label list may identify a direct sender as a known exchange or service wallet, with source, date and confidence. Such a label is wallet-level intelligence, not proof of the origin of every Pi unit. Unknown addresses must remain unclassified.
- Do not reject a valid Pi payment, alter its service price, reduce its entitlement, or deny a feature solely because the sender is suspected to be an exchange. Apply identical Pi-denominated service rules to every verified payment; use any supported address intelligence for transparent risk review only.

### Native recurring subscriptions

- Pi's current official Subscription-contract guides still mark the feature **Testnet-only on contract v1** and state that v1 will be replaced before Mainnet. The replacement requires services to be registered again and subscribers to subscribe again. It is not safe to turn this Testnet contract on for this Mainnet app or migrate existing Pioneers to it.
- Native auto-renewal is not a background debit that happens by itself: the merchant must call `process` for due renewals. Pi documents browser-side merchant signing for each batch and a server-side option that requires the merchant wallet's secret seed. Foresight Paths must not store a wallet seed in Vercel, Supabase, GitHub, Hermes, SoloHost or a client bundle.
- Keep the current Mainnet one-time U2A pass and all existing Pioneer expiry timestamps unchanged. Do not create a new native recurring service on Mainnet, change the existing plan ID, ask existing subscribers to re-subscribe, or pre-authorize any allowance until Pi publishes the Mainnet contract/SDK and the app's own service registration is verified.
- When Pi releases the supported Mainnet contract, implement a separate, opt-in migration path: service registration in the Developer Portal, Pioneer wallet signature, server-side contract-state verification, clear allowance/period disclosure, cancellation and extension controls, bounded merchant processing, idempotent reconciliation and a no-double-charge recovery path. Existing one-time subscribers remain on their original paid-through dates unless they separately consent to a new subscription.

Official references checked 2026-12-07:
- Pi Platform API PaymentDTO: https://developers.minepi.com/docs/api-reference/Platform
- Subscription overview: https://developers.minepi.com/docs/subscriptions/Overview
- Subscription implementation and core methods: https://developers.minepi.com/docs/subscriptions/Implementation
- Subscription additional methods: https://developers.minepi.com/docs/subscriptions/AdditionalMethods
- Mainnet launch and Outgoing Wallet eligibility: https://developers.minepi.com/docs/build-first-app/Launch
- Advanced A2U payments: https://developers.minepi.com/docs/accept-payment/PaymentsAdvanced

### Wallet transfer and payout boundary

- Incoming U2A payments and outgoing A2U payments are separate capabilities and use separate wallet approvals. A verified Incoming Wallet does not authorize payouts.
- Pi's Mainnet launch documentation requires a separate Outgoing Wallet application for A2U and describes Mainnet access as limited to selected apps; the Advanced Payments page still labels A2U Testnet-only. Until this specific app's Mainnet eligibility and Outgoing Wallet approval are confirmed in the Developer Portal, keep A2U payouts, withdrawals and automated wallet transfers disabled.
- No wallet seed, passphrase, signing secret, A2U payout, transfer, or new Mainnet payment was requested or used for this audit.

### Current deployment and data-safety state

- Supabase project `foresight-paths-mainnet` remains `ACTIVE_HEALTHY` (Postgres 17.12).
- Vercel Production is `READY` on Mainnet commit `75a4587a76640837246b0a6b28ab9bd1baccfe08c0efab423895bc1f1a39829d`, deployment `dpl_HVwvUitytYSbJXggPbqQfZsL5gNw`; merged PR #149's additive health metadata is included in this exact production build. Mainnet CI #991 and protected Vercel release #815 passed, including staged and canonical-domain smoke checks. The metadata distinguishes the Pioneer-signed U2A checkout from disabled app-side A2U/server signing; it does not change checkout, payment validation, entitlements, wallet operations, feature flags, environment variables, plan or billing.
- The added `/api/health` fields are descriptive only: `u2aUserWalletSignature: required_at_checkout` records that each Pioneer must sign U2A in Pi Browser; `signingScope: server_side_a2u_only` describes the app's separate server-side A2U signing scope, which remains disabled. These values do not enable server signing or alter the payment flow.
- No Supabase schema, policy, Edge Function, payment, intent, entitlement or wallet-balance data was changed.
