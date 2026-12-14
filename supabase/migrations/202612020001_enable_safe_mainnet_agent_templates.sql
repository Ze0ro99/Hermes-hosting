-- Permit only three read-only prototype agents in the Mainnet workbench.
-- All planned templates and templates requiring external credentials remain disabled.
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
        'news-source-verifier'
      )
    )
  );

UPDATE public.agent_templates
SET mainnet_enabled = true,
    updated_at = now()
WHERE template_key IN (
  'cyber-threat-watch',
  'global-disaster-watch',
  'news-source-verifier'
)
  AND capability_level = 'prototype'
  AND requires_external_credentials = false;

DO $$
DECLARE
  enabled_count integer;
BEGIN
  SELECT count(*) INTO enabled_count
  FROM public.agent_templates
  WHERE mainnet_enabled = true
    AND template_key IN (
      'cyber-threat-watch',
      'global-disaster-watch',
      'news-source-verifier'
    )
    AND capability_level = 'prototype'
    AND requires_external_credentials = false;

  IF enabled_count <> 3 THEN
    RAISE EXCEPTION 'Expected exactly 3 approved Mainnet read-only agent templates; found %', enabled_count;
  END IF;
END;
$$;
