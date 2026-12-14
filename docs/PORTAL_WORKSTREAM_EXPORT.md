# Portal workstreams — branch-first integration model

**Source of truth:** `Ze0ro99/Foresight-Paths-M`  
**Integration branch:** `main`  
**Workstreams:** nine specialist branches, each intended to be detachable into a repository later.

## 1. Branch and path registry

The machine-readable registry is `config/portal-workstreams.json`. The portal module contract and its tests live only under the registered path pair:

| Portal | Long-lived branch | Module path | Test path |
|---|---|---|---|
| PFO Wallet | `portal/pfo-wallet` | `portals/pfo-wallet/` | `tests/portals/pfo-wallet/` |
| Foresight Intelligence | `portal/foresight-intelligence` | `portals/foresight-intelligence/` | `tests/portals/foresight-intelligence/` |
| Foresight Link Sentinel | `portal/foresight-link-sentinel` | `portals/foresight-link-sentinel/` | `tests/portals/foresight-link-sentinel/` |
| Foresight Scenario Studio | `portal/foresight-scenario-studio` | `portals/foresight-scenario-studio/` | `tests/portals/foresight-scenario-studio/` |
| Pi Neural 4D Observatory | `portal/pi-neural-4d-observatory` | `portals/pi-neural-4d-observatory/` | `tests/portals/pi-neural-4d-observatory/` |
| PFO Agent Economy | `portal/pfo-agent-economy` | `portals/pfo-agent-economy/` | `tests/portals/pfo-agent-economy/` |
| Foresight Cyber Defense | `portal/foresight-cyber-defense` | `portals/foresight-cyber-defense/` | `tests/portals/foresight-cyber-defense/` |
| Hermes Hosting | `portal/hermes-hosting` | `portals/hermes-hosting/` | `tests/portals/hermes-hosting/` |
| Foresight Community | `portal/foresight-community` | `portals/foresight-community/` | `tests/portals/foresight-community/` |

## 2. How a portal update reaches the parent application

1. Work only on the portal's own `portal/<id>` branch.
2. Place implementation and configuration under its `portals/<id>/` module directory, and tests under `tests/portals/<id>/`.
3. A push runs the full Mainnet CI validation workflow against that exact branch SHA, including tests, lint, type-check, Next.js build and OpenNext Worker artifact verification. The root unit-test command is dependency-free `node --test`, which also discovers tests nested under each portal's `tests/portals/<id>/` path.
4. The portal export workflow validates branch ownership and changed-path boundaries, then creates or reopens a **draft pull request to `main`**. Further commits on the same branch update that PR.
5. The export workflow requests a Cloudflare Preview for the exact PR number and 64-character SHA-256 commit. The Preview workflow verifies that the PR is open, targets `main`, belongs to this repository and is still at the requested exact head.
6. A maintainer reviews the implementation and CI/Preview evidence, then merges the PR deliberately. There is no automatic merge. Portal integration PRs use the `feat(portal...)` title prefix and documentation-only PRs use the `docs` prefix; both make Vercel and both Cloudflare Mainnet deployment workflows skip automatic Production promotion. A separate protected `workflow_dispatch` is required to promote Production.

The draft PR is the export channel. Do not push portal code directly to `main`. If a change genuinely affects shared platform code, submit a separate architecture/core PR with its own review and tests.

## 3. Boundaries shared by all portals

- The parent application owns Pi authentication, the shared navigation and shell, Mainnet/Testnet selection, centrally verified Pi checkout, subscriptions, entitlements, platform policy and secret handling.
- Production remains Pi Mainnet. Testnet must be isolated with a separate Pi app registration, credentials, backend project and synthetic data; there is no cross-network data read or write.
- The existing 0.0001 Pi / 30-day manually renewed subscription remains unchanged. A proposed translation price or any new portal price is a separate, inactive product until independently specified, tested and approved.
- Pi is the settlement currency where Pi checkout is enabled. PFO/PFOs remain internal application points; no conversion, transfer, redemption, issuance or marketplace settlement is implied.
- Existing Mainnet payment receipts, entitlements, wallet/account history, RLS and migrations must not be rewritten as part of portal extraction.
- No module may introduce a paid dependency or paid API requirement. Prefer browser-native capabilities, local Hermes, existing free-tier sources, caching, budgets and deterministic fallbacks. Do not add a new vendor without proving a free-tier path and a graceful offline/degraded mode.

## 4. Repository extraction later

Once an independent remote repository is provisioned, move the module and its tests without changing the central platform contract. Preserve the source branch and PR history until the new repository has reproducible builds, tests, licence/provenance notices, environment templates and a reviewed integration adapter. A path-filtered history export can be produced from the relevant module and test directories; the extraction must not copy secrets, production environment files, live payment rows or Mainnet credentials.

The branch-first approach is deliberately reversible: each portal can remain a module in the monorepo or be extracted later without changing its product API, route identity or parent integration contract.

## 5. Current status

These branches begin as isolated workstream scaffolds. The existing application features listed in each `docs/portal-blueprints/*.md` file remain in their current source paths until each extraction is implemented and tested. A branch or manifest is not evidence that a full standalone portal is complete.

## 6. Verified source ownership

Eight workstreams map to source files that are present on the current `main` snapshot. Their exact paths are recorded in `config/portal-workstreams.json`, including the actual `components/observatory/` directory for the 4D renderer. The ninth workstream, Foresight Community, is explicitly marked `planned` with no claimed existing application source files; community chat, teams, translation entitlements and revenue sharing still require implementation and security review.
