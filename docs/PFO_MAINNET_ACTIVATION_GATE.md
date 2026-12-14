# PFO Wallet and Agent Rental Mainnet Activation Gate

## Verified Production state (2026-12-08)

The production Supabase project has the wallet, PFO ledger, creator-asset registry, marketplace listing, rental-entitlement, and rental-processing RPCs installed. The following read-only checks were performed:

- user_wallets: 15 rows; **0 wallets with a positive PFO balance**.
- creator_asset_ownership: 0 registered creator assets.
- creator_asset_permissions: 0 explicit creator permissions.
- agent_marketplace_listings: 0 published listings.
- agent_marketplace_rental_entitlements: 0 active rentals.
- pi_economy_ledger: no live PFO credit/rental ledger entries.
- The wallet summary, listing-publish, and idempotent rental-processing RPCs exist.

This means the backend mechanics are installed, but there is no real marketplace inventory or funded PFO wallet available to transact. Do not create artificial balances or test listings in Production to make the interface appear active.

## Safe activation path

1. **Pi-authenticated wallet**: use the verified Pi UID from the server-side Pi /v2/me flow; never accept a client-supplied owner UID as proof. Keep the initial balance at zero until a legitimate ledger credit exists.
2. **Creator ownership**: register the real agent or intellectual-property fingerprint with its actual owner. No synthetic ownership assertion or copied asset should be accepted.
3. **Permission scope**: require explicit owner consent for the exact capability (rental, commercial derivative, transfer, etc.) and record the consent version and audit trail.
4. **Listing review**: publish only a reviewed, read-only capability manifest, agreed PFO price, billing period, license scope, and creator/platform share. The listing must be tied to the owner-verified asset.
5. **Funding**: add PFO only through an approved, auditable reward, transfer, or owner-approved credit workflow. Do not use a fiat/Pi conversion rate unless a separate authoritative pricing policy exists.
6. **Rental transaction**: use the existing idempotent RPC and ledger transaction to debit the renter, accrue creator/platform shares, grant an entitlement, and prevent duplicate charges.
7. **Run a limited pilot**: first use a synthetic rollback-only test in Development; then use real creator consent, a small approved PFO budget, a clear refund/expiry policy, monitoring, and manual owner review before expanding.
8. **Reconciliation and rollback**: verify ledger totals, entitlement counts, creator accrual, failed-payment handling, and idempotent retries. Never delete or rewrite ledger history to repair a mismatch; use an auditable compensating entry.

## Not enabled by this release

- PFO wallet top-up/redemption or automatic issuance.
- Any production listing, rental, payment, or entitlement created by this release.
- Automatic agent execution, contract deployment, or external actions on rental purchase.
- Fiat/Pi pricing conversion for PFO.

The workspace PFO calculators are planning tools only; they do not read balances, reserve points, or execute a build.
