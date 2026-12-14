-- Add official, source-attributed WHO and NASA/JPL data feeds to the Mainnet agent workbench.
-- No payment, wallet, signing, subscription, or external-action capability is introduced.

INSERT INTO public.source_registry
  (source_key, display_name, source_type, endpoint_host, attribution_url, coverage_note, enabled)
VALUES
  (
    'who-disease-outbreak-news',
    'WHO Disease Outbreak News',
    'news',
    'www.who.int',
    'https://www.who.int/emergencies/disease-outbreak-news',
    'WHO reports on selected confirmed and potential acute public-health events; the list is not exhaustive and is not a diagnostic dataset.',
    true
  ),
  (
    'nasa-cneos-fireballs',
    'NASA/JPL CNEOS Fireball Data API',
    'research',
    'ssd-api.jpl.nasa.gov',
    'https://ssd-api.jpl.nasa.gov/doc/fireball.html',
    'Atmospheric fireball observations at peak brightness; approximate energy measurements. Not UAP evidence and not evidence of extraterrestrial origin.',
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

ALTER TABLE public.agent_templates
  DROP CONSTRAINT IF EXISTS agent_templates_mainnet_enabled_check;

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
        'space-anomaly-observer'
      )
    )
  );

UPDATE public.agent_templates
SET capability_level = 'prototype',
    requires_external_credentials = false,
    mainnet_enabled = true,
    updated_at = now()
WHERE template_key IN ('public-health-watch', 'space-anomaly-observer');

DO $$
DECLARE
  enabled_count integer;
BEGIN
  SELECT count(*) INTO enabled_count
  FROM public.agent_templates
  WHERE mainnet_enabled = true
    AND capability_level = 'prototype'
    AND requires_external_credentials = false
    AND template_key IN (
      'cyber-threat-watch',
      'global-disaster-watch',
      'news-source-verifier',
      'public-health-watch',
      'space-anomaly-observer'
    );

  IF enabled_count <> 5 THEN
    RAISE EXCEPTION 'Expected exactly 5 approved read-only Mainnet templates; found %', enabled_count;
  END IF;
END;
$$;

-- Keep the database-side publication validator in sync with the bounded client/server manifest.
create or replace function public.publish_agent_marketplace_listing(
 p_owner_pi_uid text,p_agent_id uuid,p_public_title text,p_public_summary text,p_category text,
 p_capability_manifest jsonb,p_price_stroops bigint,p_billing_period text,p_license_code text,p_creator_label text
) returns uuid language plpgsql security invoker set search_path=pg_catalog,public as $$
declare
 v_listing_id uuid;v_current_version integer;v_next_version integer;v_snapshot jsonb;v_capability_level text;
