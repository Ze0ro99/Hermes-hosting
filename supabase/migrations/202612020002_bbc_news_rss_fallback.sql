insert into public.source_registry (
  source_key, display_name, source_type, endpoint_host, attribution_url,
  enabled, coverage_note, metadata
)
values (
  'bbc-news-rss',
  'BBC News RSS',
  'news',
  'feeds.bbci.co.uk',
  'https://www.bbc.com/news',
  true,
  'Fallback news source used when GDELT is unavailable. RSS publication timestamps are preserved separately from observation timestamps.',
  jsonb_build_object(
    'provider', 'BBC News',
    'feeds', jsonb_build_array(
      'https://feeds.bbci.co.uk/news/world/rss.xml',
      'https://feeds.bbci.co.uk/news/technology/rss.xml'
    ),
    'timestamp_semantics', 'publisher_publication'
  )
)
on conflict (source_key) do update
set display_name = excluded.display_name,
    source_type = excluded.source_type,
    endpoint_host = excluded.endpoint_host,
    attribution_url = excluded.attribution_url,
    enabled = excluded.enabled,
    coverage_note = excluded.coverage_note,
    metadata = excluded.metadata,
    updated_at = now();
