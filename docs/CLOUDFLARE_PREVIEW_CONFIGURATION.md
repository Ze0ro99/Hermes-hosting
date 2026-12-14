# Cloudflare Worker configuration and Preview isolation

## Worker identities

- The root `wrangler.jsonc` config targets the main application Worker: `foresight-paths-m`.
- `wrangler.mainnet-backup.jsonc` retains the isolated backup Worker identity: `foresight-paths-mainnet-backup`.
- The backup deployment workflow must pass `--config wrangler.mainnet-backup.jsonc` to OpenNext and every Wrangler command. Do not switch the backup workflow back to the root config.

## Worker Previews

Cloudflare Worker Previews do not inherit production variables, secrets or bindings. The root config therefore contains an explicit `previews.vars` block.

Preview is intentionally configured to use the separate Supabase development project `foresight-paths-dev` (`mlrbbnjoczpfmbgewgrm`) rather than the Mainnet project. This is a real, active development project; it is not a production database. Pi sandbox mode is enabled and all Mainnet/payment/ledger approval flags are false. The fee is zero.

Never put service-role keys, Pi application secrets, wallet credentials, Gemini API keys, or other secrets in `vars`. Supply any runtime secrets needed for Preview through Cloudflare's **Previews Base** secret settings, using development-only values. Do not copy Production secrets into Previews.

The Preview service binding is intentionally omitted. Cloudflare documents that Preview service bindings call a separately deployed Worker and cannot target another Worker's Preview. Adding a binding to a production Worker would break the isolation boundary.

## Deployment boundaries

- This configuration change does not deploy or promote a Worker.
- The separate backup deployment remains guarded by its existing CI and smoke-test workflow.
- Wrangler configuration-only changes are excluded from the Vercel application deployment workflow.
- Supabase Production schema, data and Edge Functions are not modified by the Preview fix.

## Official references

