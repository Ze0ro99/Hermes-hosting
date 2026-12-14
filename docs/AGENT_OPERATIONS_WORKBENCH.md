# Agent Operations Workbench — Mainnet Release

## Delivered capability

- Default Pi Browser workbench sign-in requests the username scope only. The Edge Function validates the Pi access token with the official Pi Platform API `/v2/me` and derives the Pioneer UID server-side. The separate Premium U2A checkout requests the payments scope only after the Pioneer chooses to purchase.
- Users can create saved agent profiles from reviewed templates. The server permits only templates explicitly enabled for Mainnet, marked prototype/demo, and not requiring external credentials. It does not accept executable tools, arbitrary URLs, or uploaded scripts.
- Agent runs are bounded, deterministic, read-only analyses over records stored in the dedicated Mainnet Supabase project (`foresight-paths-mainnet`). The workbench uses reviewed, template-specific analysis rules and source attribution; it does not run arbitrary imported code or invoke an LLM for every run.
- Results include source freshness, coverage gaps, attributed findings, safe recommendations, and explicit unavailable/partial states.
- Proposals and votes persist off-chain. Each verified Pi UID may vote once per proposal. Voting never executes a proposal and is not represented as binding Pi governance.
- Recurring monitoring plans can be saved as off-chain previews. Separately, the native Pi Testnet subscription panel reads an already-registered Developer Portal service and calls `Pi.SmartContract.Subscription.subscribe(..., { mode: 'simulate' })` after the user explicitly requests the `payments` scope. This is a contract simulation only: it does not sign, pay, create an on-chain subscription, renew, or grant an entitlement.

## Safety model

- Agent runs remain read-only simulations; external actions, account changes, service changes, chain transactions, and smart-contract execution remain disabled. Separately, the app has a Mainnet U2A one-off Premium pass (0.0001 Pi / 30 days, manual renewal) with Platform API approval/completion and private idempotent payment/entitlement ledgers. A first live Pi Browser purchase is still required to prove transaction settlement end-to-end. The native recurring Pi subscription-contract simulator remains a distinct Testnet-only preview.
- Cybersecurity guidance is defensive and authorized: evidence preservation, corroboration, containment of owned/authorized systems, patch planning, credential rotation, and clean recovery. No exploit execution, hack-back, unauthorized scanning, attacker pursuit, or deanonymization.
- The workbench bootstrap requests username only. The Premium checkout requests username + payments scope only after the Pioneer chooses to pay. The separate native subscription-contract simulator requests payments scope only after its explicit Testnet simulation button; it has no submit/merchant-signing mode.
- The Edge Function validates the Pi token on each request. Client-supplied Pioneer IDs are ignored.
- Personal workbench tables have RLS enabled and no anon/authenticated grants. Only the service-role-backed Edge Function can access them.
- The run limiter allows one run every 20 seconds and caps each Pioneer at 40 runs in a rolling 24-hour window.
- Market prices, financial forecasts, crash probabilities, and trade signals are withheld until timestamped market and macro series are connected.
- Space/anomaly claims retain evidence labels; no extraordinary conclusion is generated from symbolism or a single report.

## Threat model

| Threat | Control |
|---|---|
| Forged client UID or cross-user access | Verify Pi token against /v2/me; derive UID server-side; filter every private query by that UID |
| Duplicate votes | Unique proposal and Pioneer UID constraint |
| Run amplification | Atomic database run slot, cooldown, and daily cap |
| Arbitrary tool execution or SSRF | Fixed template catalogue; no user-provided URL fetching, code execution, shell, or external targets |
| Prompt injection in source data | Source records are treated as untrusted data; deterministic renderer; no source content is executed |
| Secret exposure | Supabase secret key stays inside Edge Function runtime; browser receives only the publishable key |
| Accidental payment or chain writes | The Premium U2A flow is the only enabled Pi checkout; server validates UID, direction, network, amount, memo, metadata and exact recipient, then verifies Pi completion before entitlement. Marketplace/PFO top-up, A2U payout and contract writes remain disabled |
| False certainty | Explicit ok/partial/unavailable states, attribution, freshness, null calibrated risk score when unassessed |

## Known limitations

