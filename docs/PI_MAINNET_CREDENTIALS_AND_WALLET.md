# Pi Mainnet session secret, API key, and receiving wallet

This document explains three separate values used by the Mainnet deployment. They are not interchangeable.

## 1. `PI_APP_SESSION_SECRET`

This is a server-only encryption key used by the application to seal and open the HTTP-only Pi app session cookie. The implementation uses AES-256-GCM and requires at least 32 characters.

- It is **not** the Pi App Wallet secret seed/passphrase.
- It is **not** the Pi Server API Key.
- It is **not** a Pioneer wallet credential or mined Pi balance.
- It must never be placed in browser code, a committed file, an issue, or a chat message.

The production Vercel project already has a Sensitive environment-variable entry named `PI_APP_SESSION_SECRET`. Vercel masks Sensitive values in its environment-variable API and dashboard views. The app does not need the operator to retrieve that value for normal Vercel deployments. The `/api/pi/feature-readiness` endpoint reports only whether the value is present and at least 32 characters; it never returns the value.

Do not rotate this value simply to copy it somewhere. Changing it invalidates existing encrypted Pi app session cookies, so users must authenticate again.

### Only when the optional Cloudflare backup is enabled

The backup is deployed on its own `workers.dev` hostname, separate from the Vercel production hostname. The Pi app and OAuth cookies are set without a `Domain` attribute, making them host-only: the browser does not send Vercel cookies to the Cloudflare hostname. Each hostname therefore has its own encrypted session-cookie boundary.

The Cloudflare bootstrap workflow generates a separate cryptographically random `PI_APP_SESSION_SECRET` on the first deployment and uploads it as an encrypted Worker secret. It does not copy, display, or rotate the existing Vercel secret, and it does not require a GitHub Actions secret with that name. For later versions the secret is intentionally omitted from the upload; Wrangler preserves Worker secrets not included in the secrets file. Users visiting the backup hostname will authenticate there independently.

This separation applies only while the backup remains on its distinct `workers.dev` hostname. A future migration that serves the same hostname/cookies from Cloudflare would need a deliberate session-key migration plan and owner approval; do not point the Pi Developer Portal to Cloudflare as part of this backup deployment.

## 2. `PINETWORK_API_KEY`

This is the Server API Key generated in the Pi Developer Portal for the registered app. The backend uses it to verify users and approve/complete U2A payments through the Pi Platform API. It is a server-only credential and must never be exposed to the frontend.

## 3. `PI_APP_WALLET_ADDRESS`

This is a **public receiving address**, not a secret. Use the receiving wallet address displayed for this registered Pi Mainnet app in the Pi Developer Portal after the approved U2A Incoming Multisig wallet has been connected to the app.

A Pioneer pays from their own Pi wallet through the Pi Browser payment flow; the resulting U2A payment is directed to the app's configured receiving wallet. It is separate from the Pioneer user's mined balance and is not the developer's wallet seed. Do not guess the address or substitute a wallet address that is not connected to this app.

The backend verifies that the payment destination returned by the Pi Platform API matches this configured address before completing the entitlement flow.

## Mainnet payment activation checklist

Keep these Production gates closed until the Developer Portal shows the exact U2A receiving wallet connected and approved, and the production address matches the payment destination:

- `PI_APP_WALLET_ADDRESS`: exact public receiving address from the registered app's Developer Portal configuration.
- `PI_MAINNET_PAYMENTS_APPROVED=true`: only after the approved Incoming Multisig wallet is connected to this app.
- `PI_PAYMENT_INTENT_LEDGER_READY=true` and `PI_ENTITLEMENT_LEDGER_ENABLED=true`: only after the server verifies the production ledger and idempotent entitlement flow.
- `PI_MAINNET_PAYMENTS_ENABLED=true`: only after a real Pi Browser Mainnet U2A test successfully completes the server-side approval and completion handshake.

The Pioneer signs the U2A payment in Pi Browser. The application server approves and completes the payment using its Server API Key, and grants an entitlement only after a successful completion response and destination/transaction verification. No A2U payout or developer-wallet signing is enabled by this U2A flow.

## Official Pi documentation

- [Register your app and obtain its Server API Key and app wallet](https://developers.minepi.com/docs/build-first-app/RegisterApp)
- [Launch on Pi Mainnet and apply for the Incoming Multisig wallet](https://developers.minepi.com/docs/build-first-app/Launch)
- [Pi Payments: U2A approval, Pioneer signing, and completion](https://developers.minepi.com/docs/accept-payment/Payments)
- [Pi Platform API: server-only payment endpoints](https://developers.minepi.com/docs/api-reference/Platform)
