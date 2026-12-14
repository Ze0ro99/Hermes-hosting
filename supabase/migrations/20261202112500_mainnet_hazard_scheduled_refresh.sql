-- Keep geolocated Mainnet hazard data fresh independently of Vercel request traffic.
select cron.schedule(
  'foresight-mainnet-hazard-refresh',
  '*/15 * * * *',
  $job$
    select net.http_post(
      url := 'https://zbnhrfndkonltgvwsiev.supabase.co/functions/v1/hazard-refresh',
      headers := jsonb_build_object(
        'Content-Type', 'application/json',
        'apikey', 'sb_publishable_I7K_sbKCNRQ1vpDkowtACA_PN8KgarN'
      ),
      body := '{}'::jsonb,
      timeout_milliseconds := 15000
    );
  $job$
);
