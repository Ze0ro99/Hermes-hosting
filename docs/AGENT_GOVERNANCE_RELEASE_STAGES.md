# Governance decision and release stages

## Voting contract

Proposal votes are submitted only after the Edge Function verifies the Pi access token and derives the Pioneer UID. The database RPC locks the proposal row, permits one vote per Pioneer, and requires at least four distinct voters. A strict majority changes the proposal status to approved or rejected. A tie remains open. Vote handling is atomic and serialized.

## Re-proposal

A rejected proposal is not reopened or edited in place. The interface offers a revised submission prefilled with the earlier title and summary plus the original proposal ID. The submitter must edit and submit it as a new proposal. The original proposal and its vote history remain unchanged. This preserves an auditable record and gives the revised scope a fresh ballot.

## Approval is not execution

Majority approval sets a decision status only. The execution state remains `not_executed`. The interface shows four subsequent manual release gates:

1. Proposal owner confirms scope, ownership, permissions and acceptance criteria.
2. Independent security review records a threat model, permission boundaries and data-handling review.
3. Isolated staging validation records tests, rollback conditions and evidence.
4. The owner gives separate release approval; the actual deployment, payment or contract call remains behind its own production authorization and safety controls.

The interface does not invoke an agent, compile or deploy a contract, create a payment, grant an entitlement, or change a wallet when a proposal is approved. The checklist is guidance, not an executed workflow or a persisted approval record.

## Future execution requirements

Any future staged execution system must add persisted stage evidence, role-based approval authority, independent reviewers, replay protection, immutable audit events, idempotent execution, explicit rollback/compensation, and per-capability production gates. It must be separately reviewed and tested before any privileged action is enabled.