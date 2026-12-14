---
name: foresight-contract-spec-review
description: Review smart-contract concepts as requirements, threat models, state machines and synthetic tests without generating or deploying executable contracts.
metadata:
  status: draft_workflow
  execution: local_only
  output: contract_specification
---

# Foresight Contract Specification Review

## Purpose

Turn a contract idea into a reviewable technical specification. This skill is deliberately limited to design review and synthetic test planning. It is not a compiler, auditor, deployer or wallet.

## Inputs

- Plain-language contract objective and intended participants.
- Target network and any official, versioned protocol specification supplied for review.
- Proposed assets, state transitions, roles, events and failure behavior.
- Applicable repository policy and existing contract interfaces, if supplied.

## Workflow

1. Record the objective, assumptions, user roles, asset boundaries and explicit non-goals.
2. Draw a state machine with valid transitions, preconditions, postconditions and terminal states.
3. Build an access-control matrix for owner, user, operator, administrator and unauthenticated caller. Use least privilege and explicit denial by default.
4. Specify accounting invariants, integer units, rounding, idempotency, replay protection, pause behavior and emergency recovery.
5. Analyse threats: authorization bypass, re-entrancy where relevant, arithmetic bounds, stale oracle data, replay, front-running, denial of service, upgrade authority, key loss and privacy leakage.
6. Enumerate failure cases and specify safe outcomes. A failed precondition must not partially update state or transfer an asset.
7. Write synthetic tests for every transition, role boundary, invariant and failure case. Distinguish unit tests from testnet integration tests and production verification.
8. Compare any supplied protocol assumptions with the supplied official versioned specification. Mark anything unverified as an assumption; never present community proposals as official protocol features.
9. Produce a reviewer checklist and unresolved-risk register. Require independent human security review before implementation.

## Outputs

A local document package:
- `SPEC.md`: scope, actors, requirements, state machine, invariants and assumptions.
- `ACCESS_CONTROL.md`: role/action matrix and explicit denies.
- `THREAT_MODEL.md`: threats, mitigations, residual risks and open questions.
- `TEST_PLAN.md`: synthetic unit and boundary tests.
- `STATUS.md`: `draft_not_deployed`, not audited, not approved, no chain action.

Do not output signing instructions or claim generated text is deployable bytecode.

## Safety

- Never generate, request or store wallet seed phrases, private keys, signing secrets or production credentials.
- Never sign, submit, deploy, upgrade, call, transfer or approve a real transaction.
- Never activate A2U, recurring charges, PFO settlement, marketplace settlement, x402 payments or reward issuance.
- Do not claim a contract is secure, audited, compliant, accepted or supported by Pi Core Team.
- Never treat a Canvas diagram, skill instruction or human-readable specification as an executable authorization.
- Use only synthetic test data; no real wallet balances or user payment records.

## Local execution boundary

The result is a design dossier in a local isolated workspace. Any later source implementation, compiler use, testnet deployment or audit must be a separate, explicitly reviewed development task. Production Mainnet deployment and wallet actions remain outside this skill.
