# Pi Next 2026 — Verified Mainnet Readiness Audit

**Audit date:** 2026-12-03 (UTC)  
**Repository:** `Ze0ro99/Foresight-Paths-M`  
**Audited branch head:** `75c5ba7e8a3bbc1437c56636748fdf9956f200d80efe5d7b338e3b904eecb361`  
**Application:** Foresight Paths Observatory  
**Production project:** `foresight-paths-mainnet`

> This is an evidence-based engineering readiness record. It is not Pi Core Team approval, a verified Pi Developer Portal registration, PiNet listing, hackathon registration, security certification, or a claim that live Pi Browser sign-in has passed.

## Executive status

- **GitHub CI:** Passed for the audited head (run #466). Dependency audit, lint, unit tests, TypeScript, Supabase Edge Function Deno checks, and Next.js production build succeeded.
- **Pi Developer MCP configuration:** Already committed at `.cursor/mcp.json` with server name `pi-developers` and URL `https://developers.minepi.com/mcp`. No duplicate entry is needed.
- **Pi Developer MCP authorization:** Not completed in this ChatGPT session. The owner must open this repository in a compatible coding agent, approve the remote MCP connection, and complete the Pi Browser authorization flow.
- **Pi SDK / identity implementation:** Present in source. This is not a substitute for a live Pi Browser sign-in test on the registered production domain.
- **Vercel production:** A Production deployment remains in `READY` state and has the canonical alias `https://foresight-paths-mainnet.vercel.app`, but it is built from the earlier app commit `22709dfc479273ce6067ef5b1c80ffe578d3bc39700ec43072acf72f1a969e6d`. The latest Git-source deployment attempt failed before application build with `git_clone_failed`. The latest SHA-256-safe prebuilt workflow succeeded as a workflow but deliberately skipped deployment because the audited commit only changed documentation, tests, and deployment configuration.
- **Live production smoke checks:** The Vercel authenticated fetch returned HTTP 200 for `/`, `/privacy`, `/api/health`, `/api/pi/verify`, `/api/intelligence/overview`, `/api/news`, and `/api/global-sense`. The API overview reported `connected`, with 8 source records, 6 agent templates, 6 news records, and 6 hazard records. `/api/news` returned 50 cached GDELT DOC 2.0 articles, with `coverage: partial`, no stale fallback, and no results for the economy and energy categories. `/api/global-sense` reported USGS and NASA EONET as `ok` and persisted 8 USGS plus 6 EONET events; OSINT count was 0 and coverage explicitly reported `partial`. `/api/health` and `/api/pi/verify` both keep financial operations disabled and identity marked configured but not runtime-verified.
- **Vercel runtime-error review:** The 24-hour error summary contained one Gemini `ApiError` on `/api/analyze-event` at 2026-12-03 07:59 UTC, associated with deployment `dpl_FPEn9nB6dikt4bFkcjJmnhmi7JxJ` (commit `614dd9c`). No warning/error logs were returned for the latest 30 minutes. The application logs only the error class and model, so the provider status/message is not available to diagnose this single older event. The configured model `gemini-3.8-flash` is listed as a stable model by Google AI Studio; the available evidence does not justify changing the model string.
- **Cloudflare backup:** Not deployed by workflow run #37. Downloading the SHA-256 repository source archive succeeded; the runtime-secret preparation step failed because four GitHub Actions secret inputs were empty.
- **Supabase hosted project:** No live database or Edge Function changes were made in this audit. The connected Supabase tool returned a permission error for project `zbnhrfndkonltgvwsiev`; GitHub CI only proves the checked-in Edge Function code passes Deno checks.
- **Pi Next submission:** The repository contains a submission checklist. Portal confirmation, PiNet listing, accepted logo preview, genuine production screenshots, demo video, team registration, and final submission still require owner/portal actions.

## Evidence and implementation inventory

### 1. Official Pi Developer MCP

The repository already has the exact project-level configuration:

```json
{
  "mcpServers": {
    "pi-developers": {
      "url": "https://developers.minepi.com/mcp"
    }
  }
}
```

Source: `.cursor/mcp.json`.

The configuration only declares the remote server. It does not itself authenticate the Pi developer account or authorize this agent to inspect or change apps in the Developer Portal.

**Owner action:**
1. Open this repository in Cursor or another MCP-compatible coding agent that reads `.cursor/mcp.json`.
2. Start/enable `pi-developers` and approve the connection.
3. Complete the Pi Developer sign-in/authorization in Pi Browser.
4. Ask the connected agent to read `https://developers.minepi.com/agents.md`.
5. List the apps already accessible to the signed-in account and locate the existing Foresight Paths Observatory Mainnet entry before doing anything that could create a new app.

Do not create a second application if the existing Mainnet entry is present. Pi app network selection is not a setting to casually switch between Testnet and Mainnet.

### 2. Pi SDK and identity code

The current source contains these Mainnet-specific elements:

- `app/layout.tsx` loads the official Pi SDK from `https://sdk.minepi.com/pi-sdk.js`.
- `lib/pi-sdk-client.ts` initializes Pi SDK v2 with `sandbox: false`.
- `components/PiAppStudioSignIn.tsx` starts Pi authentication only after the user chooses the sign-in control; it requests the `username` scope.
- `app/api/pi/auth/route.ts` sends the access token to the server-side verification flow and does not trust a browser-supplied UID or username.
- `lib/pi-appstudio-auth.mjs` verifies the token with the Pi Platform API `GET /v2/me`.
- `lib/pi-appstudio-session.mjs` seals the verified identity into an encrypted server-side session cookie.
- `app/validation-key.txt/route.ts` serves the configured validation token as plain text at `/validation-key.txt` without exposing it to client-side source.
- `app/api/pi/verify/route.ts` reports identity readiness and explicitly keeps payment, A2U, signing, transfers, and x402 settlement disabled.

**Not yet proven:** Pi Browser end-to-end authentication, the Developer Portal's accepted validation-key check, exact registered domain match, and PiNet embedding on the production domain.

### 3. Exact-head CI

GitHub Actions run #466 for the audited head completed successfully:

- SHA-256 repository checkout
- Deployment workflow YAML validation
- Secret preparation script validation
- Production/development dependency audit
- ESLint
- Unit tests
- TypeScript type check
- Deno checks for Supabase Edge Functions
- Next.js production build

Run: https://github.com/Ze0ro99/Foresight-Paths-M/actions/runs/47188121336

This result validates the repository code and build. Live Vercel smoke checks now confirm the tested public routes respond, but they do not validate hosted Supabase administration permissions or a real Pioneer sign-in session inside Pi Browser.

### 4. Vercel and SHA-256 deployment status

The GitHub head has no application-source changes relative to the last known READY application deployment. The 42 commits between `22709df` and the audited head affect CI/deployment workflows, configuration, tests, and documentation only.

- Last known READY Production deployment: `dpl_giUbPewQXMD2xPEXMVPY3Ffso7Xr`
- Deployed app commit: `22709dfc479273ce6067ef5b1c80ffe578d3bc39700ec43072acf72f1a969e6d`
- Canonical alias: `https://foresight-paths-mainnet.vercel.app`
- Latest native Git-source deployment error: `git_clone_failed` during `build-container-init`, before application build.
- Latest SHA-256-safe prebuilt workflow run #66 completed successfully but skipped its deployment steps because the target commit contained no app-code change.

Therefore the existing READY release is not evidence that the latest Git-linked deployment works; equally, the Git clone failure is not evidence of an application compilation error. Keep the prebuilt workflow as the route for a future app-code release, and only deploy an exact-head build after CI has passed.

The Vercel GitHub check currently reports a build-rate-limit target. Do not repeatedly trigger builds while that account limit is active.

A runtime-error summary for the latest 24 hours showed one Gemini API error on the older `614dd9c` deployment. There were no warning/error logs in the latest 30 minutes. The error logger intentionally records only the model ID and error class, so the original provider cause is unavailable; verify the key/quota in the Google AI project and reproduce an analysis request after an owner-authorized Pi sign-in before changing code or model configuration.

### 5. Cloudflare backup and secret handling

Cloudflare backup workflow run #37:

https://github.com/Ze0ro99/Foresight-Paths-M/actions/runs/47188368205

Verified sequence:
- Cloudflare account credentials check: passed.
- Exact Mainnet source archive download: passed (the SHA-256-safe tarball download worked).
- Protected runtime-secret preparation: failed.
- OpenNext build, Worker deployment, and Worker smoke tests: skipped.

The workflow reported these GitHub Actions inputs as empty/missing:
- `PI_APP_SESSION_SECRET`
- `PI_APP_VALIDATION_KEY`
- `SUPABASE_SECRET_KEY`
- `GEMINI_API_KEY`

Vercel separately shows Production records for these keys as sensitive/secret environment variables. Vercel correctly redacts their values in environment metadata. Their presence in Vercel does not automatically populate GitHub Actions secrets and does not prove that GitHub Actions can read them.

**Owner action:** Add the matching values to the GitHub repository's Actions secrets using the secure GitHub settings UI. Use the existing source-of-truth values; do not paste them into chat or commit them. If an original value is no longer available, rotate/reissue it through the relevant provider and update Vercel and GitHub consistently. `PINETWORK_API_KEY` remains optional for this backup workflow.

GitHub Actions secrets settings: https://github.com/Ze0ro99/Foresight-Paths-M/settings/secrets/actions

### 6. Supabase

The checked-in database migrations and Edge Functions are present. Current-head CI passed the Deno checks for the tracked Edge Functions.

The connected Supabase management API denied access to project `zbnhrfndkonltgvwsiev` during this audit. Consequently, this audit did not verify the live database status, applied migration list, RLS/security advisors, scheduled jobs, or deployed Edge Function versions, and it made no hosted database changes.

**Owner action:** Reauthorize the Supabase connection for the organization/project that owns `foresight-paths-mainnet`, then run a fresh project health, migrations, Edge Functions, and security-advisor audit. Never expose a Supabase secret/service key in browser code or chat.

## Pi Next 2026 submission checklist

The repository's working checklist remains at `docs/PI_NEXT_SUBMISSION_CHECKLIST.md`. This audit separates code-level work from items that require Pi Portal or public evidence.

### Code-level items present

- English app name and description/metadata.
- English default UI; Arabic, French, Indonesian, and Vietnamese translations.
- Mainnet Pi SDK initialization and server-side identity verification implementation.
- Observatory logo file in the repository.
- Public privacy page at `/privacy`.
- Validation route at `/validation-key.txt`.
- Pi Developer MCP project configuration.

### Portal / public-evidence items still pending

- Owner-authorized discovery of the existing Mainnet app in the Pi Developer Portal.
- Confirm the exact canonical Production URL against the app record.
- Verify `/validation-key.txt` in the Pi Portal.
- Upload the logo and confirm Pi accepts its format and preview.
- Complete Developer Portal review requirements and any required account verification.
- Confirm the app is eligible/listed in the Pi Ecosystem before configuring the PiNet subdomain.
- Configure and test the PiNet URL, including guest browsing and Pi sign-in in Pi Browser.
- Capture genuine screenshots from the deployed application.
- Publish a public demo video no longer than three minutes.
- Register every team member in the Pi Next Hackathon tab; coordinate so only one team member submits the app.
- Submit the app through the Developer Web Console before the official deadline shown by Pi.

Pi Next public information and registration:
- https://minepi.com/pi-next/
- https://developers.minepi.com/hackathon/register

The dates and submission fields must be rechecked in the live Pi portal before submission. This audit does not claim hackathon registration or acceptance.

## Financial and security boundaries

Keep the current release identity-only:
- Pi payments: disabled.
- A2U: disabled.
- Wallet signing and transfers: disabled.
- Paid entitlements and x402 settlement: disabled.
- Subscription flow: preview-only until Pi publishes a suitable Mainnet contract and a separate reviewed release is completed.

Do not enable financial features during hackathon preparation simply to make a checklist appear complete. Never place wallet seed phrases, app-wallet private keys, Pi server keys, Supabase elevated keys, or session secrets in source control, frontend variables, logs, prompts, or this document.

## Next execution order

1. Owner authorizes `pi-developers` in a compatible MCP client and completes Pi Browser authentication.
2. Connected Pi agent discovers and audits the existing Mainnet app; no duplicate creation.
3. Owner confirms the canonical production URL and approves any Portal mutation.
4. Resolve the GitHub Actions runtime-secret gap, then manually run the Cloudflare backup workflow and confirm all smoke tests.
5. Reauthorize Supabase management access and verify hosted database/function health.
6. For any future app-code change, require exact-head CI success and use the SHA-256-safe Vercel prebuilt deployment workflow; verify the exact production deployment and endpoints.
7. Finish PiNet testing and assemble authentic Pi Next submission evidence.

**No application registration, domain replacement, wallet connection, payment activation, Pi review submission, or production-domain change was performed by this audit.**


## Follow-up — 2026-12-05 (current release state)

This section supersedes the deployment-status observations above where they refer to the earlier 2026-12-03 snapshot. The original audit remains intact as a historical record.

- **Current production release before the latest merge:** GitHub Release `v1.0.1`, deployed at `https://foresight-paths-mainnet.vercel.app` from commit `d30d90c524dbc3f0d7939570d4d7ad18024d8dd3b33c528b8c1c592dc6d51efc`.
- **Latest merged commit:** `760eec6e7d749ee61fe9ea684bf6f14a0cc8bcb21901b847fb6cfc75f8c30569` (PR #49). Main-branch CI and the SHA-256-safe prebuilt Production deployment both completed successfully. Vercel deployment `dpl_7GyiR1TyR9TrJW5dPkeqPL9Sjmu5` is READY and the canonical Production alias now points to it. The release workflow intentionally did not create a duplicate `v1.0.1` tag because `package.json` still held version `1.0.1`; this release-preparation PR bumps the app and lockfile to `1.0.2` so the next verified deployment can publish a distinct release.
- **Deployment mechanism:** the production pipeline uses a SHA-256 Git repository and Vercel prebuilt artifacts. The earlier direct Git clone failure is no longer the production deployment path.
- **Pi backend:** Supabase project `zbnhrfndkonltgvwsiev` has the monthly entitlement and creator-rights migrations applied; `agent-workbench` is deployed at Edge Function version 5. The new feature-readiness endpoint checks ledger reachability without exposing data.
- **Pi app session:** Vercel has a Sensitive `PI_APP_SESSION_SECRET` entry. The value is intentionally masked. PR #49 adds a boolean runtime check requiring at least 32 characters before a staged candidate can be promoted. The staged candidate and promoted production endpoint returned `features.piSession.configured=true` and `minimumLengthSatisfied=true`. The secret itself remains masked and was never disclosed.
- **Fiat pricing:** PR #49 has been deployed. The risk UI, risk model, and generated MCP/Soroban/SoloHost/subscription artifacts no longer include fiat/USDT exchange assumptions or monetary conversion.
- **Map:** PR #49 has been deployed with MapLibre/OpenFreeMap as the default map and the classic map retained as fallback. A manual Pi Browser visual interaction test remains outstanding.
- **Pi U2A wallet:** the Pioneer authorizes from their own Pi wallet in Pi Browser; the approved app Incoming Multisig receiving wallet is the destination. These are distinct. The Production `PI_APP_WALLET_ADDRESS` entry is still empty and the payment flags remain off pending the exact approved receiving address and live Mainnet test.
- **Cloudflare:** the Cloudflare Worker build is an optional, separate backup. Its job is now explicitly opt-in through `CLOUDFLARE_BACKUP_DEPLOY_ENABLED=true`; a missing Cloudflare secret must not be interpreted as a Vercel production outage.

This follow-up distinguishes merged code, deployed code, and app-owner approvals. Automated route checks do not substitute for a manual Pi Browser authentication or real U2A payment test.
