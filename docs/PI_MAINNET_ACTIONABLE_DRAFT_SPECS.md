# Pi Mainnet network insight specifications

The Mainnet Observatory derives these drafts from its existing read-only Horizon/indexer inputs. A recommendation now includes the problem statement, expected output, required inputs, implementation outline, acceptance checks, required access scope, and the sampling boundary.

## Current draft specifications

- **Pi Ledger Velocity Monitor Agent:** computes timestamped operation/payment rates from the existing 15-minute, 1-hour and 24-hour aggregate windows, labels unavailable baselines, and produces human-reviewed digest/alert drafts.
- **Soroban Evidence Snapshot Registry:** describes a hash-only evidence-anchor contract. It requires a privacy review, publisher authorization, reproducible build, threat model and separate testnet/security approvals before any deployment.
- **Claimable Balance Lifecycle Monitor Agent:** appears only when claimable-balance operations occur in the recent sample. It counts observed create/claim operations; it does not claim, cancel or infer ownership of a balance.
- **Soroban Activity Auditor Agent:** appears only when contract operations occur in the recent sample. It outlines read-only invocation and available event evidence review; it does not invoke contracts.

All recommendations remain `draft_only`. Counts and families come from the supplied rolling/sample records, not full historical coverage. Account addresses are not exposed in the recommendation objects. The Observatory does not sign, submit or invoke transactions, deploy contracts, execute agents, or grant wallet access.