- [Cloudflare Worker Preview configuration](https://developers.cloudflare.com/workers/previews/configuration/)
- [Cloudflare Worker Preview setup and minimum Wrangler version](https://developers.cloudflare.com/workers/previews/get-started/)
- [Cloudflare Workers Builds configuration and project Wrangler version](https://developers.cloudflare.com/workers/ci-cd/builds/configuration/)
- [OpenNext Cloudflare CLI configuration options](https://opennext.js.org/cloudflare/cli)

## Cloudflare Workers Builds command

The project has two intentionally distinct build paths:

- Vercel and the regular Next.js workflow keep using `npm run build` (`next build`).
- Cloudflare Workers Builds invokes the pinned OpenNext Cloudflare adapter (`@opennextjs/cloudflare@1.20.19`) through `npx --yes`, so the exact CLI version is fetched when the platform omits npm `devDependencies` from its build environment. The project still pins the adapter and Wrangler (`4.172.1`) in its lockfile for local and GitHub CI builds. Cloudflare Worker Previews requires Wrangler `4.135.0` or newer, and Workers Builds uses the Wrangler version declared in the project's `package.json`. The pinned version is already present in the lockfile and is now declared at the root so Preview commands cannot silently depend on a transitive or global CLI. The build must produce `.open-next/worker.js` plus `.open-next/assets`, which the root Wrangler config references.

### Cloudflare Workers Builds settings

Cloudflare Workers Builds performs its normal dependency installation before the configured Build command. The repository `package-lock.json` contains the pinned OpenNext Cloudflare adapter, the direct Wrangler `4.172.1` production dependency, and their transitive dependencies. The earlier missing lock entries are now present, and a later Preview build confirmed that `npm clean-install` succeeds. Keep the direct `package.json` and lockfile versions in sync.

The Workers Builds **Build command** is:

```sh
npm run build:cloudflare
```

This invokes the exact pinned OpenNext adapter with `npx --yes`, without relying on `opennextjs-cloudflare` already being present in `node_modules`. It must produce `.open-next/worker.js` plus `.open-next/assets`, which the root Wrangler config references. Do not replace it with `npm run build`, which only runs the regular Next.js build.

Keep the Production **Deploy command** as `npx wrangler deploy`. For non-production branches, the Cloudflare **Preview command** is `npx wrangler preview`.

The build-time `SKIP_DEPENDENCY_INSTALL` variable has been removed. This allows Workers Builds to perform its standard dependency install against the now-synchronized lockfile. No build-time variables or secrets are required for this step.

The regular GitHub Actions workflow still refreshes the lockfile for its own validation, while the committed lockfile now keeps Cloudflare's independent install step in sync. A focused regression test checks the root dependency declaration and locked Wrangler version.

Do not change the production branch (`main`), root directory (`/`), or the separate backup Worker configuration. The backup workflow must continue to pass `--config wrangler.mainnet-backup.jsonc` to OpenNext and every Wrangler command.

### Dashboard verification record — 10 December 2026

The Cloudflare dashboard settings for `foresight-paths-m` were inspected and saved:

- Production Build command: `npm run build:cloudflare`.
- Production Deploy command: `npx wrangler deploy`.
- Previews Base Build command: `npm run build:cloudflare`.
- Preview command: `npx wrangler preview` (already configured).
- Root directory: `/`.
- Production branch: `main`.
- Build cache: enabled; no build-time variables or secrets configured.
- Builds for Preview branches: enabled.
- Preview URLs enabled for `*-foresight-paths-m.kamelkadah910.workers.dev`; anyone with a generated Preview URL can visit it. Production URL toggle was not changed.

No production deployment or promotion was triggered. No production secrets, variables, bindings, backup Worker, or Supabase settings were changed. The next validation is a fresh PR Preview build on the current branch head to confirm that Cloudflare now runs the OpenNext command and produces a usable Preview URL.

### Historical Preview failure

A Preview build after the lockfile commit successfully completed dependency installation and the regular Next.js build, but it used the old `npm run build` command and failed in Deploying because `.open-next/worker.js` was absent. The Preview Base command is now confirmed through the read-only Workers Builds API as `npm run build:cloudflare`; the remaining issue was that the platform's build environment could not resolve the CLI from `devDependencies`.


## 10 December 2026 Preview build diagnosis

Cloudflare build `95046b54-aba6-4262-b3ac-fa4202f63853` for commit `eff3547` completed dependency installation and the normal Next.js build, but the deploy stage failed because `.open-next/worker.js` did not exist. The build log showed that Workers Builds executed `npm run build` (the regular `next build`) before `npx wrangler preview`; this does not invoke the configured OpenNext adapter script.

A read-only dashboard inspection after that failed build confirmed the current Workers Builds Build command is `npm run build:cloudflare` on both Production and Previews Base. Cloudflare stores the Build command as a Workers Builds setting, not in `wrangler.jsonc`; the Production deploy command remains `npx wrangler deploy` and the Preview command remains `npx wrangler preview`. There is no Preview-only Build command field, so changing this global Build command changes both environments.

Cloudflare documents that saved build settings apply to the next build; retries use the configuration that exists when the retry is made. Therefore the next Preview build must be checked at the log level to confirm it actually runs `npm run build:cloudflare`, generates `.open-next/worker.js`, and then completes `npx wrangler preview`. The observed failed build is not treated as fixed until that new build succeeds and a Preview URL is available.

References:
- [Workers Builds configuration and build-setting application timing](https://developers.cloudflare.com/workers/ci-cd/builds/configuration/)
- [Workers Builds troubleshooting](https://developers.cloudflare.com/workers/ci-cd/builds/troubleshoot/)


## Release 2.0.21 build-failure follow-up — 10 December 2026

The 2.0.21 Preview build for commit `5b15e5f3d89510f84aeb66de565f6a58969a5e00ad77fa01dca472d4a6144c7c` failed because Cloudflare's hosted install did not make the local CLI available. A first follow-up using `npx --yes` fetched the CLI but still failed to bundle `open-next.config.ts` because the imported `@opennextjs/cloudflare` package was absent from `node_modules`. The adapter and Wrangler peer are available as pinned direct dependencies, and `build:cloudflare` now explicitly runs `npm ci --include=dev` before invoking OpenNext. The latest Cloudflare Preview must confirm that the CLI and config import resolve, `.open-next/worker.js` and assets are generated, and the Preview command succeeds.

Preview uses the dedicated development Supabase project and Pi Sandbox/Testnet mode. Mainnet payment and entitlement approval flags remain disabled in Preview. The scheduled-event runtime error is separate; this configuration does not invent an empty scheduled() handler for the OpenNext app Worker.

## Scheduled refresh Worker entrypoint

The application Worker now uses `cloudflare-worker.ts` as the Wrangler entrypoint. Its HTTP `fetch` handler delegates to the generated OpenNext Worker, while its explicit `scheduled()` export handles the existing Cron Trigger. The handler calls the application's bounded `/api/news` and `/api/global-sense` refresh routes through the Worker self-service binding.

Scheduled refresh is skipped when Preview/Sandbox is enabled or Mainnet app mode is not explicitly enabled. If the production self-service binding is absent, the task fails visibly instead of silently succeeding. Logs include status, record counts and timestamps only; they do not print article bodies or credentials.

The Wrangler `triggers` property is intentionally omitted in this change. Do not invent a Cron cadence or clear the existing schedule. Cloudflare documents that when `triggers` is undefined, currently configured deployed Cron Triggers are retained; confirm the exact active expression with the authenticated Cloudflare CLI before making the schedule declarative.

The release Preview remains Pi Testnet/Sandbox, uses the dedicated development Supabase project, and leaves Mainnet payment/entitlement gates disabled.
