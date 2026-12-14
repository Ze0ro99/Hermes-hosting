# Pi Coding Agent Onboarding — Mainnet

This repository is prepared to connect a compatible local coding agent to Pi's official Developer MCP server. This configuration does **not** sign in, create an app, verify a domain, add a server URL, create a wallet, or change a payment setting by itself.

## Official agent connection

Pi's official coding-agent setup page instructs developers to:

1. Sign in to the Pi Developer account. The sign-in and approval process opens in Pi Browser and is completed by the owner.
2. Add the Pi Developer remote MCP server to the coding agent's project configuration.
3. Authorize the MCP connection in the browser when prompted.
4. Ask the connected agent to read `https://developers.minepi.com/agents.md` and follow the current onboarding instructions.

This repository includes the Cursor MCP configuration at `.cursor/mcp.json`:

```json
{
  "mcpServers": {
    "pi-developers": {
      "url": "https://developers.minepi.com/mcp"
    }
  }
}
```

The URL is public configuration, not a credential. Never add OAuth tokens, Pi API keys, wallet secrets, or browser session values to this file.

## Existing Mainnet app — do not create a duplicate

The GitHub project is the separate Mainnet codebase: `Ze0ro99/Foresight-Paths-M`.

When connected to Pi MCP, first identify the signed-in Pi developer account and list the apps it can access. Find the existing **Foresight Paths Observatory** Mainnet app and inspect its actual network, app ID, URL, validation/domain checklist, Server API Key status, wallet status, and outstanding review items.

- If the existing app is found, continue configuring that app. Do not create a duplicate.
- If no matching app exists, stop and ask the owner to confirm the exact app name and Mainnet network before creating it.
- Never change the app's network. Pi documents the selected network as immutable.
- Never register a temporary deployment URL or branch-preview alias as the final Pioneer-facing URL.

## Owner confirmation gates

Pi's coding-agent workflow requires the agent to check with the owner in chat before it:

- registers a new app;
- adds or changes a staging, hosted, or production URL;
- configures an app wallet or payment settings;
- submits the app for Pi review.

This project already has a Mainnet release branch and separate Testnet project. Mainnet stays isolated from Testnet credentials and payment data.

## SDK state already present in this codebase

The Mainnet code already includes:

- `https://sdk.minepi.com/pi-sdk.js` loaded in the root layout;
- Pi SDK v2 initialization with `sandbox: false`;
- native `Pi.authenticate(['username'], ...)` sign-in;
- server-side bearer-token verification with Pi Platform API `GET /v2/me`;
- encrypted Secure/HttpOnly application sessions;
- `/validation-key.txt` served from the server-only `PI_APP_VALIDATION_KEY` environment variable;
- optional Pi OAuth sign-in for external browsers when the Mainnet Client ID and exact redirect URI are configured.

Do not replace this with a wrapper SDK or trust browser-supplied UID/username as proof of identity. Treat the Pi Platform API response as the identity source of truth.

## Mainnet, staging, and payments

- Production Mainnet must continue using `sandbox: false`.
- Use the separate Testnet application and its own URL/credentials for Sandbox/Staging tests. Do not make the Mainnet app a Testnet app.
- Keep ordinary Pi sign-in username-only. The separate Premium checkout requests `username` + `payments` only after the Pioneer explicitly chooses to pay; never request payment scope during passive navigation.
- The Production app has a configured/enabled U2A flow for one 0.0001 Pi / 30-day Premium pass (manual renewal), with server approval, completion/read-back and idempotent private payment/entitlement ledgers. The first real Pioneer Pi Browser transaction remains unverified.
- A2U payout, outgoing wallet, signing, transfers, PFO top-up, PFO marketplace settlement and x402 settlement remain disabled. Do not confuse the Incoming Wallet with an Outgoing Wallet.
- Never paste an app-wallet seed/passphrase/private signing key into ChatGPT, a coding-agent prompt, GitHub, a config file, or browser variables. Complete custody and wallet-key operations only within the official Pi Developer Portal.

## Release status and prerequisites

Verified on 2026-12-06:

- Latest merged code is PR #85 at commit `dda339dba212673ab465defddb761562f5e31dffbad2123a0ab0d0a5d7e787c6`.
- Mainnet CI passed 377 tests, 0 failures; dependency audit, lint, TypeScript, Deno Edge Function checks and Next.js production build passed. The official SoloHost validator was skipped.
- Vercel Production deployment for the exact commit is READY; staged smoke tests, promotion and canonical-domain post-promotion smoke tests passed.
- Cloudflare backup Worker was independently built, candidate-tested, promoted and smoke-tested on the exact source SHA. Vercel remains the canonical Pi Developer Portal origin.
- Public Production readiness confirms U2A checkout configuration/ledger ready; it explicitly does not claim the first live Pi Browser transaction was verified.
- Agent profile and catalogue JSON import/export are deployed; agent profiles are read-only eligible templates, smart-contract/agent catalogue bundles are draft references only.
- See [Mainnet Production Evidence](MAINNET_PRODUCTION_EVIDENCE_2026-12-06.md) for the exact commit, deployment, endpoint checks and remaining owner-side transaction test.

## Official Pi sources

- Coding agent onboarding: https://developers.minepi.com/agents
- Agent instructions: https://developers.minepi.com/agents.md
- Remote Pi Developer MCP: https://developers.minepi.com/mcp
- Register an app: https://developers.minepi.com/docs/build-first-app/RegisterApp
- Pi SDK build guide: https://developers.minepi.com/docs/build-first-app/BuildAnApp
- Pi URLs: https://developers.minepi.com/docs/build-first-app/urls
- Mainnet launch: https://developers.minepi.com/docs/build-first-app/Launch
