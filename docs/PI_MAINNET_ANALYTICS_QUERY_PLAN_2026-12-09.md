# Pi Mainnet analytics query-plan review — 9 December 2026

## Production evidence

The Mainnet Postgres log window 2026-12-08 17:35 UTC through 2026-12-09 17:35 UTC contained 1,267 `canceling statement due to statement timeout` events. Classified query groups:

- `pi_chain_network_overview`: 344
- `pi_chain_activity_windows`: 297
- `generate_pi_mainnet_draft_proposals`: 145
- `pi_chain_recent_activity`: 130
- `pi_chain_indexer_status`: 21
- Other / unclassified: 330

The live project had approximately 326,741 operations and 216,969 transactions at inspection time. Existing created-at indexes were present, but plans still showed repeated scans.

## Planner-only comparison

These plans were captured with `EXPLAIN` (without `ANALYZE`); no analytics query was executed for benchmarking and no data/schema was modified during the review.

| View | Existing estimated total cost | Candidate estimated total cost | Estimated change |
| --- | ---: | ---: | ---: |
| `pi_chain_network_overview` | 28,595.24 | 18,950.91 | about -33.7% |
| `pi_chain_activity_windows` | 42,837.78 | 33,553.51 | about -21.7% |

### What changed

- The network overview now restricts its operation aggregate to successful operations from the last 24 hours.
- The all-time latest-activity timestamp is isolated as `ORDER BY created_at DESC LIMIT 1`, allowing an index-backed top-one lookup rather than forcing the aggregate to scan the entire operations table.
- The activity windows now materialize the successful 24-hour operation slice once and reuse it for the metrics, sender, and receiver aggregates. The original plan performed three separate index scans of the base operations table.

## Limits and release gate

These are optimizer cost estimates, not observed latency. They do not prove that production statement timeouts are solved. Exact output equivalence still needs to be tested against the live dataset using a controlled, non-disruptive validation. After a separately reviewed migration is applied, monitor Postgres 57014 events, PostgREST 5xx rates, and the freshness of the indexer sources.

The migration preserves `SECURITY INVOKER` on both views, returns the same window keys and fields, and does not modify operation, transaction, wallet, payment, entitlement, or indexer data. Do not apply it to Production solely because CI passes.
