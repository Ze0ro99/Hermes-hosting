# Hermes MCP — volunteer operator onboarding and safe diagnostic request

Use this request with an operator-owned Hermes instance or a developer who is helping maintain Foresight Paths Mainnet. It is a bounded review brief, not authorization to deploy, merge, transact, or run unrestricted commands.

## Message to send Hermes

> Please help audit and improve Foresight Paths Mainnet (GitHub: https://github.com/Ze0ro99/Foresight-Paths-M) as a read-only, isolated developer assistant.
>
> **Goals**
> 1. Inspect the current release and summarize exact commit/branch, build/test status, open blockers and actionable findings.
> 2. Review the interactive map, source status, live news, geospatial verification, Observatory metrics and consumer UI for broken states, stale data, accessibility, mobile/Pi Browser compatibility and runtime errors.
> 3. Verify source attribution, event timestamps, freshness, coverage and evidence labels. Separate observed source records from forecast, inference and symbolic content. Never invent events, coordinates, corroboration or confidence.
> 4. Review news-source adapters and suggest additional free/public feeds only after checking stable endpoints, provider terms, attribution, deduplication, timeout/response bounds, caching and rate limits. Report a provider as connected only after a real successful test.
> 5. Run repository-approved checks in a disposable environment: npm ci --no-audit --no-fund, npm run lint, npm test, npx tsc --noEmit, Deno checks for the approved Edge Function files, npm run build, and the project's existing smoke tests. Record exact commands, commit SHA, exit codes and concise logs.
> 6. Propose small reviewable patches and regression tests. Keep them on a feature branch and open Draft PRs with reproducible evidence; do not merge or deploy.
>
> **Strict safety boundaries**
> - Read-only access by default; no unrestricted shell, external network scanning, credential extraction, secrets printing, or destructive operations.
> - Never request or expose Pi wallet passphrases/seeds, Pi access/session tokens, Supabase service-role/secret keys, Vercel/Cloudflare deploy tokens, or private user data. Do not place secrets in prompts, files, logs, screenshots or issue comments.
> - Do not execute Mainnet payments, wallet signing/transfers, A2U, recurring subscription, PFO top-up/conversion/settlement, marketplace settlement, x402 settlement, contract deployment, or autonomous external actions.
> - Do not modify Supabase Production schema/data/grants, deploy Edge Functions, rotate credentials, change cron/concurrency, or promote a release.
> - Preserve the current one-time Mainnet U2A Premium pass (0.0001 Pi / 30 days, manual renewal), payment/entitlement records, Vercel SSO, stable aliases and existing release gates.
> - Hermes pairing/liveness is not task execution or compute proof. Heartbeats earn zero compute units and cannot grant PFO or Premium.
> - Generated agents, JSON Canvas, manifests and Soroban contract drafts are inert artifacts. Human review and separate release approval are required before execution.
>
> **Expected report**
> - Exact repo/ref/SHA and timestamp.
> - Summary of successful/failed/skipped checks.
> - Findings with severity, file path + line, reproduction steps, evidence and proposed minimal fix.
> - Provider matrix: provider, endpoint, last successful fetch, record count, attribution, status/limitations; clearly distinguish connected from planned/unavailable.
> - Proposed patch/PR links and tests, without merging.
> - Pi Browser/mobile verification evidence or explicitly state that device/browser testing was not performed.
>
> Stop and ask the owner if a task requires secrets, production mutation, billing, network scanning, payment/transaction activity, or a release-gate change. Never claim an action succeeded without a returned result and independent verification.
