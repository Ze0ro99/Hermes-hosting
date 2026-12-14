# Foresight Paths — Geospatial Intelligence Standard

Status: implementation baseline for the Mainnet branch. This document distinguishes connected sources from planned integrations.

## Operating principles

1. Open and no-cost sources first; optional paid or credentialed providers only after terms, limits, and credentials are reviewed.
2. Never infer exact coordinates from a city or ambiguous place name. Coordinates supplied by a user remain unverified until an independent geospatial source supports them.
3. Keep media corroboration separate from physical/geospatial corroboration. Multiple domains may syndicate the same wire story.
4. A nearby event is context, not proof of causation or of every claim in a headline.
5. Every record must preserve original source URL, publisher/provider, source timestamp, observation/collection timestamp, geometry, coordinate provenance, and limitations.
6. Missing, stale, contradictory, and unavailable evidence must remain visible. Never fill gaps with synthetic events.
7. Evidence labels apply to a specific evidence object, not automatically to the entire news claim:
   - **Documented** — a named primary/official source directly records the specific observation being described.
   - **Plausible** — multiple relevant signals support a claim, but important independent verification is incomplete.
   - **Disputed** — credible sources materially conflict; show the conflicting records.
   - **Speculative** — evidence is insufficient or indirect.
   - **Symbolic** — interpretive material only; never operational evidence or severity.

## Current integration in this branch

POST /api/geospatial/verify accepts a headline, a place label, an optional event type, and optional requester-supplied coordinates.

- GDELT DOC search: recent related media coverage, publisher domains, article URLs. Domain count is not proof of independent reporting.
- USGS GeoJSON: queried only for earthquake investigations with coordinates; nearby observations are matched within 75 km and 48 hours.
- GDACS official GeoJSON API: queried for recent disaster event points within the selected event-type family; only dated point geometries are spatially matched, while polygon-only records are not converted to guessed centroids.
- GeoJSON FeatureCollection: reported location is marked user-supplied and verified=false; USGS matches retain their source URLs and metadata.
- Source availability is returned explicitly. ACLED remains unconfigured until approved API credentials are supplied; NASA FIRMS remains optional behind a free server-side MAP_KEY; GDACS uses its public feed and reports provider availability separately from local event matches.

Example request:

    {
      "title": "Reported earthquake near Amman",
      "location": "Amman, Jordan",
      "eventType": "earthquake",
      "latitude": 31.95,
      "longitude": 35.91
    }

The endpoint is a research aid, not an emergency alert or authoritative incident verification service.

## Source roadmap and access gates

| Priority | Provider | Intended use | Access and constraints | Status |
|---|---|---|---|---|
| 1 | GDELT DOC 2.0 | Media discovery, related reporting, source-domain diversity | Public API; cache and bound queries; coverage is not truth | Connected |
| 2 | USGS Earthquake GeoJSON | Official seismic observations and coordinates | Public GeoJSON feeds | Connected |
| 3 | NASA EONET | Open natural-event catalogue and event geometries | Public API; geometry semantics vary by event | Existing Global Sense integration |
| 4 | NASA FIRMS | Satellite thermal anomalies for fire/hotspot context | Free MAP_KEY required; keep key server-side and respect rate windows | Planned |
| 5 | GDACS | Global disaster alerts and event geometry | Public GeoJSON API; bounded to 100 records per query, filter by event/date, acknowledge GDACS source and disclaimer | Connected on-demand in verification endpoint |
| 6 | ACLED | Political violence and protest event records | myACLED account and authenticated API access required; verify licence/redistribution terms | Planned |
| 7 | Copernicus Data Space / Browser | Sentinel imagery inspection and change-context links | Free account for Browser; API access has its own auth and quotas | External review link / planned API |
| 8 | OpenStreetMap / Overpass | Roads, buildings, place context | OSM data licence/attribution; Overpass capacity limits | Planned |
| 9 | Overture Maps | Buildings, places, transportation datasets | Open datasets; typically downloaded/queried through cloud-hosted GeoParquet | Planned |
| 10 | Cloudflare Radar | Internet outage and traffic context | Token and product access may be required | Planned |
| 11 | Geoapify | Optional geocoding, places, routing | Free-tier quota and terms can change; requires key | Optional |
| 12 | MapLibre GL JS | Interactive vector-map rendering and multiple layers | Open-source BSD-3-Clause library; basemap/style provider has separate terms | Recommended map renderer |
| 13 | NASA Worldview | Visual inspection of satellite observations | Browser-based public visualization; imagery timing/resolution varies | External review link |
| 14 | OpenAerialMap | Open aerial imagery discovery | Coverage/licence varies by image | Planned |
| 15 | SunCalc | Sun position/shadow plausibility checks | Useful only with image timestamp and known camera/location; not standalone proof | Planned |
| 16 | What3Words | Field-report location exchange | Proprietary service; optional only, never canonical coordinate authority | Optional |

