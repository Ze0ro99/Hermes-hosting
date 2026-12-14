-- Keep the raw 24-hour Mainnet snapshot outside the exposed public Data API schema.
-- The invoker-secure public view is the only consumer-facing database object.
-- This avoids direct REST access to the materialized view while preserving fast reads.

create schema if not exists pi_internal;

alter materialized view public.pi_chain_public_24h_overview_snapshot
  set schema pi_internal;

grant usage on schema pi_internal to anon, authenticated, service_role;
revoke all on table pi_internal.pi_chain_public_24h_overview_snapshot
  from public, anon, authenticated, service_role;
grant select on table pi_internal.pi_chain_public_24h_overview_snapshot
  to anon, authenticated, service_role;

alter view public.pi_chain_public_24h_overview
  set (security_invoker = true);

revoke all on table public.pi_chain_public_24h_overview
  from public, anon, authenticated, service_role;
grant select on table public.pi_chain_public_24h_overview
  to anon, authenticated, service_role;

do $$
declare
  existing_job_id bigint;
begin
  select jobid
    into existing_job_id
    from cron.job
   where jobname = 'pi-mainnet-public-24h-overview-refresh';

  if existing_job_id is not null then
    perform cron.unschedule(existing_job_id);
  end if;

  perform cron.schedule(
    'pi-mainnet-public-24h-overview-refresh',
    '*/5 * * * *',
    'refresh materialized view concurrently pi_internal.pi_chain_public_24h_overview_snapshot;'
  );
end
$$;

notify pgrst, 'reload schema';
