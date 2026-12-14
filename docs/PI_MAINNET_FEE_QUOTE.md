# Pi Mainnet Fee Quote

Foresight Paths keeps the app-defined service price, the optional platform service fee, and the protocol network-fee estimate separate.

## Current Mainnet product boundary

- Production supports one server-verified Pioneer-to-App (U2A) Premium pass: **0.0001 Pi for 30 days**, paid once and renewed manually.
- This is an app-defined one-time payment, not a native recurring Pi Subscription contract.
- The fixed product amount is 1,000 stroops (0.0001 Pi) and is sent through the Pi SDK. The app does not add a Horizon estimate to that amount or pass an undocumented network-fee override to `Pi.createPayment`.
- Pi U2A approval and completion are performed through the Pi Platform API and a private, idempotent Supabase ledger. An entitlement is granted only after the server reads back and verifies the completed Mainnet payment.
- A2U payouts, app wallet transfers/signing, automatic recurring contract billing, x402 settlement, PFO top-ups/conversion and marketplace settlement are separate capabilities and remain disabled until their own release gates pass.

## Platform service fee

- Configured by the server-only `PLATFORM_FEE_BPS` environment variable.
- Calculated proportionally from the payment amount in integer stroops.
- Capped so the service fee cannot consume the entire amount; at least one stroop remains for the recipient.
- Defaults to zero when the variable is absent or invalid. The current Production setting is `0` basis points; no Foresight platform service fee is charged.

## Pi network-fee estimate

- Read from the public Pi Mainnet Horizon `/fee_stats` endpoint.
- Cached for 30 seconds and bounded by a 5-second request timeout.
- Uses the p95 charged fee when available; falls back to p50, then the current ledger base fee.
- Uses integer stroops and BigInt arithmetic; no floating-point calculation is used for fee values.
- The originally requested 0.00001 Pi (100 stroops) is **not the currently observed Mainnet base fee**. The production readiness endpoint read ledger `30128971` at `2026-12-06T17:29:29Z`, which reported `baseFeeStroops=100000` (0.01 Pi). Pi's [MiCA White Paper v1.1 (October 2025), Part F.2 (page 28)](https://minepi.com/wp-content/uploads/2025/11/MiCA-Whitepaper-Pi-1.pdf#page=28) also states a gas fee of 0.01 Pi per on-chain transaction. This is a dated observation, not a promise that fees never change; the checkout must continue to quote current Horizon fee statistics and defer to the Pi Wallet's final signing screen. The U2A `Pi.createPayment` payload exposes `amount`, `memo`, and `metadata`, with no documented network-fee override, so the app cannot force the user fee to 0.00001 Pi.
- Assumes one network operation per illustrative payment. It is a Horizon estimate, not a fee override or a guarantee of the final wallet cost.
- Does not include Soroban resource fees, storage rent, or contract-specific execution costs; those require live transaction simulation.
- The checkout panel displays this estimate separately from the fixed Premium price. The Pi Wallet remains authoritative for the transaction cost presented at signing.
- If Horizon is unavailable, the panel states that no current estimate is available rather than inventing a fee.

## Subscription previews

The subscription quote assumes one payment operation per illustrative billing period and multiplies the network-fee estimate by the selected number of periods. This is a planning illustration only; actual Soroban resource and storage costs may be higher and require contract simulation. It is not a subscription registration, payment authorization, recurring charge, or entitlement.

## Native Pi subscription support gate

Pi's published subscription implementation currently describes Testnet availability and states that its v1 contract is to be replaced before Mainnet. Foresight therefore keeps native Mainnet subscription-contract billing disabled until Pi publishes and enables the supported Mainnet contract: [Pi Developers — Subscription implementation](https://developers.minepi.com/docs/subscriptions/Implementation).


## Payment-intent fee snapshot

When the server approves a valid Mainnet U2A payment, it also attempts to store the current Pi Mainnet Horizon fee-statistics response against that already-approved payment intent. The first snapshot is immutable and records the base fee, available p50/p95 values, the estimate basis, Horizon ledger reference, and server quote timestamp. This is audit metadata only; it is not a payment debit, a network-fee override, or proof of the final wallet charge. If Horizon or the private snapshot RPC is unavailable, payment approval proceeds under the existing Pi Platform verification flow and the estimate is reported as unavailable/not recorded. Existing completed payment records and entitlements are not rewritten.
