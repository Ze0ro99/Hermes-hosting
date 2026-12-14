# PiNet and Pi Sign-in Portal Configuration — Mainnet

Project: **Foresight Paths Observatory — Mainnet**  
Repository: `Ze0ro99/Foresight-Paths-M`  
Pi app: the separately registered **Pi Network (Mainnet)** application owned by the project developer.

This document intentionally contains no Testnet OAuth client ID, Testnet redirect URI, Server API Key, app-wallet secret seed, or validation-key value. Do not copy those values from the Testnet application.

## Mainnet app identity and domain

The Vercel project currently lists `foresight-paths-mainnet-ze0ro99s-projects.vercel.app` and a branch deployment alias. This confirms the names are present in the project's domain metadata; it does **not** prove Pi Developer Portal registration, successful HTTPS serving, or a READY deployment. Project metadata currently reports `live: false`, and the latest Git-source deployment failed during repository cloning.

1. In Pi Developer Portal, select the separately registered Mainnet app and confirm its network is exactly **Pi Network**.
2. Confirm the intended production origin with the owner and Vercel project settings. Do not register a deployment-specific preview alias as the long-term production URL.
3. Register that exact HTTPS origin in the Mainnet Pi app configuration.
4. Set the exact Mainnet validation key in Vercel as server-only `PI_APP_VALIDATION_KEY`. The application serves it as plain text at `/validation-key.txt` only when the configured value is present.
5. After a READY deployment exists, confirm the file returns the exact expected bytes and no redirect, authentication wall, or HTML wrapper.
6. Never use the Testnet validation key, OAuth client ID, redirect URI, or app URL.

## PiNet

- **Fullscreen supported:** Select **Yes** only after responsive behavior has been checked at phone, tablet, and desktop widths, including no horizontal overflow and usable navigation/forms. This has not yet been verified against a READY Mainnet deployment.
- **Metadata Support Type:** Financial operations are disabled. Do not claim a payment metadata workflow. Select only an option that accurately matches the live app and the current portal choices.
- **PiNet eligibility:** Confirm current official PiNet requirements and listing eligibility directly in the Developer Portal before requesting a PiNet subdomain.

## Mainnet app wallet

- Pi's Mainnet launch guide instructs the app owner to generate an **App Wallet Keypair** and complete the **Connect App Wallet** step in the Mainnet Developer Portal.
- Complete this only within the official Pi Developer Portal. Never paste the app-wallet seed/passphrase/private key into chat, GitHub, browser-side environment variables, README files, or AI-agent prompts.
- The current release is identity-only: payment flows and wallet signing are disabled, and the application code does not load the private wallet seed.
- Apply for and obtain Incoming Multisig approval before enabling any U2A payment flow. A2U additionally requires separate Outgoing Wallet eligibility/approval where the current Pi policy requires it.

## Pi Sign-in and optional OAuth

- The primary sign-in path uses Pi SDK v2, initializes with `sandbox: false`, and requests only the `username` scope.
- The backend verifies the user access token with Pi's official Platform API `GET /v2/me` and trusts only the returned identity.
- The server encrypts the app session and issues a Secure, HttpOnly cookie with the configured same-site policy.
- Pi Browser native SDK sign-in does **not** require an OAuth Client ID.
- The optional external-browser Pi Sign-in path requires the Client ID and exact redirect URI from the same Mainnet app registration, configured as `NEXT_PUBLIC_PI_OAUTH_CLIENT_ID` and `NEXT_PUBLIC_PI_OAUTH_REDIRECT_URI`.
- Pi currently documents the OAuth implicit flow as the only supported OAuth flow: the client ID is public, and there is no client secret, authorization-code exchange, or PKCE setup for this flow. Do not request or invent a client secret.
- Never reuse Testnet OAuth data or place a Pi Server API Key or private signing key in frontend configuration.

## Verification before portal submission

- [ ] Confirm the production origin and registered Mainnet app are the same.
- [ ] Obtain a READY deployment for the exact reviewed GitHub head.
- [ ] Verify `/validation-key.txt` returns the exact Mainnet validation key as plain text.
- [ ] Test native Pi Browser sign-in on the registered Mainnet app.
- [ ] Test responsive layout and fullscreen behavior on mobile, tablet, and desktop.
- [ ] Confirm that no Testnet endpoint, credential, payment ledger, or validation material is loaded.
- [ ] Keep payment metadata and paid-feature claims disabled until a separately approved and tested financial implementation exists.

## Official references

- Pi Developer documentation: https://developers.minepi.com/docs/
- Pi Sign-in and OAuth implicit flow: https://developers.minepi.com/docs/use-native-features/PiSignIn
- PiNet: https://developers.minepi.com/docs/build-first-app/PiNet
- Mainnet launch: https://developers.minepi.com/docs/build-first-app/Launch
