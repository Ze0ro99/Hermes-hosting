-- Keep the Mainnet CISA KEV cache refreshed without relying on a Vercel request.
-- The publishable key is public by design; the Edge Function still uses its server-side
-- Supabase admin credential for writes and rejects unknown API keys.
select cron.schedule(
  'foresight-mainnet-cisa-kev-refresh',
  '*/15 * * * *',
  $job$
    select net.http_post(
      url := 'https://zbnhrfndkonltgvwsiev.supabase.co/functions/v1/cisa-kev-refresh',
      headers := jsonb_build_object(
        'Content-Type', 'application/json',
        'apikey', 'sb_publishable_I7K_sbKCNRQ1vpDkowtACA_PN8KgarN'
      ),
      body := '{}'::jsonb,
      timeout_milliseconds := 15000
    );
  $job$
);
