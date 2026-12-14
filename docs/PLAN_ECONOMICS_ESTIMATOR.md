# Plan economics estimator

The Link Analyzer's AI roadmap now has a local scenario estimator for one-time build cost, monthly operating cost, expected monthly revenue, planning horizon, and the user's own revenue-confidence assumption.

The estimator reports total cost, gross revenue, risk-adjusted revenue, expected net profit/loss, break-even monthly revenue, and ROI. All monetary inputs must use the same user-selected unit; the tool does not fetch market prices or perform foreign-exchange conversion.

The PFO field is a proposed internal points budget only. It is deliberately not converted to money, checked against a wallet, charged, reserved, or used to launch a build. A production PFO build flow requires an approved pricing schedule, a funded wallet, and an explicit confirmation/ledger workflow.
