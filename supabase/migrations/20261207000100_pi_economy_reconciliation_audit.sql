-- Read-only aggregate reconciliation for the internal PFO economy.
-- This function never adjusts balances, creates ledger rows, or exposes Pi UIDs.
create or replace function public.audit_pi_economy_wallet_reconciliation()
returns jsonb
language sql
stable
security invoker
set search_path = ''
as $function$
  with ledger_totals as (
    select
      pi_uid,
      coalesce(sum(pfos_delta), 0)::numeric as pfos_ledger_balance,
      coalesce(sum(pfo_accrued_delta), 0)::numeric as pfo_accrued_ledger_balance,
      count(*)::bigint as ledger_entries
    from public.pi_economy_ledger
    group by pi_uid
  ),
  reconciled as (
    select
      w.pi_uid as wallet_pi_uid,
      l.pi_uid as ledger_pi_uid,
      w.pfos_balance::numeric as wallet_pfos_balance,
      w.pfo_accrued_earnings as wallet_pfo_accrued_balance,
      coalesce(l.pfos_ledger_balance, 0) as pfos_ledger_balance,
      coalesce(l.pfo_accrued_ledger_balance, 0) as pfo_accrued_ledger_balance,
      coalesce(l.ledger_entries, 0) as ledger_entries
    from public.user_wallets as w
    full outer join ledger_totals as l on l.pi_uid = w.pi_uid
  )
  select jsonb_build_object(
    'wallet_accounts',
      count(*) filter (where wallet_pi_uid is not null),
    'ledger_accounts_without_wallet',
      count(*) filter (where wallet_pi_uid is null and ledger_pi_uid is not null),
    'ledger_entries',
      coalesce(sum(ledger_entries), 0),
    'pfos_mismatch_accounts',
      count(*) filter (
        where wallet_pi_uid is not null
          and coalesce(wallet_pfos_balance, 0) <> pfos_ledger_balance
      ),
    'pfo_accrual_mismatch_accounts',
      count(*) filter (
        where wallet_pi_uid is not null
          and coalesce(wallet_pfo_accrued_balance, 0) <> pfo_accrued_ledger_balance
      ),
    'wallet_pfos_total',
      coalesce(sum(wallet_pfos_balance), 0)::text,
    'ledger_pfos_total',
      coalesce(sum(pfos_ledger_balance), 0)::text,
    'wallet_pfo_accrued_total',
      coalesce(sum(wallet_pfo_accrued_balance), 0)::text,
    'ledger_pfo_accrued_total',
      coalesce(sum(pfo_accrued_ledger_balance), 0)::text,
    'balanced',
      count(*) filter (
        where (wallet_pi_uid is null and ledger_pi_uid is not null)
           or (wallet_pi_uid is not null
               and coalesce(wallet_pfos_balance, 0) <> pfos_ledger_balance)
           or (wallet_pi_uid is not null
               and coalesce(wallet_pfo_accrued_balance, 0) <> pfo_accrued_ledger_balance)
      ) = 0
  )
  from reconciled;
$function$;

comment on function public.audit_pi_economy_wallet_reconciliation() is
  'Read-only aggregate reconciliation of PFO point balances and accrued creator PFO accounting credits against the immutable economy ledger. Returns no Pi UIDs and performs no writes.';

revoke all on function public.audit_pi_economy_wallet_reconciliation() from public, anon, authenticated;
grant execute on function public.audit_pi_economy_wallet_reconciliation() to service_role;