- GDELT ingestion is routed through the fixed-query `news-refresh` Supabase Edge Function. The function validates the project's publishable API key, uses the Supabase-injected secret only inside the Edge runtime, and claims a shared 300-second database refresh lease before fetching or persisting news. It rejects arbitrary URLs, source overrides, and query overrides.
- GDELT, USGS, and NASA freshness is independent and may be stale or unavailable. The app displays partial/unavailable states and does not synthesize replacement records.
- The CISA KEV dashboard reads the official catalog. Cyber Threat Watch refreshes a service-role-only cache at most once per 15 minutes and includes recent CVE records with CISA-required actions and due dates. This is global threat intelligence, not asset-specific vulnerability detection.
- Licensed market feeds, macroeconomic series, NVD scoring/enrichment, public-health authority feeds, and dedicated space-object telemetry are not connected by this slice. Therefore market prices, crash probabilities, outbreak forecasts, and extraordinary space claims are not generated.
- Native Pi Subscriptions are Testnet v1 only and require a Developer Portal Service ID. The UI now calls `getService` and `subscribe` with `mode: 'simulate'` only. The public wallet address is user-supplied for simulation and is not linked to the Pioneer UID; no on-chain subscription, payment, or entitlement is created. Maximum periods are calculated from the just-under-180-day approval window after subtracting any free-trial seconds. No `submit`, `process`, merchant signing, or renewal worker is implemented.
- The existing Soroban generator exports a reviewable draft design/source artifact and can be submitted as an off-chain governance proposal. No contract is deployed, signed, or invoked with state-changing operations here. The workbench's `smart_contract` proposal type is not a contract compiler or on-chain registry.


## Agent and blueprint portability

- Active saved agent profiles can be exported as a versioned `foresight-paths-agent` JSON bundle. The package contains only `templateKey`, `name` and `mission`; it does not include a Pioneer UID, payment data, run history, secrets, executable source, arbitrary tools or network permissions.
- Import requires Pi Browser sign-in and a server-side check that the template is currently Mainnet-enabled, prototype/demo and has no external credential dependency. The import creates a new private saved profile under the importing Pioneer UID. Runs still use the read-only simulation engine.
- Catalogue agent and smart-contract entries can be exported as a `foresight-paths-catalog-reference` JSON bundle. It contains only the reference ID/key/kind/title; the backend checks that ID, key and kind match an available Mainnet catalogue row before saving the reference as a private draft.
- Current Mainnet catalog inventory is 30,000 rows (10,000 each for `ai_agent`, `smart_contract`, and `smart_contract_agent`). Every current catalogue row is `available_draft`, with both `testnet_enabled=false` and `mainnet_enabled=false`. A catalogue reference does not enable execution.
- A third-party app can parse the JSON formats, but it needs its own compatible and trusted adapter. Export/import does not install an agent or contract into an arbitrary external app automatically.
- Smart-contract blueprints remain source/specification drafts. No imported contract is compiled, deployed, signed, or called by the import workflow.

## Cost and validation

- No new paid service, AI model, market-data provider, or Lovable project is provisioned.
- Uses the existing GitHub repository, existing Supabase project, existing Pi Testnet, and registered public feeds.
- Required CI: npm test, lint, TypeScript, and production build on the exact PR head.


## GDELT Edge Function contract

- Endpoint: `POST /functions/v1/news-refresh`, called server-to-server by `GET /api/news`.
- The request accepts only an empty JSON object; clients cannot select a URL, category query, source, or destination.
- The Edge Function checks the configured project publishable key in the `apikey` header. It uses the Supabase-injected `SUPABASE_SECRET_KEYS` default key inside the Edge runtime; the secret key is never copied to Vercel or the browser.
- Database RPCs `claim_source_refresh` and `ingest_news_batch` enforce a five-minute shared refresh interval and idempotent source-key/external-URL upserts.
- GDELT `seendate` is stored as `observed_at`, not publisher `published_at`; all records remain `unverified` until independently corroborated.



## Native Pi Subscription Testnet simulation

- Official SDK calls: `Pi.SmartContract.Subscription.getService(walletAddress, serviceId, { mode: 'simulate' })` and `subscribe(walletAddress, serviceId, autoRenew, periods, { mode: 'simulate' })`.
- Service IDs must already be registered in the Pi Developer Portal. Do not create unlinked services with the SDK for the production app catalogue.
- The simulator explicitly asks for the Pi `payments` scope only after the user starts it. It accepts a public wallet address, validates its format, and checks the on-chain service before simulation.
- The UI has no `submit` mode. No wallet signing, charge, transaction, auto-renew processing, or entitlement grant can occur from this panel.
- Pi documentation currently describes subscriptions as Testnet v1 only, with approval windows just under 180 days. Renewals do not run automatically: the merchant must call `process` each billing period. A scheduled merchant worker and its signing controls are not implemented in this slice.



## CISA KEV source and Cyber Threat Watch

- Public dashboard endpoint: `GET /api/cyber/kev`, backed by the official CISA JSON catalog and cached for 15 minutes.
- Cyber Threat Watch refreshes the same catalog through the Supabase Edge Function at most once per 900 seconds, using the shared `source_registry` refresh lock.
- The private cache stores the latest 100 normalized CVE records in `public.cisa_kev_items`. RLS is enabled with an explicit `service_role` policy; `anon` and `authenticated` have no table grants. Only the service-role Edge Function can read/write the cache.
- Findings retain CISA attribution, CVE identifier, vendor/product, date added, due date, and the published required action.
- A KEV entry means CISA lists the CVE as known exploited; it does not prove the user's systems are affected. Asset/version matching requires an authorized asset inventory. No scan, exploit, patch, containment, or external action is performed by this agent.
