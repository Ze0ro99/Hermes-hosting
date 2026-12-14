# Agent proposal governance gate

Votes are submitted only after Pi identity verification by the existing Agent Workbench Edge Function. A database RPC serializes voting on each proposal row, records one vote per distinct Pioneer UID, and tallies in the same transaction.

Decision policy:
- At least four distinct, authenticated Pioneers must vote. This quorum permits a 2–2 tie to remain open for additional votes.
- A strict majority of votes cast marks the proposal approved or rejected.
- Below three votes, the proposal stays open.
- A tie stays open for additional votes; the owner may submit a later proposal as a new round.
- An approved proposal remains advisory: execution_state is always not_executed in this workflow.

This gate does not deploy contracts, execute agents, change subscriptions, spend PFOs, request Pi payments, transfer funds, or execute arbitrary code. Any future execution path requires a separate owner-approved policy, review, staging, and execution gate.
