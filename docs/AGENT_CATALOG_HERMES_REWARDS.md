# Generated Agent Catalogue and Hermes Rewards

## Draft catalogue

The catalogue contains 30,000 blueprints: 10,000 AI-agent blueprints, 10,000 smart-contract agent blueprints, and 10,000 Soroban contract drafts. These are reusable **draft templates**, not 30,000 independent live agents or deployed contracts. Testnet and Mainnet execution remain disabled by default. Contract drafts require source review, compilation, tests, security audit, and network-specific approval before deployment.

## Proportional Hermes compute rewards

The proposed reward design credits internal PFOs in proportion to independently attested work:
- 1 PFO point per independently verified compute unit.
- A `task_progress` receipt may represent a partial amount of work; each uniquely identified work segment earns only the units independently attested for that segment. A later completion receipt must identify a non-overlapping segment, so the same work cannot be rewarded twice. A partial receipt can never set the completed-task flag.
- Per device limits remain 50 receipts and 1,000 compute units per calendar day.
- Heartbeats are not rewardable.
- A free three-month subscription entitlement is granted after 100 independently verified completed tasks.
- Only unique task references flagged as completed by a trusted external attestor count toward the subscription threshold. Multiple progress receipts for one task do not increase the completed-task count.
- Every award writes a positive `pfos_delta` row to `pi_economy_ledger` using the immutable receipt UUID as its idempotency key, before the wallet balance is credited. The Hermes reward row, economy ledger row, wallet balance, and any subscription entitlement settle in one database transaction.

These are conservative initial defaults in the disabled policy row, not a declaration that Hermes rewards are live. The policy remains `program_enabled=false`, with no approver or approval timestamp. The Edge Function exposes authenticated progress status but does not itself attest actual hardware work.

## External verification is mandatory

A registered device's Ed25519 signature and payload digest prove the origin/integrity of a receipt; they do not independently prove CPU/GPU execution or consumed compute. Therefore:
- No PFO award is issued from a device signature alone.
- The settlement RPC requires a separate verified record in `hermes_runtime_attestations`.
- The attestation must not claim more compute units than the receipt.
- Every rewarded progress/completion receipt must carry a unique provider work-segment reference and a task reference. A database uniqueness index prevents one provider work segment from being awarded twice.
- The 100-task threshold counts distinct, externally verified completed task references, not the number of receipts.
- The provider integration, its trust root, anti-replay checks, attestation digest binding, and operational monitoring must be reviewed before approving the policy.
- Until a trusted provider is connected and verified in production, receipt state stays pending and PFO awarded remains zero.

The policy values (1 PFO/unit, daily caps 50/1,000, and 100 completed tasks for three months) can be reviewed and amended by the project owner. Enabling the programme requires an explicit approval identity and timestamp; the migration intentionally does not enable it.

## Reward symbol clarification

Hermes' proposed internal reward unit is **PFOs** (PFO point / PFO points). PFOs are application utility points, not Pi cryptocurrency, a Stellar token, a cash balance, or a guaranteed redeemable asset. The programme issues no external asset or on-chain token and does not implement Pi payments, token minting, transfers, or withdrawals. Completing 100 independently verified tasks may grant an application subscription entitlement for three months only after the reward programme is approved and enabled; it does not issue Pi or guarantee monetary value.

## User progress view

The Agent Operations Workbench includes a Hermes panel showing:
- Receipt count.
- Independently verified completed tasks.
- PFO awards actually settled.
- Remaining verified tasks to the free three-month subscription.
- Current programme status and daily caps.

The panel does not allow users to self-certify work or bypass the independent verifier. An unavailable status endpoint is shown as unavailable, not as a successful reward.

## Hermes local package and MCP boundary

The SoloHost Hermes package can use Foresight's read-only MCP interface for public news, hazards, risks, scenarios, sources, and draft catalogue metadata. It does not have Supabase service-role access or payment credentials. Local Hermes-generated agent and contract files remain drafts until independently reviewed and accepted through the platform.

## Production release gates

Do not enable Hermes awards until a trusted external attestation provider is connected, verified tasks and units can be reconciled, replay/forgery tests pass, rate limits are observed, and the owner records an explicit approval. Do not enable Pi checkout, external token issuance, or withdrawals through Hermes. The migration must be reviewed, merged, and applied before the new progress panel can return production status.
