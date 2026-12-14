# Vercel Deployment Audit — Foresight Paths Observatory Mainnet

Audit date: **2026-12-02 (UTC)**  
Repository: `https://github.com/Ze0ro99/Foresight-Paths-M`  
Vercel project: `foresight-paths-mainnet`  
Project ID: `prj_xgur8P6JD4PXgIpUO7BN8wlC5fd3`  
Team: `team_F1QAXWYDoABSfuGxahv9FQOW`

## Project configuration

| Check | Observed state |
|---|---|
| Framework | Next.js |
| Node.js runtime | 24.x |
| Mainnet Supabase | Dedicated project `foresight-paths-mainnet` |
| Pi network | `PI_NETWORK=Pi Network` |
| Pi SDK Sandbox | Server and browser flags are `false` |
| Mainnet identity gate | `PI_MAINNET_APP_ENABLED=true` in Production |
| Payment release flags | Payments, payment ledger, entitlements, and Mainnet payment approval are all `false` |
| Platform fee | `PLATFORM_FEE_BPS=0` |
| Preview protection | Vercel SSO protection remains enabled; do not disable it to make a test pass |
| Domains in project metadata | `foresight-paths-mainnet-ze0ro99s-projects.vercel.app` and branch alias `foresight-paths-mainnet-git-feat-mainn-bb3591-ze0ro99s-projects.vercel.app` |
| Pi Portal domain | Not confirmed by owner or live Pi Portal verification |
| Live deployment | Project metadata reports `live: false`; latest deployment is `ERROR` |

## Environment configuration

The following **sensitive Production variable records** are present: `PI_APP_VALIDATION_KEY`, `PINETWORK_API_KEY`, `SUPABASE_SECRET_KEY`, `GEMINI_API_KEY`, and `PI_APP_SESSION_SECRET`. Values are redacted by Vercel's metadata API; do not treat record presence as proof the secret is non-empty, correct, or accepted at runtime.

The Mainnet Supabase URL and publishable key are configured for the dedicated project. `PI_SANDBOX_MODE=false` and `NEXT_PUBLIC_PI_SANDBOX_MODE=false`. Financial release flags remain false. Do not copy server-only keys to Preview, browser environment variables, GitHub, logs, or Hermes.

## Deployment blocker

- Git-based Vercel deployments repeatedly failed before the Next.js build at the clone stage: `git_clone_failed` / `Cloning failed`.
- The latest deployment record observed during this audit was created from an earlier commit (`a4cb0e31899016db6489cebb66a5a62c297bb22a25af6da81ff8fd21b1bf4025`), is `ERROR`, and has no Production target.
- Vercel also reported the free-tier deployment API limit `api-deployments-free-per-day` had been exceeded, with a retry window of 24 hours. Repeated retries, new project creation, paid upgrades, or manual deployment workarounds are not approved.
- There is no READY Preview for current head `357ee1047815eb68291245d98f00341d3062c73c1a4a3fad638342bfab2a639a`. Do not use an older deployment as evidence for this code.
- GitHub Actions run #241 passed all CI stages on the reviewed branch head, but CI success is not a substitute for a live Vercel deployment.

## Clone failure investigation

The Mainnet GitHub repository uses 64-character Git object IDs, consistent with Git SHA-256 object format. GitHub's REST API documents SHA-256 repositories as a preview feature, and Vercel Community has a June 24, 2026 report with a matching Git SHA-256 clone-failure symptom. This makes object-format compatibility a **credible lead**, not a confirmed root cause or an official Vercel compatibility statement.

Repository access can independently cause the same symptom. Vercel's official error documentation says to confirm the Vercel GitHub App still has access to the exact repository.

### Safe diagnostic sequence

1. In GitHub → Settings → Applications → Installed GitHub Apps → Vercel → Configure, confirm that `Foresight-Paths-M` is included in the allowed repositories.
2. In Vercel → Project → Settings → Git, confirm the connected repository is exactly `Ze0ro99/Foresight-Paths-M`.
3. Keep Preview SSO enabled; do not weaken access controls to force a build.
4. When the free-tier deployment limit has reset, make one controlled Preview attempt for the latest exact branch head and capture its clone/build logs.
5. If the clone failure persists after GitHub permissions are verified, use a separate SHA-1-format deployment mirror or a controlled source upload only after reviewing the trade-offs. Keep this SHA-256 repository as the authoritative source until a migration plan has been tested; do not change the repository hash format in place.
6. Do not promote to Production until the exact-head Preview is READY and all runtime smoke tests pass.

## Required next verification

1. Confirm the Vercel GitHub App repository permission.
2. Wait for the free deployment API limit to reset; do not upgrade or repeatedly retry.
3. Obtain a READY Preview for the exact PR #1 head SHA after the latest successful GitHub Actions run.
4. With authorized Preview access, test `/api/health`, `/api/pi/verify`, `/api/news`, and `/api/global-sense`.
5. Verify `/validation-key.txt` against the exact Mainnet key through Pi Portal.
6. Test Pi Browser sign-in on the registered Mainnet domain.
7. Have the owner review the exact Production deployment before any promotion.

## Financial safety

Payments, A2U payouts, wallet signing, transfers, automatic subscriptions, paid entitlements, and x402 settlement remain disabled. Do not enable financial release flags as part of deployment troubleshooting.

## References

- Vercel lost Git repository access: https://vercel.com/docs/errors/error-list
- Vercel GitHub integration requirements: https://vercel.com/docs/git/vercel-for-github
- GitHub repository hash-algorithm API (SHA-256 is documented as preview): https://docs.github.com/en/rest/repos/repos
- Vercel Community report about SHA-256 clone failures (community report, not official support guidance): https://community.vercel.com/filter?page=71
