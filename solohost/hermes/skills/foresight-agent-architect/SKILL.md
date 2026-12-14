---
name: foresight-agent-architect
description: Design bounded Foresight agent blueprints with explicit permissions, resource limits, test cases and human approval gates.
metadata:
  status: draft_workflow
  execution: local_only
  output: draft_agent_specification
---

# Foresight Agent Architect

## Purpose

Design an auditable agent blueprint for local Hermes or the Foresight Agent Studio. The skill creates specifications only; it does not register, execute, schedule or deploy agents.

## Inputs

- User's objective, target audience and success criteria.
- Trigger, cadence and expected input data.
- Available local models and hardware/resource budget, if known.
- Foresight read-only data/tool catalogue and existing repository policy.
- Data retention and privacy requirements.

## Workflow

1. Define the agent's mission, non-goals, owner, users and measurable acceptance criteria.
2. Declare every input field, validation rule, maximum size, source and trust level.
3. Build a least-privilege capability matrix. List exact allowed read-only tools. Explicitly deny unspecified tools, shell execution, arbitrary network access, browser interaction, database writes, payment, wallet signing, reward issuance and contract deployment.
4. Define output schemas, provenance fields, rate and size limits, concurrency quotas, timeouts, retry limits, idempotency keys and cancellation behavior.
5. Specify the model policy: deterministic path first; optional local Pioneer model only; bounded context and output; graceful refusal/unavailable behavior. No paid API dependency or silent provider fallback.
6. Define human approval points for publication, persistence, data export or any action that could affect another user.
7. Create a threat model covering prompt injection, malicious files, data exfiltration, replay, owner confusion, excessive requests, stale evidence and model hallucination.
8. Write synthetic positive, negative, boundary, replay, unavailable-dependency and authorization tests. Include an explicit test proving denied capabilities cannot be invoked.
9. Add a kill switch, pause/disable behavior and audit record requirements. A failure must stop safely, not silently widen permissions.
10. Save the blueprint as local-only draft files. Do not add it to the live catalogue or runtime registry.

## Outputs

Create:
- `AGENT.md`: purpose, user, triggers, inputs, outputs, tools, data classification, model policy, quotas, failure behavior, audit events, privacy and human approval gates.
- `agent.json`: versioned schema containing `status: "draft"`, `execution_mode: "local_only"`, `allowed_tools` (explicit allowlist), `denied_capabilities`, `limits` and `approval_required: true`.
- `TEST_PLAN.md`: synthetic acceptance and denial tests.

All outputs must be marked `draft` and `local_only`. Do not describe a blueprint as a live agent, deployed worker, service entitlement or catalogue registration.

## Safety

- Do not use real user records or secrets in sample fixtures.
- Do not mount Supabase service-role credentials, Pi tokens, Vercel secrets or wallet keys in the Hermes workspace.
- Do not assume a Pi distributed-compute protocol exists unless the product has a verifiable current specification and the integration is separately reviewed.
- Do not turn a schedule into an autonomous action; scheduled jobs may only be proposed as a draft.
- Do not allow an agent to approve its own permissions, spend resources, publish content or invoke external actions.

## Local execution boundary

This skill outputs a draft specification under a local workspace such as `/workspace/foresight-agents/<slug>/`. It does not create a remote task, Supabase row, Vercel deployment, GitHub release, Pi transaction or smart contract. A human must review any later implementation as a separate change.
