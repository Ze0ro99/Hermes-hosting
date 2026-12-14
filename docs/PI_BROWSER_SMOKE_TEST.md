# Pi Browser Smoke Test — Release Candidate

Use only the exact production domain or a verified READY preview. Do not test payment with real Pi until approved.

## Public app
- [ ] Open `https://foresight-paths-mainnet.vercel.app/` in Pi Browser without logging into Supabase.
- [ ] Workspace loads, no blank screen, hydration crash, or CSP script error.
- [ ] Map canvas and event/scenario drawer work.
- [ ] Language preference persists across reload.
- [ ] Pi SDK loads from the official URL.
- [ ] Pi sign-in prompt works and requests only `username`.
- [ ] Server verifies token and displays authenticated username.
- [ ] Logout clears the session.
- [ ] JSON and CSV export work; partial source coverage is clearly disclosed.
- [ ] News, global-sense, intelligence overview, health, and validation-key endpoints return expected status.

## Restricted account area
- [ ] Anonymous `/account` redirects to `/auth/login` without affecting public home.
- [ ] Existing Supabase Auth user can receive magic link and complete PKCE callback.
- [ ] Authenticated account route validates user server-side and sends private no-store headers.
- [ ] Logout clears local Supabase session.
- [ ] No public signup or unintended open redirect.

## Payments (only after owner approval and payment release gates)
- [ ] Verify plan and amount/recipient before Pi SDK confirmation.
- [ ] Verify SDK callback, server approval, user submission, server completion, and read-back.
- [ ] Confirm only a fully verified payment grants entitlement.
- [ ] Duplicate callbacks/payment ID/txid cannot grant twice.
- [ ] Failed ledger activation is recoverable/reconciled without charging again.
- [ ] Mainnet identity/network/destination/memo/metadata/amount checks all enforced.
- [ ] Never expose server Pi API key, wallet secret, session token, or Supabase service key.


## Current production automated status — 2026-12-05

The last promoted Production deployment is `dpl_7GyiR1TyR9TrJW5dPkeqPL9Sjmu5` for commit `760eec6...`. Automated smoke tests returned HTTP 200 for the public homepage, privacy page, health, news, intelligence overview, global-sense, validation key, Pi verify, and feature-readiness routes. The signed-out subscriptions status endpoint correctly returns HTTP 401 with `status=signed_out`. The feature-readiness endpoint confirms the Pi session secret is usable and both subscription/creator-rights schemas are reachable. These HTTP checks do not prove Pi Browser UI, live identity authentication, or payment behavior; complete the manual checklist before opening financial operations.
