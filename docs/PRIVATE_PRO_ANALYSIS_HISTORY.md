# Private Pro analysis history

Status: implemented on branch `feat/private-pro-history-snapshots`; the Supabase migration and production route remain gated on CI and deployment.

## Ownership and access

- A snapshot is written only after the `/api/analyze-event` request has a valid encrypted Pi app session, the session token is re-verified with Pi Platform `/v2/me`, and the private subscription ledger confirms an active entitlement.
- The owner UID is taken from the verified server session, never from request JSON or a browser-provided identity.
- History retrieval repeats the Pi Platform identity check and active-entitlement check before calling the server-only read RPC.
- The table is in the non-exposed `private` schema with RLS enabled. `anon` and `authenticated` have no schema usage, table privileges, or RPC execution rights. The server uses `service_role` only.
- Raw request bodies and source event payloads are not stored. The request is represented only by a SHA-256 digest. The output is reduced through a fixed allow-list with bounded text/arrays/numbers; wallet material, Pi tokens, raw coordinates, and arbitrary model fields are omitted.

## Retention

- Each row expires no later than 30 days after creation.
- The private list RPC filters out expired rows.
- A daily `pg_cron` job named `prune-pi-user-analysis-history` calls the server-only cleanup RPC at 03:17 UTC when `pg_cron` is installed. Environments without `pg_cron` remain migration-compatible; expired rows are still excluded from reads and can be cleaned by an administrative retention process.

## Operational behavior

- History persistence is best-effort after a successful AI analysis. A snapshot-store outage does not discard the analysis result or block the user from receiving it.
- The UI is available in English, Arabic, French, Indonesian, and Vietnamese. It refreshes after Pi sign-in and after a new snapshot is recorded.
- The endpoint returns `401` without a valid Pi session and `402` without an active Pro entitlement. It never returns another user's rows.
- This private history does not turn the legacy shared `risk_assessments` or `scenario_snapshots` tables into per-user stores and does not alter global public/demo data.
