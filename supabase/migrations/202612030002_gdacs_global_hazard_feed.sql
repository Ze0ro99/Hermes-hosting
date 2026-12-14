-- Register GDACS as a separate provider-owned global disaster feed.
-- It is ingested only as current GeoJSON events with valid point coordinates.
INSERT INTO public.source_registry
  (source_key, display_name, source_type, endpoint_host, attribution_url, coverage_note, enabled)
VALUES
  (
    'gdacs-global-disasters',
    'Global Disaster Alert and Coordination System, GDACS',
    'hazard',
    'www.gdacs.org',
    'https://www.gdacs.org/feed_reference.aspx',
    'Current Global Disaster Alert and Coordination System, GDACS multi-hazard GeoJSON alerts for earthquakes, cyclones, floods, volcanoes, wildfires and droughts. Provider alert levels are preserved as categorical labels and are not a universal probability or magnitude.',
    true
  )
ON CONFLICT (source_key) DO UPDATE
SET display_name = EXCLUDED.display_name,
    source_type = EXCLUDED.source_type,
    endpoint_host = EXCLUDED.endpoint_host,
    attribution_url = EXCLUDED.attribution_url,
    coverage_note = EXCLUDED.coverage_note,
    enabled = true,
    updated_at = now();
