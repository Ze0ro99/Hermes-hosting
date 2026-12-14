# Pi Mainnet and Stellar Protocol Compatibility

Last reviewed: 2026-12-06

## Current evidence and version boundaries

- Pi Network announced that Pi Mainnet completed its Protocol 28 upgrade on 2026-10-16. Pi's own announcement is the authoritative source for the Pi fork's activation state.
- Stellar's Bell Protocol 30 Mainnet vote completed on 2026-11-23. This is an upstream Stellar network fact; it does not, by itself, prove that the Pi fork activated the same protocol or every upstream CAP.
- Stellar Protocol 29 was released upstream on 2026-10-05. Its release notes include protocol and security changes; Pi adoption must be observed from Pi's own network, not inferred from upstream Stellar version numbers.
- The application currently reads Pi Horizon REST data for fee estimates. It does not include `@stellar/stellar-sdk`, decode raw ledger XDR, build Soroban transactions, or sign/submit Stellar transactions.

## Runtime observation

`GET /api/pi/network-readiness` reads the most recent ledger record from Pi Mainnet Horizon and returns its reported `protocol_version`, sequence, hash, close time, and base fee (when present).

The endpoint deliberately reports version milestones separately from application feature readiness. Observing a numeric version does not independently verify:
- that every upstream Stellar CAP has been adopted by the Pi fork;
- that the app is compatible with new ledger XDR or contract-address types;
- that a Soroban contract is deployed, audited, or usable;
- that a wallet has permission to sign or transfer funds.

The route is read-only. It does not create payments, sign transactions, deploy contracts, or change entitlements.

## Upgrade gates before enabling Soroban or wallet operations

Before adding a transaction builder or decoding raw ledger data:

1. Confirm Pi Mainnet's live Horizon protocol version and obtain Pi-specific confirmation for the relevant capabilities.
2. Upgrade to a current stable Stellar JavaScript SDK compatible with Protocol 30 (the Stellar Protocol 30 upgrade guide lists JavaScript SDK 17.4.0 / 16.4.1).
3. Regenerate/use the matching XDR definitions and add regression tests for ledger headers and transaction envelopes.
4. Where muxed contract addresses are relevant, parse and store the W-address variant separately from classic G-addresses; do not silently coerce W addresses into G addresses.
5. Simulate contract transactions against the intended Pi network, including Soroban resource fees, TTL/storage limits, auth entries, and failure cases.
6. Keep server-side signing, A2U payouts, and contract deployment disabled until the app has the required Pi Platform approval, wallet custody controls, audit, monitoring, and tested recovery procedures.

## Operational scope today

- Mainnet U2A subscription payments: enabled for the fixed one-time 30-day pass through the Pi Platform flow and server-side verified intent/entitlement ledger.
- Network-fee estimation: read-only quote based on Pi Mainnet Horizon; it is separate from the subscription price.
- A2U payouts, wallet signing/transfers, contract deployment, and x402 settlement: disabled.
- Agent catalog entries: draft-only; a template row is not a deployed contract or executable agent.

## References

- Pi Network, Pi Desktop 0.6.4 / Pi Mainnet Protocol 28 announcement (2026-10-22): https://minepi.com/blog/solohost-pi-desktop-0-6-4/
- Stellar Foundation, Bell Protocol 30 upgrade guide (updated 2026-11-23): https://stellar.org/blog/developers/bell-protocol-30-upgrade-guide
- Stellar Foundation, protocol upgrades overview: https://stellar.org/protocol-upgrades
- Stellar Core release notes: https://github.com/stellar/stellar-core/releases
