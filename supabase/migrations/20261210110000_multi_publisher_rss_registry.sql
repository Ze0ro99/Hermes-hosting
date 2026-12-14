-- Register multi-publisher RSS fallback idempotently in fresh and existing environments.
-- Preserve an operator's existing enabled/disabled choice on conflict.
-- No news articles, user data, payment records, or ledger rows are rewritten.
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
  'bbc-news-rss',
  'Multi-publisher RSS fallback',
  'news',
  'multiple-public-rss',
  'https://feeds.bbci.co.uk/news/world/rss.xml',
  true,
  'Fallback media discovery used when GDELT is unavailable. BBC topic feeds, Al Jazeera, DW, The Guardian, NPR and France 24 are queried independently with bounded requests; article publisher attribution and publication timestamps are preserved. Coverage and availability vary; publisher count is not proof of independent corroboration.',
  jsonb_build_object(
    'provider', 'Multi-publisher RSS',
    'feeds', jsonb_build_array(
      'https://feeds.bbci.co.uk/news/world/rss.xml',
      'https://feeds.bbci.co.uk/news/technology/rss.xml',
      'https://feeds.bbci.co.uk/news/business/rss.xml',
      'https://feeds.bbci.co.uk/news/science_and_environment/rss.xml',
      'https://feeds.bbci.co.uk/news/health/rss.xml',
      'https://feeds.bbci.co.uk/news/middle_east/rss.xml',
      'https://www.aljazeera.com/xml/rss/all.xml',
      'https://rss.dw.com/rdf/rss-en-all',
      'https://www.theguardian.com/world/rss',
      'https://feeds.npr.org/1001/rss.xml',
      'https://www.france24.com/en/rss'
    ),
    'timestamp_semantics', 'publisher_publication',
    'independent_corroboration', false,
    'request_timeout_ms', 2800,
    'max_response_bytes', 1000000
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
