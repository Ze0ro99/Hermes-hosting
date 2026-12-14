# Pi Network Compatibility and Product Policy Matrix

**Review date:** 13 December 2026. This is an engineering control matrix, not legal advice or a statement of Pi Core Team approval, app listing approval, or permission to issue tokens.

## 1. Required Pi platform controls

| Area | Product rule | Engineering gate |
|---|---|---|
| App identity | Use Pi authentication for Pioneer sign-in | Server verifies the access token with the official Pi Platform API; browser identity fields are not trusted |
| App network | Separate Testnet and Mainnet registrations | Each registration stays on its selected network; isolated deployments, credentials, wallet config and data |
| Payments | Pi-only settlement for Pi App transactions | Use Pi SDK U2A; backend approves, completes and reads payment back before delivery |
| Server credentials | Keep Pi Server API key server-only | Never embed in browser code, client env vars, prompts, logs or Git |
| Ads | Pi Developer Ad Network monetization requires application approval | Apply in the Developer Portal; do not claim ad revenue before approval; verify rewarded-ad IDs server-side before crediting rewards |
| Chat rooms | Public Pi chat rooms require ecosystem-listing eligibility and active moderation | Maintain reporting, moderation and anti-spam controls; apply Pi Terms and Developer Terms; prohibit wallet passphrases and unnecessary PII |
| Data minimization | Collect only data needed for product functionality | Data inventory, retention, deletion/export process and RLS for user-owned data |
| Branding and navigation | Avoid misleading Pi branding and unnecessary external redirects | Use Foresight identity; route users inside Pi Browser where possible; external links require an essential use case |

## 2. Pi-specific checkout invariants

The official Platform API uses:
- user access tokens for user-scoped identity verification;
- a server API key for server-only operations;
- server-side approval and completion for U2A payments;
- server-side status verification for rewarded ads.

Therefore:
- a UI success callback is not a receipt;
- a client-supplied UID is not proof of identity;
- a payment is not complete until the platform API confirms it;
- an entitlement is not granted until the completed payment has been validated against the intended user, network, amount, destination and product metadata;
- retries must be idempotent;
- never accept or request a Pioneer passphrase, wallet seed or private key.

## 3. PFO / PFOs policy separation

- Pi is the native payment unit where a valid approved Pi payment is used.
- PFOs remain internal application points under the current repository accounting policy unless a separate approved token implementation exists.
- PFO/PFOs internal application points are not Pi and must not be presented as a tradable on-chain asset.
- Do not display an implicit exchange value, promise redemption, or treat the internal accounting ratio as a live Pi market price.
- Reward, rental and sales flows remain off until funding, owner consent, idempotency, reconciliation, refund/cancellation and release controls are approved.
- Existing balances and completed payment/entitlement history are immutable; resolve errors with compensating ledger entries.

## 4. Ads policy

Pi's current developer documentation describes interstitial and rewarded ad types; the loading banner setting is controlled in the Developer Portal. Monetization requires the app to be approved by the Pi Core Team. For rewarded ads, the `adId` must be checked using the Platform API and a reward is granted only when the server reports the rewarded state as granted.

Do not build a custom tracking/targeting system that collects unnecessary user data. Ad availability can depend on Pi Browser version and native feature support. Ads must not block critical user workflows or disguise themselves as system controls.

## 5. Community and chat

The Community service must ship with:
- public reporting and moderator tools;
- spam/flooding/scam controls;
- user block/mute and appeal paths;
- privacy controls and data minimization;
- no passphrases/private keys, doxxing or unnecessary personal data;
- clear separation between public rooms, private messages, team workspaces and commercial messages;
- translation labels that retain the original content and expose machine-translation uncertainty.

Opening a Pi-native public chat room is a separate Developer Portal eligibility action; it is not automatically granted by adding an in-app chat.

## 6. User-facing legal material

Keep these pages available from the main application shell:
- Whitepaper / technical and economic overview, with current capabilities, roadmap and limitations clearly separated.
- Terms of Use and acceptable-use policy.
- Privacy Policy and data-retention/deletion notice.
- Community Rules and moderation/appeal policy.
- Intellectual Property and Creator Rights policy: ownership, licenses, commercial use, derivative rights, removal and dispute handling.
- Agent/Contract Hosting Terms: user responsibility, capability scope, isolation, metering, incident response and revocation.
- Marketplace terms, internal PFOs unit disclosure, refund/cancellation and reward eligibility.
- Risk/forecast disclaimer distinguishing verified observations, model estimates and speculative scenarios.

Do not state that a policy is "Pi-approved" unless the owner has a corresponding written approval. Reference the official Pi Developer Terms and current Pi documentation; do not copy the Pi trademarks or impersonate Pi Network.

## 7. Blocking release conditions

A portal cannot move to Mainnet when any of the following is true:
- it accepts an unverified identity or shares credentials across Testnet/Mainnet;
- it can edit or grant a subscription without a completed payment read-back;
- it writes directly to another service's ledger;
- it can expose secret keys, wallet seeds, private messages or private transaction details;
- it labels addresses as banned/mining-origin without authoritative evidence;
- it calls a periodic cache "real time" without measured freshness evidence;
- it represents heuristic scenario weights as calibrated probabilities;
- it deploys a contract or runs an external action without owner consent, test evidence and independent review;
- it credits a PFOs reward without an audited policy and funded source.

## Official references

- Pi Developer Platform registration: https://developers.minepi.com/docs/build-first-app/RegisterApp
- Pi Mainnet listing requirements: https://developers.minepi.com/docs/build-first-app/MainnetListing
- Pi Platform API: https://developers.minepi.com/docs/api-reference/PlatformAPI
- U2A payments: https://developers.minepi.com/docs/accept-payment/Payments
- Pi Ads: https://developers.minepi.com/docs/setup-ads/Ads
- Pi community chat rooms: https://developers.minepi.com/docs/use-native-features/ChatRooms
- Pi SDK reference and Developer Terms entry point: https://developers.minepi.com/docs/api-reference/SdkReference