## Geocoding policy

The public Nominatim endpoint is not an unrestricted production geocoding backend. Its policy limits usage to at most one request per second, requires an identifying User-Agent/Referer, requires caching, and disallows generic autocomplete use. Do not add automatic Nominatim lookups or user-facing autocomplete to this application. Prefer requester-provided coordinates, a self-hosted Nominatim instance, or a credentialed provider whose terms and quota have been reviewed.

## Map rendering and attribution

- Prefer MapLibre GL JS for scalable vector rendering, clustering, GeoJSON overlays, and independent layers.
- Treat the map style and tile provider as separate dependencies with separate service terms.
- If using OpenStreetMap standard raster tiles, display visible © OpenStreetMap contributors attribution, preserve browser Referer, respect caching, and do not bulk-download or use the community tile server as an unlimited production CDN.
- Satellite imagery must carry provider attribution, acquisition time, resolution, and licence/usage constraints.
- Recommended layers: base streets; satellite imagery (optional); reported locations (unverified); official hazards; media-linked event markers; source coverage/quality; and user-selected context layers.
- Layer toggles must be independent. Clustering and viewport filtering should happen client-side where appropriate; do not request every feature on each map interaction.

## Confidence and scoring

Do not create one opaque percentage called truth confidence. Keep separate dimensions:

- Media coverage: distinct publisher domains, with syndication caveat.
- Primary-source corroboration: source-specific official record match.
- Geospatial match: distance, temporal window, geometry type, and coordinate provenance.
- Claim assessment: human-reviewed synthesis with supporting and contradicting evidence.

The geospatial verification API now calculates media-domain diversity, bounded USGS earthquake matches, NASA EONET event matches, GDACS disaster-event point matches, and optional NASA FIRMS thermal detections when a server-side MAP_KEY is configured. ACLED is still reported as not configured by this endpoint; Copernicus imagery and geocoding are not represented as connected evidence. A provider returning no nearby match is not evidence that the claim is false.

## Security and operations

- Do not accept arbitrary URLs from clients for server-side fetching.
- Bound request/response sizes, upstream timeouts, record counts, and query lengths.
- Keep provider keys server-side only; never place secrets in NEXT_PUBLIC_*.
- Add per-user/IP rate limits before enabling public high-volume use.
- Treat all external titles, summaries, URLs, and coordinates as untrusted data.
- Cache upstream feeds and deduplicate by provider record ID.
- Preserve partial/unavailable status rather than synthesizing results.
- Do not allow symbolic or simulated values to change operational severity, emergency guidance, payment eligibility, or automated actions.

## Official references

