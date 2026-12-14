-- Keep the public Mainnet 24-hour aggregate cheap enough for PostgREST's request timeout.
-- The refresh job is intentionally read-only over the existing public chain tables.
-- It does not modify transaction, wallet, entitlement, or economy ledgers.

create materialized view public.pi_chain_public_24h_overview_snapshot as
with tx_stats as (
  select
    count(*)::bigint as transactions_24h,
    count(*) filter (where successful)::bigint as successful_transactions_24h
  from public.pi_chain_transactions
  where created_at >= now() - interval '24 hours'
),
op_stats as (
  select
    count(*)::bigint as operations_24h,
    coalesce(sum(amount) filter (
      where operation_type = 'payment'
        and (asset_type = 'native' or asset_type is null)
    ), 0)::numeric(30,7) as native_payment_volume_24h
  from public.pi_chain_operations
  where transaction_successful = true
    and created_at >= now() - interval '24 hours'
),
latest_activity as (
  select created_at
  from public.pi_chain_operations
  order by created_at desc
  limit 1
),
latest_ledger as (
  select
    sequence,
    protocol_version,
    closed_at,
    successful_transaction_count,
    failed_transaction_count
  from public.pi_chain_ledgers
  order by sequence desc
  limit 1
)
select
  'Pi Mainnet'::text as network,
  l.sequence as latest_ledger_sequence,
  l.protocol_version,
  l.closed_at as latest_ledger_closed_at,
  l.successful_transaction_count as latest_ledger_successful_transactions,
  l.failed_transaction_count as latest_ledger_failed_transactions,
  t.transactions_24h,
  t.successful_transactions_24h,
  o.operations_24h,
  o.native_payment_volume_24h,
  a.created_at as latest_indexed_activity_at,
  now() as snapshot_refreshed_at_utc
from tx_stats t
cross join op_stats o
left join latest_activity a on true
left join latest_ledger l on true
with data;

create unique index pi_chain_public_24h_overview_snapshot_network_uidx
  on public.pi_chain_public_24h_overview_snapshot (network);

revoke all on table public.pi_chain_public_24h_overview_snapshot from public, anon, authenticated, service_role;
grant select on table public.pi_chain_public_24h_overview_snapshot to anon, authenticated, service_role;

create or replace view public.pi_chain_public_24h_overview
with (security_invoker = true)
as
select
  network,
  latest_ledger_sequence,
  protocol_version,
  latest_ledger_closed_at,
  latest_ledger_successful_transactions,
  latest_ledger_failed_transactions,
  transactions_24h,
  successful_transactions_24h,
  operations_24h,
  native_payment_volume_24h,
  latest_indexed_activity_at,
  snapshot_refreshed_at_utc
from public.pi_chain_public_24h_overview_snapshot;

revoke all on table public.pi_chain_public_24h_overview from public, anon, authenticated, service_role;
grant select on table public.pi_chain_public_24h_overview to anon, authenticated, service_role;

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
    'refresh materialized view concurrently public.pi_chain_public_24h_overview_snapshot;'
  );
end
$$;

notify pgrst, 'reload schema';
