# Temporal Observatory indicators — implementation note

The selected map panel now follows the same selected record shown by the full-screen map and Command Center. Related records can be opened directly from the focused analytics panel, which updates the map selection. The related list includes explicit parent/child event links and nearby source records; geographic proximity is context only and is not treated as causation.

For an event selection, the escalation composite uses only source-supported fragility, disinformation and impact inputs. At least two dimensions are required; a weighted coverage percentage is shown, and unavailable dimensions are never imputed. Source-signal severity remains separate from event-model inputs. Forecasts and symbolic markers are not promoted into observed severity scores.

Temporal indicators compare only records with the same timestamp basis (event occurrence, publisher publication, workspace timestamp, source observation, or ingestion fetch). This avoids mixing publication and observation time. The panel shows record age, previous and current hourly counts, the last 15-minute count, the preceding 45-minute baseline, short-window pace change, and source-supplied `marketImpactBps` when present. Future-dated records are excluded from velocity counts and do not receive an age of zero. A percentage is unavailable when its comparison baseline is zero and the recent count is positive.

These values describe timestamped workspace/feed records, not a physical incident rate, causal escalation measure, calibrated probability, or forecast. Nearby-record links are navigational and contextual only. Missing timestamps and missing economic inputs remain unavailable; no value is imputed.

The calculations are deterministic for a supplied `now` and are covered by unit tests. The view refreshes when workspace inputs or selection changes. No Supabase rows, payment ledgers, entitlements, wallet balances, marketplace records, or production environment variables are modified by this feature.
