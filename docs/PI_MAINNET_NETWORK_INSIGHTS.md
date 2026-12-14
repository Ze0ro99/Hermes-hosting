# Pi Mainnet network insight calculations

The Observatory derives additional read-only indicators from the existing indexed response:

- operation, payment, and native-payment-volume pace per minute for the 15m, 1h, and 24h aggregate windows;
- 15m operation pace compared with the 1h rolling average (the windows overlap, so this is a pace comparison, not an independent acceleration measurement);
- observed operation-family mix from the recent operation sample;
- unique sender, receiver, and combined node counts from the recent flow sample;
- evidence-linked agent and contract work suggestions, all marked draft-only.

**Coverage boundary:** aggregate velocity comes from the indexed rolling windows. Operation-family counts use only the recent operations returned by the API; node counts use only the recent flow sample. They are not full-network totals, protocol-layer discovery, a complete historical archive, or proof of network-wide concentration. Account identifiers are excluded from the generated aggregate report.

Suggested agent work remains advisory. The Soroban Evidence Snapshot Registry is only a draft specification; it cannot read Horizon directly without an approved oracle architecture. No wallet signing, transaction submission, contract deployment, or autonomous agent execution is enabled.
