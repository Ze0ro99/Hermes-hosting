# Actionable link analysis and PFO work planning

## Inspection boundary

The application link analyzer performs a bounded passive inspection of a public URL. It does not execute target code, authenticate to the target, prove source-code security, perform penetration testing, verify market demand, or establish Pi Developer Portal approval. Redirects, DNS resolution, response size, request time, authentication, and per-Pioneer quota remain server-controlled.

The /api/links/ideas endpoint first verifies the Pi session, active subscription entitlement, request quota, and bounded inspection report. It sends only selected public metadata to Gemini; it does not forward the full URL, query string, fetched HTML, access token, or private user data. When the Gemini key is unavailable or the provider returns an error, the endpoint returns the deterministic rule-based roadmap with model=deterministic-fallback and mode=deterministic_fallback. That fallback is not represented as AI output.

## From recommendation to implementation draft

Every priority fix contains a reason and ordered implementation steps. Product ideas describe the problem, benefit, priority, complexity, and proposed feature set. These are reviewable suggestions only: the analyzer does not create GitHub issues, deploy code, run agents, publish contracts, or change the inspected target.

## PFO budget

The plan estimator accepts user-supplied assumptions and a proposed integer PFO points budget. It divides that planning amount across five delivery stages using exact integer arithmetic and largest-remainder allocation:

- Discovery and requirements — 20%
- Implementation — 35%
- Security and integration — 20%
- Validation — 15%
- Documentation and handover — 10%

The allocated stages always sum to the entered budget, including large values within JavaScript's safe-integer range. PFO points are displayed as a planning estimate only. No wallet is read, no balance is debited or reserved, no Pi conversion is implied, and no work is launched. This planning tool is not connected to the marketplace rental ledger or settlement RPCs.

## Release and verification

- Keep the Gemini fallback distinct from AI-generated output.
- Keep the Pi identity, subscription entitlement, and request quota gates active for the endpoint.
- Preserve SSRF protections and never execute code from the inspected URL.
- Keep PFO budgeting separate from balances, grants, burns, and marketplace settlement.
- Re-run unit, lint, type-check, edge-function, and production-build checks before merging.
