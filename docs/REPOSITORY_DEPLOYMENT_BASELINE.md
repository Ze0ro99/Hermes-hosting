# Existing Testnet / Mainnet Deployment Baseline

**Read-only verification date:** 13 December 2026.  
This is an inventory snapshot from GitHub, Supabase and Vercel connectors. It does not mean all portals have been separated or deployed independently.

## Verified network resources

| Lane | Git repository | Default branch / observed commit | Vercel project | Latest deployment | Supabase project |
|---|---|---|---|---|---|
| Secondary validation lane (network registration must be confirmed) | `Ze0ro99/Foresight-Paths` | `main` / `9220b0ea9f397908f0544d9e66f2ef0e1a71676d` | `foresight-paths-observatory` | `READY`, production target; canonical alias returned by deployment record | `foresight-paths-dev`, `ACTIVE_HEALTHY`, eu-central-1 |
| **Pi Next Hackathon / Mainnet** | `Ze0ro99/Foresight-Paths-M` | `main` / `f4a5599f562f75434d58fff1253292315104a8ffd632afef6861e7973aa5fd41` | `foresight-paths-mainnet` | `READY`, production target; aliases include `foresight-paths-mainnet.vercel.app` | `foresight-paths-mainnet`, `ACTIVE_HEALTHY`, eu-central-1 |

The GitHub Mainnet README states that the canonical public application URL is `https://foresight-paths-mainnet.vercel.app`. Because the current Vercel project/deployment metadata did not return that alias, verify the alias/domain in Vercel before changing DNS or assigning it to a service. Do not infer domain ownership from a deployment's READY status alone.

## Owner-confirmed Pi Next Hackathon production designation

The owner confirms that the Pi Next Hackathon application is a **Mainnet Pi app**. Treat `Ze0ro99/Foresight-Paths-M` and `foresight-paths-mainnet` as the Pi Next production source of truth. The observed Mainnet deployment `dpl_F6N1LsS9VH96mdDnsNe7DgC715eR` is READY, carries the canonical `foresight-paths-mainnet.vercel.app` alias, and its `/api/health` endpoint returned HTTP 200 with `mainnet_u2a_payment_recorded` and `manual_monthly_pass_with_completed_record`.

The separate `foresight-paths-observatory` deployment is also READY, but its `/api/health` currently reports payment intents and paid entitlements disabled while `piSandboxMode=false`. This is not sufficient evidence to infer the actual registered Pi network. Confirm the app-registration network in the Pi Developer Portal before calling it Testnet. Never route Hackathon/Mainnet receipts, active subscriptions, wallet/account balances or entitlement grants to `foresight-paths-dev` or a Testnet Pi registration.

## Additional similarly named Vercel project

- Project: `foresight-paths-m`.
- Latest observed deployment: `ERROR`, no production target.
- Git source: Mainnet repository `Foresight-Paths-M`, branch `fix/cloudflare-preview-origin-mainnet-20261212`.
- Error: `NEXT_NO_VERSION` — no Next.js version detected in the configured build root.
- This is not the verified canonical Mainnet production deployment above. Do not connect new repositories or promote production from this project without correcting and reviewing its root-directory/build configuration.

## Implications for the split

1. Keep the existing Testnet and Mainnet lanes as the only canonical Pi network environments during the first extraction wave.
2. Give each specialist repository a separate CI/build identity and a Testnet candidate plus a separately gated Mainnet target.
3. Avoid blindly creating eighteen Vercel projects. Prefer a small, documented number of projects with strictly isolated Testnet/Mainnet environment scopes and distinct registered app URLs; provision extra projects only when separate root directories/domains/secrets require them.
4. Each Pi app registration must be network-specific. A Testnet registration cannot be converted into Mainnet by changing an environment variable.
5. Reuse the existing two Supabase network projects only through explicitly owned schemas and RLS. Do not create a new database per portal by default, and do not copy production payment, subscription, wallet or user rows into Testnet.
6. Before a portal is exposed in Mainnet, verify its actual Pi Browser URL, Pi SDK network flag, identity/session path, service role boundaries, read-only data contract, health endpoint, and rollback.
7. No Vercel project, domain alias, Worker route, Supabase migration or production environment variable is changed by this inventory.

## Status

- [x] Existing Testnet Git repository identified.
- [x] Existing Mainnet Git repository identified.
- [x] Both Supabase network projects found and reported `ACTIVE_HEALTHY`.
- [x] Current Testnet production deployment identified as `READY`.
- [x] Current Mainnet production deployment identified as `READY`.
- [x] Non-canonical similarly named Vercel error project identified.
- [ ] Verify Mainnet canonical alias/domain in the Vercel project settings before routing changes.
- [ ] Provision the nine specialist GitHub repositories.
- [ ] Configure each service's isolated Testnet/Mainnet CI and deployment targets.


## Mainnet payment and subscription preservation

A read-only aggregation of the Mainnet Supabase ledger on 13 December 2026 found 9 completed subscription payment records (9,000 stroops total), 9 currently active monthly-30d entitlements, and 17 payment intents (9 `completed`, 8 `approved`). The `approved` records are not completed receipts. These rows are historical/active production state: repository extraction must not rewrite, re-key, backdate, delete, transfer, or re-create them. Any future correction must be an auditable compensating entry under the existing Mainnet payment authority. The Hackathon's real payment activity must remain on Mainnet.