- GDELT DOC API: https://api.gdeltproject.org/api/v2/doc/doc
- USGS GeoJSON feeds: https://earthquake.usgs.gov/earthquakes/feed/v1.0/geojson.php
- NASA EONET: https://eonet.gsfc.nasa.gov/
- NASA FIRMS MAP_KEY: https://firms.modaps.eosdis.nasa.gov/api/map_key/
- ACLED API access: https://acleddata.com/api-documentation/getting-started
- Copernicus Browser: https://dataspace.copernicus.eu/browser/
- MapLibre GL JS: https://maplibre.org/maplibre-gl-js/docs/
- Nominatim usage policy: https://operations.osmfoundation.org/policies/nominatim/
- OSM tile usage policy: https://operations.osmfoundation.org/policies/tiles/


## Implemented multi-source verification (Mainnet application)

The current implementation at `/api/geospatial/verify` uses a source-specific workflow:

1. GDELT DOC 2.0 searches recent media coverage. Publisher-domain diversity is reported separately from primary-source confirmation; syndication is not treated as independent corroboration.
2. USGS GeoJSON is queried for earthquake reports when the event type is earthquake and the requester supplied coordinates. A match is bounded by distance and age.
3. NASA EONET is queried for supported natural-event categories (wildfire/fire, flood, storm, volcano, landslide, drought) when coordinates are supplied. Event geometries are filtered by time and distance.
4. NASA FIRMS VIIRS near-real-time detections are queried only for fire/wildfire reports with coordinates and a server-side `NASA_FIRMS_MAP_KEY` (or `FIRMS_MAP_KEY`). The key must never be exposed through a public environment variable.
5. The response includes provider statuses, record links, distances, timestamps, GeoJSON features, and explicit limitations. Reported coordinates remain unverified until a source-specific observation supports them.

### Evidence labels

- `Documented`: an authoritative geospatial feed contains a time- and location-matched observation. This documents that observation only, not the entire headline, attribution, or causation.
- `Plausible`: multiple distinct publisher domains report related material, but no matching geospatial observation was found.
- `Speculative`: independent support is missing or source coverage is unavailable.
- `Disputed`: reserved for an actual, attributable conflict between credible records; absence of a match must never automatically produce this label.
- `Symbolic`: reserved for explicitly symbolic, allegorical, or non-empirical claims; it must never be used as an operational incident status.

### Remaining provider work

- ACLED requires a registered account and approved API credentials; no credentials are assumed.
- Extend GDACS coverage only with bounded paging and explicit source provenance; the current endpoint reads one bounded page and does not imply complete global coverage.
- Copernicus/Sentinel imagery is a separate visual layer with acquisition time, resolution, attribution, and licensing metadata. It must not be described as live imagery unless the provider supports the requested time.
- Nominatim must not be used as unbounded geocoding/autocomplete. Coordinates should be user supplied or obtained through an approved, cached provider.



## GDACS point corroboration — 2026-12-05

The verification route now queries the official GDACS Events SEARCH endpoint when the requester supplies coordinates. It limits the request to the latest 30-day window, one page of up to 100 events, and a supported event-type list. A match requires a recent event timestamp and a nearby GeoJSON Point or MultiPoint geometry. Polygon-only events are not assigned a guessed centroid and therefore cannot create a false point match.

Each matched feature retains the GDACS event key, alert level, country label, observation time, distance, coordinates, and official report URL. The API status ok means the provider returned a valid response, not that a matching disaster exists. An empty match set is not evidence that the reported event is false. The response continues to distinguish requester-supplied coordinates from source-backed event coordinates.

GDACS asks users to acknowledge the source as “Global Disaster Alert and Coordination System, GDACS” and to follow its terms and disclaimer:
- API: https://www.gdacs.org/gdacsapi/swagger/index.html
- Quick start and usage notes: https://data.gdacs.org/Documents/2025/GDACS_API_quickstart_v1.pdf
- Terms of use: https://www.gdacs.org/documents/2025/GDACS_Terms_of_use_Mar_25.pdf


The GDACS SEARCH request uses the provider's documented `eventlist` and `alertlevel` filters, including semicolon-separated values for multiple event and alert categories. The endpoint can page results in blocks of up to 100; this implementation deliberately reads only page 1 to keep each on-demand request bounded.
