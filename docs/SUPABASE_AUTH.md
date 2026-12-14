# Supabase Auth and Protected Routes

## Scope

This integration introduces a separate, cookie-based Supabase Auth flow for the private account area.

- `/auth/login` sends a one-time email link to an existing Supabase Auth user.
- `/auth/callback` exchanges the PKCE code and stores the session through the Supabase SSR cookie adapter.
- `/auth/signout` signs out the current browser session and checks the request Origin.
- `/account` is protected by the middleware and verifies the current user again on the server.

Only `/account` and its descendants are protected in this first release. The public homepage, Pi Browser workspace, Pi SDK sign-in, public read-only APIs, portals, and existing Pi identity/payment code are not placed behind this login gate.

## Security model

- Uses the public Supabase publishable key with `@supabase/ssr`; the browser never receives a secret/service-role key.
- Server-rendered private content is marked `private, no-store`.
- Middleware calls `auth.getUser()` to validate the session with Supabase; the account page validates again before rendering.
- Email login uses PKCE and redirects only to a same-site path under `/account`. External and scheme-relative redirect destinations are rejected.
- `shouldCreateUser: false` means this UI does not create accounts. Add authorized users through the Supabase Auth dashboard or a separate reviewed invitation flow.
- No database table or migration is needed for this initial Auth-only flow. Do not store private account data in a public table without an RLS policy.
- Pi wallet passphrases, Pi payment state, subscription entitlements, transaction ledgers, service-role keys, and other secrets are outside this integration.

## Existing deployment configuration

The Mainnet Vercel project already contains the public variables used by this integration:

- `NEXT_PUBLIC_SUPABASE_URL`
- `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`

The runtime reads only those public values for Auth. `SUPABASE_SECRET_KEY` is intentionally not used by the browser or the SSR Auth client.

## Required Supabase Dashboard configuration

The connected Supabase database and Edge Function access are available, but the current deployment connector does not expose the Supabase Auth provider, URL allow-list, or SMTP configuration. A project owner must verify the following in the Supabase Dashboard and complete an actual email-link test before relying on the email login flow:

1. Open **Authentication → URL Configuration**.
2. Set the Site URL to `https://foresight-paths-mainnet.vercel.app`.
3. Add the exact production redirect URL `https://foresight-paths-mainnet.vercel.app/auth/callback`.
4. Enable the Email provider and Magic Link sign-in.
5. Keep public sign-ups disabled unless the owner deliberately wants self-registration; the app currently sends links only for existing users.
6. Ensure the email template redirects through the supplied `emailRedirectTo` value so the PKCE callback reaches `/auth/callback`.
7. Configure a trusted SMTP sender and an appropriate OTP expiry/rate limit before inviting real users.

For Preview testing, add the exact preview callback URL for the selected deployment in Supabase's redirect allow list. Avoid broad wildcard redirect rules unless the owner has reviewed the security trade-off.

## Validation and release

Run:

```bash
npm ci --no-audit --no-fund
npm run lint
npm test
npx tsc --noEmit
npm run build
```

Test in a Vercel Preview deployment and in Pi Browser before merging. Confirm that the public homepage and Pi SDK flow remain usable without login, that `/account` redirects when signed out, that a valid email link returns to `/account`, and that logout clears the local session.

This change does not run a database migration, enable any Pi payment flag, or replace Pi Browser authentication. Pi sign-in remains separate and the public Pi Browser workspace stays available without email login. This change should not be considered a verified email-login release until the owner confirms Email/Magic Link, Site URL, redirect allow-list, trusted SMTP sender, and a real same-browser sign-in/logout test.
