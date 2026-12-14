# Production verification — 2026-12-03

## Deployment
- Production deployment: `dpl_9h2gNfFtJqVuwAWZgfS4ckr8SuYB` (`READY`).
- Source: `main` at `bf41ef9ff77bd74c6aa6c20f3095a4621bb6b15885b85b0bdf093dc5a76a7489`.
- Alias: `https://foresight-paths-mainnet.vercel.app`.
- The SHA-256-safe GitHub Actions prebuilt deployment run #22 completed successfully.
- GitHub's Vercel deployment status contexts currently show build-rate-limit failures; these do not invalidate the successful prebuilt deployment, but they prevent us from claiming that the Git integration/Preview path is healthy.
- The open PR #29 has head SHA `7634dac96cc59f35b751ff2f9d52bea84cf46607dadbc5e22d961d5e880f2ee4`; its exact-head Preview is not READY. Keep it open under its stated merge gate.

## Runtime checks
- `/`: HTTP 200.
- `/api/health`: HTTP 200; reports `operational_with_restricted_features`.
- `/api/pi/verify`: HTTP 200; identity-only status endpoint.
- `/api/news`: HTTP 200; cached source response, explicitly partial coverage.
- `/api/global-sense`: HTTP 200; USGS and NASA EONET available, partial coverage; last observed response reported `persisted:8` and `persisted:6`.
- `/api/intelligence/overview`: HTTP 200; reports the Mainnet data backend as connected and lists source metadata.
- `/validation-key.txt`: HTTP 200. The contents were not copied into this report and have not been compared with the Pi Portal.
- `/api/mcp` via GET: HTTP 405 with POST/OPTIONS allowed; this is expected for the Streamable HTTP transport. A POST handshake was not performed.
- `/api/pi/auth` via GET without a session: HTTP 401 with `authenticated:false`; expected for an unauthenticated request, not a Pi sign-in test.
- Vercel runtime log query over the most recent 50 minutes returned no matching warning/error/fatal records at audit time. This is a short retention window and not evidence of zero historical errors.

## Supabase access boundary
The Supabase connector currently lists no accessible projects. Project details, tables, migrations, Edge Functions, and advisor checks are denied. Production public routes clearly receive Supabase-backed data, but no current control-plane audit or schema modification was performed.

## Environment metadata
Vercel Production has records for the relevant Pi identity, Supabase, Gemini, site URL, and financial-release variables. Secret values were not decrypted. Presence of a secret record does not establish that its value is correct or accepted by the upstream service.

## Remaining owner/platform gates
1. Restore Supabase project-level authorization and re-run the schema/RLS/migration/Edge Function/advisor audit.
2. Confirm the Mainnet Pi Developer Portal app and production domain, compare the validation-key response in the portal, and complete a real Pi Browser sign-in.
3. Verify Gemini with a successful authenticated request.
4. Reconcile Vercel's `live:false` project metadata and Git integration build-rate-limit status in the dashboard; obtain a READY exact-head Preview before merging PR #29.
5. Keep all payment, A2U, signing, transfer, subscription, paid-entitlement, and x402 settlement switches disabled.

This report is an engineering verification snapshot, not an independent security certification or Pi Core Team approval.
