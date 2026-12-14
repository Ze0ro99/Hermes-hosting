-- Spread scheduled refresh jobs across the hour to reduce simultaneous
-- pg_cron worker starts on the small Mainnet database.
--
-- The Pi chain indexer remains on its every-minute cursor schedule. The three
-- supporting refreshers retain their original cadence; only their minute
-- offsets change. Stable job names are resolved at apply time instead of
-- hard-coding generated pg_cron job IDs.
--
-- Previous cadence:
--   news: */5 * * * *
--   CISA KEV: */15 * * * *
--   hazard intelligence: */15 * * * *
-- New offsets:
--   news: 1,6,11,...,56 (every 5 minutes)
--   CISA KEV: 8,23,38,53 (every 15 minutes)
--   hazard intelligence: 13,28,43,58 (every 15 minutes)
--
-- The migration intentionally does not disable jobs, change the Pi indexer,
-- alter data, or change any payment, entitlement, or wallet permissions.

do $schedule$
declare
  v_news_job_id bigint;
  v_cisa_job_id bigint;
  v_hazard_job_id bigint;
begin
  select jobid
    into strict v_news_job_id
    from cron.job
   where jobname = 'foresight-mainnet-news-refresh'
     and active = true
     and schedule = '*/5 * * * *';

  select jobid
    into strict v_cisa_job_id
    from cron.job
   where jobname = 'foresight-mainnet-cisa-kev-refresh'
     and active = true
     and schedule = '*/15 * * * *';

  select jobid
    into strict v_hazard_job_id
    from cron.job
   where jobname = 'foresight-mainnet-hazard-refresh'
     and active = true
     and schedule = '*/15 * * * *';

  perform cron.alter_job(
    v_news_job_id,
    schedule => '1-56/5 * * * *'
  );

  perform cron.alter_job(
    v_cisa_job_id,
    schedule => '8,23,38,53 * * * *'
  );

  perform cron.alter_job(
    v_hazard_job_id,
    schedule => '13,28,43,58 * * * *'
  );
end
$schedule$;
