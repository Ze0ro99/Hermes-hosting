# Africa map data

The Foresight Paths world map renders Africa from **Natural Earth 1:50m Admin-0 Countries, version 5.1.1** rather than relying on a hand-drawn continental silhouette.

- Source overview: https://www.naturalearthdata.com/downloads/50m-cultural-vectors/
- Countries dataset: https://www.naturalearthdata.com/downloads/50m-cultural-vectors/50m-admin-0-countries-2/
- Terms: https://www.naturalearthdata.com/about/terms-of-use/
- Upstream GeoJSON distribution used for the build: https://github.com/nvkelso/natural-earth-vector/blob/master/geojson/ne_50m_admin_0_countries.geojson

The generated browser geometry contains 57 Africa-region map features: the continental feature set plus Mauritius, Seychelles and Saint Helena. This is a count of cartographic map features, **not** a claim that all features are universally recognized sovereign states. The source can include de-facto depictions, disputed areas, and non-ISO feature codes (for example, Somaliland and Western Sahara). The UI therefore exposes source map codes separately from ISO alpha-3 codes, and missing ISO codes remain null.

Natural Earth data is public domain. Geometry is simplified for the 1200 × 580 equirectangular map canvas; it is suitable for regional situational awareness, not surveying, navigation, legal boundary determination, or military targeting. Consult authoritative national or international sources for high-resolution or legally authoritative boundary work.

The layer is independently switchable as **Africa borders**, supports click/keyboard selection, and keeps its cartographic boundary depiction separate from event and sensor evidence layers.
