# Pi Mainnet native payment-flow graph

The Pi Mainnet Observatory displays a bounded, interactive graph derived only from successfully indexed public Horizon payment operations.

## Data contract
- The source is `pi_chain_recent_activity`, read through `/api/pi/mainnet-activity`.
- The graph query is limited to the latest 150 successful native-asset payment operations.
- Each account node is backed by a recorded `from_account` or `to_account` value.
- Each directed edge represents a real sender-to-recipient pair found in the sample. The graph does not infer links between unrelated accounts.
- Repeated routes are aggregated with operation count, distinct transaction hashes, known Pi amount, latest ledger, and latest recorded time.
- The rendered graph is bounded to 20 accounts and 36 directed routes to keep the browser workload predictable.
- Selecting a route reveals its aggregate details and links to the latest corresponding public Pi Horizon transaction.

## Interpretation and safety
- This is a recent sample from the indexer, not the complete Pi Mainnet history or a complete account graph.
- Pi amounts are shown only when the indexed operation contains a valid amount.
- Moving particles are a visualization of indexed records; they are not a live transaction stream.
- The graph is read-only. It does not sign, submit, or initiate Pi transactions.
- The agent workbench remains user-triggered and read-only. Only Mainnet-enabled prototype/demo templates that require no external credentials are offered in the selector.
