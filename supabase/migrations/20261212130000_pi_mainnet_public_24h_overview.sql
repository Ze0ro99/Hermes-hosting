-- Expose only bounded, public Pi Mainnet 24-hour aggregates to the anon role.
-- This view intentionally excludes pi_chain_sync_state, which contains private
-- cursor/refresh diagnostics and is not readable by anon. Indexer freshness
-- continues to come from the separately restricted pi_chain_indexer_status view.
-- All source tables retain their existing RLS policies; no table grants or
-- policies are broadened by this migration.

create or replace view public.pi_chain_public_24h_overview
with (security_invoker = true)
as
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
  a.created_at as latest_indexed_activity_at
from tx_stats t
cross join op_stats o
left join latest_activity a on true
left join latest_ledger l on true;

revoke all on table public.pi_chain_public_24h_overview from public, anon, authenticated, service_role;
grant select on table public.pi_chain_public_24h_overview to anon, authenticated, service_role;
