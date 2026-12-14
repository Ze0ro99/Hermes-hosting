-- Further reduce Pi Mainnet analytics read cost as the append-only index grows.
-- This migration preserves both public view contracts and SECURITY INVOKER.
--
-- Evidence captured 2026-12-09 against Mainnet using EXPLAIN (without ANALYZE):
--   pi_chain_network_overview estimated cost: 28595.24 -> 18950.91
--   pi_chain_activity_windows estimated cost: 42837.78 -> 33553.51
-- These are planner estimates, not measured execution times or proof that
-- production statement timeouts are resolved. Recheck Postgres logs after release.

create or replace view public.pi_chain_network_overview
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
-- Keep the unbounded latest-activity lookup separate so PostgreSQL can use
-- the created_at index with ORDER BY ... LIMIT 1 instead of forcing op_stats
-- to scan the entire operations table just to compute MAX(created_at).
latest_activity as (
  select created_at
  from public.pi_chain_operations
  order by created_at desc
  limit 1
),
sync_stats as (
  select
    max(last_synced_at) as indexer_last_synced_at,
    count(resource) filter (where sync_status = 'healthy')::integer as healthy_resources,
    count(resource)::integer as total_resources
  from public.pi_chain_sync_state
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
  s.indexer_last_synced_at,
  s.healthy_resources,
  s.total_resources
from tx_stats t
cross join op_stats o
cross join sync_stats s
left join latest_activity a on true
left join latest_ledger l on true;

create or replace view public.pi_chain_activity_windows
with (security_invoker = true)
as
with bounds as (
  select now() as captured_at
),
-- Materialize the successful 24-hour slice once. Metrics, sender rollups and
-- receiver rollups all reuse this bounded set rather than independently
-- rescanning pi_chain_operations three times on every public API read.
operations_24h as materialized (
  select
    o.created_at,
    o.operation_type,
    o.amount,
    o.asset_type,
    o.from_account,
    o.source_account,
    o.to_account
  from public.pi_chain_operations o
  cross join bounds b
  where o.transaction_successful = true
    and o.created_at >= b.captured_at - interval '24 hours'
),
metrics as (
  select
    count(*) filter (
      where o.created_at >= b.captured_at - interval '15 minutes'
    )::bigint as operation_count_15m,
    count(*) filter (
      where o.created_at >= b.captured_at - interval '1 hour'
    )::bigint as operation_count_1h,
    count(*)::bigint as operation_count_24h,

    count(*) filter (
      where o.created_at >= b.captured_at - interval '15 minutes'
        and o.operation_type = 'payment'
    )::bigint as payment_count_15m,
    count(*) filter (
      where o.created_at >= b.captured_at - interval '1 hour'
        and o.operation_type = 'payment'
    )::bigint as payment_count_1h,
    count(*) filter (
      where o.operation_type = 'payment'
    )::bigint as payment_count_24h,

    count(*) filter (
      where o.created_at >= b.captured_at - interval '15 minutes'
        and o.operation_type = 'create_claimable_balance'
    )::bigint as claimable_created_count_15m,
    count(*) filter (
      where o.created_at >= b.captured_at - interval '1 hour'
        and o.operation_type = 'create_claimable_balance'
    )::bigint as claimable_created_count_1h,
    count(*) filter (
      where o.operation_type = 'create_claimable_balance'
    )::bigint as claimable_created_count_24h,

    count(*) filter (
      where o.created_at >= b.captured_at - interval '15 minutes'
        and o.operation_type = 'claim_claimable_balance'
    )::bigint as claimable_claimed_count_15m,
    count(*) filter (
      where o.created_at >= b.captured_at - interval '1 hour'
        and o.operation_type = 'claim_claimable_balance'
    )::bigint as claimable_claimed_count_1h,
    count(*) filter (
      where o.operation_type = 'claim_claimable_balance'
    )::bigint as claimable_claimed_count_24h,

    coalesce(sum(o.amount) filter (
      where o.created_at >= b.captured_at - interval '15 minutes'
        and o.operation_type = 'payment'
        and (o.asset_type = 'native' or o.asset_type is null)
    ), 0)::numeric(30,7) as native_payment_volume_15m,
    coalesce(sum(o.amount) filter (
      where o.created_at >= b.captured_at - interval '1 hour'
        and o.operation_type = 'payment'
        and (o.asset_type = 'native' or o.asset_type is null)
    ), 0)::numeric(30,7) as native_payment_volume_1h,
    coalesce(sum(o.amount) filter (
      where o.operation_type = 'payment'
        and (o.asset_type = 'native' or o.asset_type is null)
    ), 0)::numeric(30,7) as native_payment_volume_24h,

    max(o.created_at) filter (
      where o.created_at >= b.captured_at - interval '15 minutes'
    ) as last_activity_at_15m,
    max(o.created_at) filter (
      where o.created_at >= b.captured_at - interval '1 hour'
    ) as last_activity_at_1h,
    max(o.created_at) as last_activity_at_24h
  from operations_24h o
  cross join bounds b
),
sender_last_seen as (
  select
    coalesce(o.from_account, o.source_account) as account,
    max(o.created_at) as last_seen
  from operations_24h o
  where coalesce(o.from_account, o.source_account) is not null
  group by coalesce(o.from_account, o.source_account)
),
sender_counts as (
  select
    count(*) filter (
      where s.last_seen >= b.captured_at - interval '15 minutes'
    )::bigint as unique_senders_15m,
    count(*) filter (
      where s.last_seen >= b.captured_at - interval '1 hour'
    )::bigint as unique_senders_1h,
    count(*)::bigint as unique_senders_24h
  from sender_last_seen s
  cross join bounds b
),
receiver_last_seen as (
  select
    o.to_account as account,
    max(o.created_at) as last_seen
  from operations_24h o
  where o.to_account is not null
  group by o.to_account
),
receiver_counts as (
  select
    count(*) filter (
      where r.last_seen >= b.captured_at - interval '15 minutes'
    )::bigint as unique_receivers_15m,
    count(*) filter (
      where r.last_seen >= b.captured_at - interval '1 hour'
    )::bigint as unique_receivers_1h,
    count(*)::bigint as unique_receivers_24h
  from receiver_last_seen r
  cross join bounds b
)
select
  v.window_key,
  v.window_started_at,
  v.operation_count,
  v.payment_count,
  v.claimable_created_count,
  v.claimable_claimed_count,
  v.native_payment_volume,
  v.unique_senders,
  v.unique_receivers,
  v.last_activity_at
from metrics m
cross join sender_counts s
cross join receiver_counts r
cross join bounds b
cross join lateral (values
  (
    '15m'::text,
    b.captured_at - interval '15 minutes',
    m.operation_count_15m,
    m.payment_count_15m,
    m.claimable_created_count_15m,
    m.claimable_claimed_count_15m,
    m.native_payment_volume_15m,
    s.unique_senders_15m,
    r.unique_receivers_15m,
    m.last_activity_at_15m
  ),
  (
    '1h'::text,
    b.captured_at - interval '1 hour',
    m.operation_count_1h,
    m.payment_count_1h,
    m.claimable_created_count_1h,
    m.claimable_claimed_count_1h,
    m.native_payment_volume_1h,
    s.unique_senders_1h,
    r.unique_receivers_1h,
    m.last_activity_at_1h
  ),
  (
    '24h'::text,
    b.captured_at - interval '24 hours',
    m.operation_count_24h,
    m.payment_count_24h,
    m.claimable_created_count_24h,
    m.claimable_claimed_count_24h,
    m.native_payment_volume_24h,
    s.unique_senders_24h,
    r.unique_receivers_24h,
    m.last_activity_at_24h
  )
) as v(
  window_key,
  window_started_at,
  operation_count,
  payment_count,
  claimable_created_count,
  claimable_claimed_count,
  native_payment_volume,
  unique_senders,
  unique_receivers,
  last_activity_at
);
