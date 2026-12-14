# Foresight Paths Mainnet — Data Export

## Available formats

The global workspace toolbar provides two browser-side downloads:

- **JSON** — a versioned export bundle containing the current workspace snapshot, the fetched source payloads, timestamps, source status, and evidence-quality notes.
- **CSV** — a normalized, UTF-8 CSV with a record_type column so events, forecasts, live signals, news, public source records, hazard records, and risk assessments can be filtered in spreadsheet tools.

## Included information

The export includes the current browser workspace (events, global signals, forecasts, scenario metrics, evidence rankings, selected-item context, and source coverage), plus available read-only responses from:

- /api/global-sense
- /api/news
- /api/intelligence/overview

The intelligence API exposes only its existing public read-only collections. The export does not access Supabase directly and does not use an elevated database credential.

## Privacy and security boundaries

The export does not query private authentication/session records, Pi subscription entitlements, payment records, wallet details, transaction ledgers, API keys, or environment variables.

User-created event details currently present in the browser workspace are included by design. Review the downloaded file before sharing it.

The export button is an explicit browser action. No export is sent to a third-party storage provider or automatically uploaded.

## Partial data and provenance

The three public API sources are requested independently. If one is unavailable or times out, the available sources and current workspace are still exported. The JSON bundle records each source as ok or unavailable; the UI announces partial completion.

The public data endpoints can report partial coverage. Source timestamps and URLs are preserved where provided. Missing sources are not replaced with generated facts. AI analyses and forecast scenarios remain marked as exploratory outputs and must not be represented as verified facts.

## CSV safety

CSV fields are quoted, embedded quotes are escaped, and text values that could be interpreted as spreadsheet formulas are prefixed with an apostrophe. Negative numeric values remain numeric.

## Operational boundary

This feature exports data already available to the public application and the current client workspace. It is not a database backup, a Supabase administrative export, a complete historical archive, or an export of private Pioneer information.
