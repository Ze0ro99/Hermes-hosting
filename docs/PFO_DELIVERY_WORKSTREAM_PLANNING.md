# PFO delivery workstream planning

The project estimator can divide a Pioneer-proposed integer PFO planning budget among five delivery stages:

- Discovery and requirements — 20%
- Implementation — 35%
- Security and integration — 20%
- Testing and verification — 15%
- Documentation and handover — 10%

The allocation uses exact integer arithmetic and largest-remainder distribution, so stage allocations always sum to the entered integer budget. Fractional inputs are rounded; negative and unsafe-integer values are safely reduced to zero.

This is a local planning estimate only. It does not read wallet balances, convert PFO points to Pi or fiat, debit or reserve points, create marketplace rentals, submit a build, or invoke settlement RPCs. Financial estimates remain based only on user-supplied assumptions.
