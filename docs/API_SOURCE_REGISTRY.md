# Mainnet API and source registry

Audit snapshot: 13 December 2026, approximately 02:52 UTC. This file records the public upstream endpoints and application routes present in the Mainnet codebase at the audit snapshot. It is an inventory, not a claim that every upstream provider is continuously available or that every feed grants unrestricted commercial redistribution rights.

## External upstream sources

| Domain | Endpoint | Application use | Data and safeguards |
|---|---|---|---|
| Pi Platform | [GET /v2/me](https://api.minepi.com/v2/me) | Server-side verification in /api/pi/verify | Verifies a Pi access token. Token is sent server-side; do not expose Pi Server API keys or session secrets in the browser. |
| Pi Mainnet Horizon | [Horizon API](https://api.mainnet.minepi.com) | Supabase pi-mainnet-indexer Edge Function | Read-only public ledgers, transactions and operations. The indexer stores metadata and cursors, not XDRs/signatures, and currently covers a recent rolling window plus cursor sync rather than a complete historical archive. |
| USGS | [Magnitude 4.5+ day GeoJSON](https://earthquake.usgs.gov/earthquakes/feed/v1.0/summary/4.5_day.geojson) | /api/global-sense; hazard-refresh Edge Function | Timestamped earthquake observations and coordinates. Source publication/occurrence/observation times must remain distinct. |
| NASA EONET | [Open events API](https://eonet.gsfc.nasa.gov/api/v3/events?limit=6&status=open) | /api/global-sense; hazard-refresh Edge Function | Event categories/geometries where supplied. Do not invent numeric severity for records without an upstream comparable severity. |
| GDACS | [GDACS event search](https://www.gdacs.org/gdacsapi/api/Events/geteventlist/SEARCH); [GDACS app feed](https://www.gdacs.org/contentdata/xml/gdacs_app_feed.json) | /api/global-sense; hazard-refresh Edge Function | Hazard alerts; GDACS source availability and persistence differ from USGS/NASA. Feed alerts are not independently verified incident severity. |
| CISA KEV | [JSON catalogue](https://www.cisa.gov/sites/default/files/feeds/known_exploited_vulnerabilities.json); [catalogue landing page](https://www.cisa.gov/known-exploited-vulnerabilities-catalog) | /api/cyber/kev | Normalized and validated known-exploited vulnerability catalogue, refresh-guarded and cached in Supabase. Inclusion does not prove that a particular user's asset is affected. |
| GDELT | [DOC API](https://api.gdeltproject.org/api/v2/doc/doc) | news-refresh Edge Function and /api/news | News discovery provider; reachability can vary. RSS fallback is explicitly attributed rather than presented as GDELT data. |
| BBC News | [World](https://feeds.bbci.co.uk/news/world/rss.xml), [Technology](https://feeds.bbci.co.uk/news/technology/rss.xml), [Business](https://feeds.bbci.co.uk/news/business/rss.xml), [Science & Environment](https://feeds.bbci.co.uk/news/science_and_environment/rss.xml), [Health](https://feeds.bbci.co.uk/news/health/rss.xml), [Middle East](https://feeds.bbci.co.uk/news/middle_east/rss.xml) | news-refresh RSS fallback | Publisher-attributed RSS articles. Publication time is separate from ingestion/observation time. |
| Al Jazeera | [All news RSS](https://www.aljazeera.com/xml/rss/all.xml) | news-refresh RSS fallback | Publisher-attributed RSS articles. |
| Deutsche Welle | [English RSS](https://rss.dw.com/rdf/rss-en-all) | news-refresh RSS fallback | Publisher-attributed RSS articles. |
| The Guardian | [World RSS](https://www.theguardian.com/world/rss) | news-refresh RSS fallback | Publisher-attributed RSS articles. |
| NPR | [News RSS](https://feeds.npr.org/1001/rss.xml) | news-refresh RSS fallback | Publisher-attributed RSS articles. |
| France 24 | [English RSS](https://www.france24.com/en/rss) | news-refresh RSS fallback | Publisher-attributed RSS articles. |
| WHO | [Disease Outbreak News API](https://www.who.int/api/hubs/diseaseoutbreaknews) | news-refresh scheduled official-source refresh | Official outbreak notices; source ingestion is separate from live hazard map geolocation. |
| NASA/JPL CNEOS | [Fireball API](https://ssd-api.jpl.nasa.gov/fireball.api) | news-refresh scheduled official-source refresh | Fireball observations with bounded query window and location request; no coordinate inference when the source lacks a location. |
| Binance Spot | [24-hour ticker API](https://data-api.binance.vision/api/v3/ticker/24hr) | /api/market-indicators | Public 24-hour spot-market percentage changes for BTC, ETH, BNB, SOL, XRP, ADA and DOGE against USDT. Cached for five minutes. Not PI/PFO valuation, investment recommendation, app revenue or settlement data. Review provider redistribution terms before any broader commercial redistribution. |
| Supabase Mainnet | [Project REST API](https://zbnhrfndkonltgvwsiev.supabase.co/rest/v1/) | Application server routes and Edge Functions | PostgreSQL, RLS, source cache, Pi receipt/entitlement records and bounded aggregate views. Secret/service-role key is server-only; the browser uses the publishable/anon key only where explicitly intended. |

## Application API routes

| Route | Purpose | Exposure rule |
|---|---|---|
| GET /api/health | Operational capability/readiness summary | Does not reveal secrets; restricted capabilities are stated explicitly. |
| GET /api/global-sense | Live source-attributed map observations | Bounded, normalized source records; unavailable sources and partial coverage are disclosed. |
| GET /api/news | Publisher-attributed news and observation freshness | Article publication and observation timestamps stay separate. |
| GET /api/cyber/kev | CISA KEV cache | CISA catalogue records only; no synthetic fallback records. |
| GET /api/market-indicators | External 24-hour market percentage movement | Seven allowlisted non-Pi symbols; PI/PFO price and application revenue claims are explicitly excluded. |
| GET /api/pi/mainnet-activity | Public Pi Mainnet indexer snapshot and bounded public activity samples | Chain aggregates use invoker-secure public views; verified app-receipt provenance is queried only server-side with the secret key through an invoker-secure, service-role-only projection; other public observatory reads continue to use the publishable key. The route returns an allowlisted sanitized response. Internal snapshots, private payment records and proposal plans are excluded. 15m/1h activity windows are currently deferred. |
| GET /api/pi/verify and POST /api/pi/verify | Verification status and server-side Pi identity-token verification | Pi token verification is server-side; session secrets and validation credentials are never public. |
| GET /api/pi/subscriptions/status | Current authenticated Pi entitlement | Requires the current user's authenticated session; feature access is server-verified, not controlled only by UI mode. |
| POST /api/pi/subscriptions/approve | Begin the one-off U2A Premium payment intent | Requires validated identity/payment details and explicit Pioneer wallet approval. A quote or intent alone is not a completed payment. |
| POST /api/pi/subscriptions/complete | Complete/read back the U2A payment and grant the corresponding entitlement idempotently | Only Pi Platform-completed, read-back-verified payment receipts can grant the 30-day entitlement. |
| POST /api/fees/quote and POST /api/subscriptions/quote | Fee/plan previews | Preview only; do not submit, sign, transfer or settle funds. |
| GET /api/hermes/status | Current authenticated Hermes pairing/runtime status | Unauthenticated requests return signed-out/401 status; no background autonomous execution is implied. |
| POST /api/cloud-agent/run | Hosted-agent request boundary | Fail-closed/read-only until a trusted, authenticated, bounded Hermes/SoloHost execution bridge is approved and available. |
| GET and POST /api/x402/mcp | x402-compatible MCP boundary | Settlement remains disabled; no paid settlement is implied. |
| OPTIONS, GET and POST /api/mcp | Read-only tool discovery and public bounded calls | Tool allowlist only; no wallet-signing, transfer, or untrusted command execution. |

## Forecast and map interpretation

The global-sense feeds supply timestamped observations; the scenario engine converts eligible documented observations into deterministic heuristic branches. Model weights are normalized for comparison but are **not calibrated real-world probabilities**, causal predictions, crash likelihoods or investment signals. Disputed, speculative, symbolic and unclassified inputs are excluded from empirical scenario weighting. Map percentages are therefore prefixed with an approximation marker and carry an explicit disclaimer. Symbolic Pi/π/Q layers are interpretive overlays, not verified physical causal signals.

## Financial and execution boundaries

- The current Production Premium product is one app-defined 0.0001 Pi / 30-day U2A pass with manual renewal. It is not native recurring subscription billing.
- U2A checkout requires the Pioneer to authorize and sign in Pi Wallet; the application does not use an app-side hot wallet signer to complete the checkout.
- A2U payouts, outgoing wallet transfers, app-side signing, x402 settlement, PFO/PFOs issuance/top-ups/redemption, and paid marketplace sale/rental settlement remain disabled.
- PFO/PFOs values are internal application points, not Pi cryptocurrency or transferable on-chain assets.
- Agent and Soroban catalogue entries are drafts/references; only bounded Pioneer-triggered read-only simulations are enabled. No autonomous external action, smart-contract compilation/signing/deployment or arbitrary script execution is advertised as live.
- Never put API keys, session secrets, validation keys, service-role keys, wallet seeds or private signing material in this document, browser code, public logs or Git history.

## Refresh and cache observations

At the audit snapshot, /api/global-sense returned HTTP 200 with USGS, NASA EONET and GDACS reachable; coverage was partial and GDACS signals were live-only rather than persisted. /api/news returned 50 cached records with fresh observation metadata and partial publisher coverage. /api/cyber/kev returned a fresh validated catalogue count of 1,826 with up to 50 records in the response. /api/market-indicators returned seven allowlisted symbols. These are point-in-time checks, not uptime guarantees. The activity API returned HTTP 200 with a fresh 24-hour snapshot, while short rolling windows remained deferred to protect Mainnet database performance.
