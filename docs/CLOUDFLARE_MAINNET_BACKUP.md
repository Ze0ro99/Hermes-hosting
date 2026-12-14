# Cloudflare Workers backup deployment (Mainnet)

This is an optional secondary runtime for the Mainnet Next.js application. It does not replace Vercel or alter the Pi Developer Portal production domain.

## Architecture and safety

- Uses the Cloudflare-supported OpenNext adapter to preserve Next.js server rendering and Route Handlers; this is not a static export.
- GitHub Actions attempts the isolated backup after the exact Mainnet CI workflow succeeds, or after an owner manually dispatches the backup workflow.
- The deploy job validates Cloudflare and Vercel credentials before any Cloudflare API write. Runtime credentials are injected directly from Vercel Production where supported; missing values fail closed unless a configured GitHub Actions fallback exists.
- Wrangler uses the committed `wrangler.mainnet-backup.jsonc` as the source of truth for non-secret runtime variables (`keep_vars: false`). Dashboard-only plaintext variables are not carried forward on deployment. Sensitive runtime values are packaged separately as encrypted Worker secrets from Vercel Production or approved GitHub Actions fallbacks; their values are never written into the Wrangler `vars` block. Vercel environment variables are not automatically copied to Cloudflare.
- Vercel remains the primary production host. Do not point the registered Pi app domain at this backup until Pi Browser identity and every critical API route have been tested end-to-end on the backup origin.
- Cloudflare free Workers limits, adapter compatibility, app bundle size, and external API behavior must be validated before treating this as a production failover. A successful build/deploy is not by itself proof of feature parity.

## One-time account setup

1. Sign in to the Cloudflare account that will host the isolated backup Worker.
2. Create an API token scoped to the target account with Workers Scripts: Edit and only the minimum permissions required for deployment. Do not use the Global API Key.
3. In GitHub repository **Settings → Secrets and variables → Actions**, ensure these infrastructure credentials exist:
   - `CLOUDFLARE_ACCOUNT_ID`
   - `CLOUDFLARE_API_TOKEN` — account-scoped deployment token
   - `VERCEL_TOKEN` — token scoped to the Mainnet Vercel team/project
4. Keep application runtime credentials in the Vercel Mainnet project's **Production** environment. The workflow uses `vercel env run --environment=production` to pass supported values directly to a protected runner process without writing their plaintext values to `.vercel/.env.production.local`. The helper masks them in GitHub logs and packages only the runtime keys needed by Wrangler into a temporary file that is removed during cleanup.
5. The Cloudflare backup runs on a separate `workers.dev` hostname. Pi app and OAuth cookies are host-only (no `Domain` attribute), so browsers do not send Vercel cookies to the backup hostname. Before each update, the workflow uses `wrangler secret list` to inspect secret **names only**—it never reads encrypted values. If `PI_APP_SESSION_SECRET` is absent, it generates a separate cryptographically random Worker-only key. If the name already exists, the workflow omits it from the upload and Wrangler preserves the existing encrypted value. The Vercel browser-session key is never copied or rotated.
6. GitHub Actions secrets `PI_APP_VALIDATION_KEY`, `SUPABASE_SECRET_KEY`, `GEMINI_API_KEY`, and optional `PINETWORK_API_KEY` are fallbacks only when direct Vercel injection does not provide a value. `PI_APP_SESSION_SECRET` is not required as a GitHub fallback. Never paste secret values into chat or commit them.
7. After infrastructure credentials and required Vercel Production variables are available, the workflow attempts the backup after successful Mainnet CI. The first deployment bootstraps the Worker; later deployments upload a candidate, smoke-test it, promote that exact version, and smoke-test the stable hostname.

## Runtime configuration to migrate securely

Required/expected names from the Mainnet app include:

- `PI_NETWORK`
- `PI_MAINNET_APP_ENABLED`
- `PI_SANDBOX_MODE` = `false`
- `NEXT_PUBLIC_PI_SANDBOX_MODE` = `false`
- `PI_APP_SESSION_SECRET` (generated only when the Worker secret-name inventory shows it is missing; otherwise the existing Cloudflare secret is preserved)
- `PI_APP_VALIDATION_KEY` (injected from Vercel Production where available; GitHub Actions fallback supported; single line)
- `PINETWORK_API_KEY` (optional Vercel Production Secret, with GitHub Actions fallback)
- `SUPABASE_URL`
- `NEXT_PUBLIC_SUPABASE_URL`
- `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`
- `SUPABASE_SECRET_KEY` (GitHub Actions secret; server only)
- `GEMINI_API_KEY` (GitHub Actions secret; server only)
- `GEMINI_MODEL`
- `NEXT_PUBLIC_SITE_URL` — use the Cloudflare backup hostname for backup-only checks, but do not change Pi Developer Portal production URLs as part of this setup.

Do not copy Testnet credentials or activate payments, wallet signing, subscriptions, entitlements, A2U transfers, or x402 settlement. Those features remain disabled.

## Validation before failover

Check the Cloudflare deployment URL without changing the canonical Vercel alias:

- Home page and all six portal routes.
- `/api/health`
- `/api/news`
- `/api/global-sense`
- `/api/intelligence/overview`
- `/api/pi/verify` (identity-only; perform a real Pi Browser sign-in test only after the Mainnet app owner has confirmed the backup origin is permitted).
- `/validation-key.txt` — must match the exact owner-provided Mainnet validation key.

Check Cloudflare Worker bundle size and runtime errors against free-plan limits. If any API or auth route fails, leave Vercel as the only production host and use Cloudflare as an unapproved test/backup deployment until fixed.