begin
 if p_owner_pi_uid is null or length(p_owner_pi_uid)<3 or length(p_owner_pi_uid)>160 then raise exception 'INVALID_OWNER';end if;
 if p_public_title is null or length(btrim(p_public_title))<3 or length(btrim(p_public_title))>80 then raise exception 'INVALID_PUBLIC_TITLE';end if;
 if p_public_summary is null or length(btrim(p_public_summary))<20 or length(btrim(p_public_summary))>600 then raise exception 'INVALID_PUBLIC_SUMMARY';end if;
 if p_category not in ('cybersecurity','global_intelligence','market_research','pi_network','research','other') then raise exception 'INVALID_CATEGORY';end if;
 if p_price_stroops is null or p_price_stroops<0 then raise exception 'INVALID_PI_PRICE';end if;
 if p_billing_period not in ('per_run','weekly','monthly') then raise exception 'INVALID_BILLING_PERIOD';end if;
 if p_license_code not in ('rental_access_only','personal_use_rental','commercial_use_rental') then raise exception 'INVALID_LICENSE';end if;
 if p_creator_label is null or length(btrim(p_creator_label))<1 or length(btrim(p_creator_label))>60 then raise exception 'INVALID_CREATOR_LABEL';end if;
 if p_capability_manifest is null or jsonb_typeof(p_capability_manifest)<>'object'
  or jsonb_typeof(p_capability_manifest->'capabilities')<>'array'
  or jsonb_typeof(p_capability_manifest->'input_types')<>'array'
  or jsonb_typeof(p_capability_manifest->'output_types')<>'array'
  or jsonb_typeof(p_capability_manifest->'data_sources')<>'array'
  or p_capability_manifest->>'execution_mode'<>'read_only' then raise exception 'INVALID_CAPABILITY_MANIFEST';end if;
 if (select count(*) from jsonb_object_keys(p_capability_manifest))>5
  or jsonb_array_length(p_capability_manifest->'capabilities')>8
  or jsonb_array_length(p_capability_manifest->'input_types')>8
  or jsonb_array_length(p_capability_manifest->'output_types')>8
  or jsonb_array_length(p_capability_manifest->'data_sources')>8 then raise exception 'CAPABILITY_MANIFEST_TOO_LARGE';end if;
 if exists(select 1 from jsonb_object_keys(p_capability_manifest) as k(key)
  where key not in ('execution_mode','capabilities','input_types','output_types','data_sources')) then raise exception 'UNSUPPORTED_CAPABILITY_FIELD';end if;
 if exists(select 1 from jsonb_array_elements_text(p_capability_manifest->'capabilities') as v(value)
  where value not in ('read_news','read_hazards','read_cisa_kev','','local_analysis','report_generation') or length(value)>40) then raise exception 'UNSUPPORTED_CAPABILITY';end if;
 if exists(select 1 from jsonb_array_elements_text(p_capability_manifest->'input_types') as v(value)
  where value not in ('topic','region','time_window','public_url','project_context')) then raise exception 'UNSUPPORTED_INPUT_TYPE';end if;
 if exists(select 1 from jsonb_array_elements_text(p_capability_manifest->'output_types') as v(value)
  where value not in ('plain_report','risk_summary','map_signals','source_list','recommendations')) then raise exception 'UNSUPPORTED_OUTPUT_TYPE';end if;
 if exists(select 1 from jsonb_array_elements_text(p_capability_manifest->'data_sources') as v(value)
  where value not in ('GDELT_DOC','USGS','NASA_EONET','CISA_KEV','WHO_DON','NASA_CNEOS_FIREBALLS','')) then raise exception 'UNSUPPORTED_DATA_SOURCE';end if;

 select t.capability_level into v_capability_level
 from public.user_agents a join public.agent_templates t on t.template_key=a.template_key
 where a.id=p_agent_id and a.owner_pi_uid=p_owner_pi_uid and a.status='active'
   and t.capability_level in ('prototype','demo') and t.requires_external_credentials=false;
 if v_capability_level is null then raise exception 'AGENT_NOT_OWNED_OR_NOT_MARKETPLACE_ELIGIBLE';end if;

 select l.id,l.current_version into v_listing_id,v_current_version
 from public.agent_marketplace_listings l where l.agent_id=p_agent_id and l.owner_pi_uid=p_owner_pi_uid for update;
 if v_listing_id is null then
  v_listing_id:=gen_random_uuid();v_next_version:=1;
  insert into public.agent_marketplace_listings(id,agent_id,owner_pi_uid,public_title,public_summary,category,capability_manifest,
   price_stroops,currency,billing_period,license_code,creator_label,current_version,listing_status,platform_fee_stroops,capability_level)
  values(v_listing_id,p_agent_id,p_owner_pi_uid,btrim(p_public_title),btrim(p_public_summary),p_category,p_capability_manifest,
   p_price_stroops,'PI',p_billing_period,p_license_code,btrim(p_creator_label),v_next_version,'published',0,v_capability_level);
 else
  v_next_version:=v_current_version+1;
  update public.agent_marketplace_listings set public_title=btrim(p_public_title),public_summary=btrim(p_public_summary),
   category=p_category,capability_manifest=p_capability_manifest,price_stroops=p_price_stroops,currency='PI',
   billing_period=p_billing_period,license_code=p_license_code,creator_label=btrim(p_creator_label),current_version=v_next_version,
   listing_status='published',platform_fee_stroops=0,capability_level=v_capability_level,updated_at=now() where id=v_listing_id;
 end if;
 v_snapshot:=jsonb_build_object('public_title',btrim(p_public_title),'public_summary',btrim(p_public_summary),
  'category',p_category,'capability_level',v_capability_level,'capability_manifest',p_capability_manifest,'creator_label',btrim(p_creator_label));
 insert into public.agent_marketplace_versions(listing_id,version_number,public_snapshot,price_stroops,currency,billing_period,license_code)
 values(v_listing_id,v_next_version,v_snapshot,p_price_stroops,'PI',p_billing_period,p_license_code);
 return v_listing_id;
end $$;
REVOKE ALL ON FUNCTION public.publish_agent_marketplace_listing(text,uuid,text,text,text,jsonb,bigint,text,text,text) FROM public, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.publish_agent_marketplace_listing(text,uuid,text,text,text,jsonb,bigint,text,text,text) TO service_role;
