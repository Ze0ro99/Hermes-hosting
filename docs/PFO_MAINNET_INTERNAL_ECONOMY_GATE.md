# PFO/PFOs Internal Economy — Mainnet Release Gate

## Currency naming and product boundary

The application's only economy-unit names are **PFO** (singular internal unit) and **PFOs** (plural internal units). There is no FPO symbol, no FPO blockchain asset, and no separate FPO token project. Do not create, advertise, issue, deploy, or link a token with code FPO.

PFO/PFOs are internal service-accounting units. They are not Pi, a Pi wallet balance, an independently transferable cryptocurrency, a stablecoin, an investment, or a guaranteed redeemable asset. A blockchain asset must not be created as a shortcut to implementing the internal economy.

## Verified backend state

The production Supabase project has wallet summaries, PFO ledger, creator-asset registry, marketplace listings, rental entitlements, and rental-processing RPCs installed. The last read-only audit recorded:
- 15 user wallet rows; zero positive PFO balances.
- Zero registered creator assets or explicit creator permissions.
- Zero published marketplace listings and active rentals.
- No live PFO credit/rental ledger entries.
- Wallet summary, listing-publish, and idempotent rental-processing RPCs exist.

These are backend primitives, not an activated economy. Do not manufacture balances, listings, receipts, or creator ownership to make the UI look live.

## Safe activation sequence

1. Bind wallet records to a server-verified Pi UID; never trust a client-supplied UID.
2. Credit PFOs only through a reviewed, auditable internal ledger event backed by an approved policy.
3. Require actual ownership evidence and explicit creator consent for the precise sale/rental/license scope.
4. Publish only reviewed capability manifests, PFO price, term, license scope, and creator/platform share.
5. Use an idempotent transaction to debit PFOs, accrue shares, grant entitlements, and prevent replay.
6. Test in Development with rollback-only fixtures; then run a small approved pilot with monitoring, expiry/refund policy, and manual review.
7. Reconcile ledger totals and use compensating entries; never rewrite ledger history.

## Not enabled

- PFO/PFOs top-up, transfer, redemption, cash-out, or reward issuance as a live economy.
- Pi-to-PFO conversion rate or Pi payment that credits PFOs.
- Production listings, rentals, balances, or entitlements created by this release.
- Automatic agent execution, contract deployment, or external actions on rental purchase.

The PFO planning calculator is only a local estimate; it does not read balances, reserve or debit units, create listings, or execute transactions.
