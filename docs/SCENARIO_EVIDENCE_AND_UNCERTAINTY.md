# Scenario evidence and uncertainty controls

## Purpose

The scenario engine reports normalized model weights for three analytical branches. These are not calibrated forecasts, event frequencies, market probabilities, or claims that a scenario will occur.

## Evidence eligibility

Only events explicitly classified as `documented` or `plausible` may influence scenario weights and the derivative resilience, disinformation-input, and weighted-impact values.

The engine excludes:
- `disputed` items where source evidence conflicts or is unresolved.
- `speculative` hypotheses and unverified claims.
- `symbolic` pattern interpretations and semiotic marker readings.
- Events with a missing or unknown epistemic classification.

Exclusion is fail-closed. A high source reliability grade cannot override a non-empirical epistemic tier. Excluded items are counted in `excludedNonEmpiricalEventCount`; eligible records are counted in `evidenceBackedEventCount`.

## Symbolic research

QAnon marker clusters, Sahara map interpretations, Economist-cover symbolism, Pi-phase harmonics, base-π entropy, and cross-map marker resonance remain exploratory or symbolic constructs. They may be displayed as separate research indicators with explicit caveats, but they are not independent incident observations and must not be used to create empirical event probability or causal conclusions.

## Interpretation

- `adaptation`, `fragmentation`, and `fragility` sum to 100 after normalization; they are model allocation weights.
- `isCalibrated` is always `false` in the current implementation.
- An empty eligible evidence set retains the neutral model baseline; symbolic or disputed-only inputs cannot push the model toward a risk branch.
- A zero-match external source response is not proof that an event did not occur.
- A high heuristic risk score is not an objectively measured incident likelihood.

## Limitations and future work

Statistical calibration would require a time-stamped historical dataset, explicit target definitions and forecast horizons, out-of-sample backtesting, base-rate comparisons, reliability diagrams or proper scoring rules, and independent review. Until those are available, the Observatory must label these outputs as heuristic model weights and must not call them calibrated probabilities.
