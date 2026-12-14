# NASA satellite imagery layer

Foresight Paths provides an optional satellite raster overlay in the MapLibre view.

## Source and display

- Provider: NASA Global Imagery Browse Services (GIBS).
- Product: **VIIRS NOAA-20 Corrected Reflectance True Color**.
- Service: public WMTS REST tiles in Web Mercator (EPSG:3857).
- Tile matrix set: `GoogleMapsCompatible_Level9` (nine zoom levels; the product's display resolution is limited by the GIBS matrix).
- Time dimension: GIBS `default`, which resolves to the service's default available date. It does not mean the current instant.
- The layer is off by default and can be toggled by the user.
- The raster is inserted below vector-map labels and above the basemap, so place labels and Foresight event/evidence overlays remain visible.
- Attribution is rendered by MapLibre from the raster source metadata and repeated in the map's imagery status label.

## Why NOAA-20 / VIIRS

NASA announced that Terra stopped collecting new science observations on **December 1, 2026**. Historical Terra imagery remains useful for archive analysis, but it should not be the default choice for a layer intended to show the latest available imagery. The map therefore uses the NOAA-20 VIIRS corrected-reflectance product family instead. The exact latest date available can still lag the calendar date; the service's `default` time dimension selects its configured default scene.

## Limitations and correct use

VIIRS true-colour imagery is a broad regional/global observation layer, not high-resolution commercial satellite tasking. Availability depends on satellite acquisition, cloud cover and processing. NASA notes that imagery may be missing for the current date until acquisition and processing complete. The layer must not be described as a live video stream, continuous camera, or proof that an incident occurred.

Treat imagery as context only. The evidence grade for an event still comes from its primary source and independent cross-checks; visual proximity does not establish causation, attribution, or the truth of an alert. For operational, legal, or safety-critical use, cross-check with source product metadata and authoritative local data.

## Official documentation

- NASA GIBS WMTS REST pattern, default time dimension and current-date caveat: https://nasa-gibs.github.io/gibs-api-docs/access-basics/
- NASA GIBS Web Mercator tile matrix levels: https://nasa-gibs.github.io/gibs-api-docs/access-advanced-topics/
- NASA Terra science data collection end date: https://terra.nasa.gov/news/terra-passivation-on-december-1-2026
- NASA GIBS overview: https://api.nasa.gov/#gibs

No API key is embedded or required for this public GIBS WMTS endpoint. NASA source attribution is retained, and no NASA endorsement is implied.
