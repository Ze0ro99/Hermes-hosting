-- Consolidate non-sensitive Mainnet release-readiness probes into one
-- service_role-only RPC to reduce concurrent PostgREST requests during load.
-- The function exposes booleans and one aggregate timestamp only; it never
-- returns payment IDs, transaction IDs, Pioneer UIDs, balances, or creator rows.

create index if not exists pi_subscription_payments_completed_at_idx
  on public.pi_subscription_payments (completed_at asc);

create or replace function public.pi_mainnet_release_readiness_snapshot()
returns jsonb
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_subscription_ledger_ready boolean := false;
  v_creator_rights_registry_ready boolean := false;
  v_payment_evidence_checked boolean := false;
  v_first_completed_at timestamptz := null;
begin
  select
    pg_catalog.to_regclass('public.pi_subscription_entitlements') is not null
    and pg_catalog.to_regclass('public.pi_subscription_payments') is not null
    and pg_catalog.to_regclass('public.pi_subscription_payment_intents') is not null
    and exists (
      select 1
        from pg_catalog.pg_proc p
        join pg_catalog.pg_namespace n on n.oid = p.pronamespace
       where n.nspname = 'public'
         and p.proname = 'record_pi_subscription_payment_intent'
         and pg_catalog.pg_get_function_identity_arguments(p.oid) =
           'p_pi_uid text, p_payment_id text, p_status text, p_txid text, p_wallet_address text, p_metadata jsonb'
    )
  into v_subscription_ledger_ready;

  select pg_catalog.count(*) = 3
    into v_creator_rights_registry_ready
    from (
      values
        ('creator_asset_ownership'::text, 'id'::text),
        ('creator_asset_permissions'::text, 'asset_id'::text),
        ('creator_asset_audit'::text, 'id'::text)
    ) as required(table_name, column_name)
    join pg_catalog.pg_class c
      on c.relname = required.table_name
    join pg_catalog.pg_namespace n
      on n.oid = c.relnamespace
     and n.nspname = 'public'
    join pg_catalog.pg_attribute a
      on a.attrelid = c.oid
     and a.attname = required.column_name
     and a.attnum > 0
     and not a.attisdropped
     and pg_catalog.has_table_privilege('service_role', c.oid, 'SELECT');

  if v_subscription_ledger_ready
     and pg_catalog.has_table_privilege(
       'service_role',
       pg_catalog.to_regclass('public.pi_subscription_payments'),
       'SELECT'
     ) then
    execute
      'select completed_at
         from public.pi_subscription_payments
        order by completed_at asc
        limit 1'
      into v_first_completed_at;
    v_payment_evidence_checked := true;
  end if;

  return pg_catalog.jsonb_build_object(
    'subscription_ledger_ready', v_subscription_ledger_ready,
    'creator_rights_registry_ready', v_creator_rights_registry_ready,
    'payment_evidence_checked', v_payment_evidence_checked,
    'payment_evidence_verified', v_first_completed_at is not null,
    'first_completed_payment_at', v_first_completed_at
  );
end;
$function$;

revoke all on function public.pi_mainnet_release_readiness_snapshot()
  from public, anon, authenticated;
grant execute on function public.pi_mainnet_release_readiness_snapshot()
  to service_role;

notify pgrst, 'reload schema';

comment on function public.pi_mainnet_release_readiness_snapshot() is
  'Returns non-sensitive release-readiness booleans and the first completed Mainnet U2A payment timestamp for server diagnostics. Service_role only; never exposes payment IDs, transaction IDs, Pioneer UIDs, balances, or creator records.';
