-- Enable three additional reviewed, read-only analysis agents on Mainnet.
-- Drop the existing exact allowlist constraint before inserting the new keys.
-- The transaction reinstates the expanded allowlist before it can commit.
-- These agents consume only already-ingested public news/source metadata.

ALTER TABLE public.agent_templates
  DROP CONSTRAINT IF EXISTS agent_templates_mainnet_enabled_check;

INSERT INTO public.agent_templates
  (template_key,name,description,category,capability_level,requires_external_credentials,testnet_enabled,mainnet_enabled,safety_notes,config_schema)
VALUES
  ('financial-distress-watch','Financial Distress Signal Watch','Summarizes source-attributed public economic and energy reporting as qualitative watch signals; it does not score insolvency or predict bankruptcy.','research','prototype',false,false,true,'News-based qualitative signals only. No market prices, balance sheets, credit data, bankruptcy probability, investment advice, or trading action.','{"execution_mode":"read_only","data_sources":["GDELT_DOC","BBC_RSS"],"outputs":["source_attributed_news","qualitative_watch_signals"]}'::jsonb),
  ('global-news-trend-watch','Global News Trend Watch','Counts and groups recent indexed public news by topic and publisher to surface coverage shifts with timestamp and source limitations.','news_verification','prototype',false,false,true,'Coverage counts reflect connected indexes and publisher feeds, not a representative measure of real-world event prevalence or independent corroboration.','{"execution_mode":"read_only","data_sources":["GDELT_DOC","BBC_RSS"],"outputs":["category_counts","source_attributed_items"]}'::jsonb),
  ('source-freshness-auditor','Source Freshness Auditor','Checks enabled data-source metadata for freshness, gaps and last-known successful refresh without declaring missing feeds an all-clear.','research','prototype',false,false,true,'Freshness is based on server-recorded source timestamps; it does not independently verify provider uptime or content completeness.','{"execution_mode":"read_only","data_sources":["source_registry"],"outputs":["freshness_summary","coverage_gaps"]}'::jsonb)
ON CONFLICT (template_key) DO UPDATE
SET name=EXCLUDED.name, description=EXCLUDED.description, category=EXCLUDED.category,
    capability_level='prototype', requires_external_credentials=false,
    testnet_enabled=false, mainnet_enabled=true, safety_notes=EXCLUDED.safety_notes,
    config_schema=EXCLUDED.config_schema, updated_at=now();

ALTER TABLE public.agent_templates
  ADD CONSTRAINT agent_templates_mainnet_enabled_check
  CHECK (
    mainnet_enabled = false
    OR (
      mainnet_enabled = true
      AND capability_level = 'prototype'
      AND requires_external_credentials = false
      AND template_key IN (
        'cyber-threat-watch',
        'global-disaster-watch',
        'news-source-verifier',
        'public-health-watch',
        'space-anomaly-observer',
        'financial-distress-watch',
        'global-news-trend-watch',
        'source-freshness-auditor'
      )
    )
  );

DO $$
DECLARE enabled_count integer;
BEGIN
  SELECT count(*) INTO enabled_count
  FROM public.agent_templates
  WHERE mainnet_enabled=true
    AND capability_level='prototype'
    AND requires_external_credentials=false
    AND template_key IN (
      'cyber-threat-watch','global-disaster-watch','news-source-verifier',
      'public-health-watch','space-anomaly-observer',
      'financial-distress-watch','global-news-trend-watch','source-freshness-auditor'
    );
  IF enabled_count <> 8 THEN
    RAISE EXCEPTION 'Expected exactly 8 approved Mainnet read-only templates; found %', enabled_count;
  END IF;
END;
$$;