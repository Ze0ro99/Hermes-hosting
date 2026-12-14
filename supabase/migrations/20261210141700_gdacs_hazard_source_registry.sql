-- Register the GDACS global disaster hazard feed in fresh and existing projects.
-- Preserve an operator's existing enabled/disabled choice.
-- This migration registers the source only; it does not fabricate or seed hazard events.
insert into public.source_registry (
  source_key,
  display_name,
  source_type,
  endpoint_host,
  attribution_url,
  enabled,
  coverage_note,
  metadata
)
values (
  'gdacs-global-disasters',
  'Global Disaster Alert and Coordination System (GDACS)',
  'hazard',
  'www.gdacs.org',
  'https://www.gdacs.org/feed_reference.aspx',
  true,
  'Current GDACS multi-hazard GeoJSON alerts for earthquakes, tropical cyclones, floods, volcanoes, wildfires and droughts. Provider coordinates, alert classes and timestamps are preserved. Alert levels are categorical and are not universal probabilities or comparable magnitudes.',
  jsonb_build_object(
    'provider', 'GDACS',
    'endpoint', 'https://www.gdacs.org/gdacsapi/api/events/geteventlist/SEARCH',
    'event_types', jsonb_build_array('EQ', 'TC', 'FL', 'VO', 'WF', 'DR'),
    'alert_levels', jsonb_build_array('green', 'orange', 'red'),
    'geospatial_policy', 'Provider-owned Point coordinates only; omit invalid geometries',
    'cache_policy', 'Serve only source-attributed active/updated observations up to 6 hours old; preserve observed_at',
    'max_page_size', 20
  )
)
on conflict (source_key) do update
set display_name = excluded.display_name,
    source_type = excluded.source_type,
    endpoint_host = excluded.endpoint_host,
    attribution_url = excluded.attribution_url,
    coverage_note = excluded.coverage_note,
    metadata = excluded.metadata,
    updated_at = now();
