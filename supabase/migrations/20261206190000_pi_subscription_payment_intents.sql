-- Durable server-side order/payment intent record for Pi Mainnet U2A Premium pass.
-- Never expose this ledger to Pioneer clients; only the trusted server role writes it.
create table if not exists public.pi_subscription_payment_intents (
  payment_id text primary key check (length(payment_id) between 8 and 160),
  owner_pi_uid text not null references public.user_wallets(pi_uid) on delete restrict,
  plan_key text not null check (plan_key = 'monthly-30d'),
  amount_stroops bigint not null check (amount_stroops = 1000),
  receiving_wallet_address text not null check (receiving_wallet_address ~ '^G[A-Z2-7]{55}$'),
  payment_metadata jsonb not null check (jsonb_typeof(payment_metadata) = 'object'),
  status text not null check (status in ('approved','completed')),
  txid text unique check (txid is null or length(txid) between 32 and 160),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  completed_at timestamptz,
  check ((status = 'approved' and txid is null and completed_at is null)
      or (status = 'completed' and txid is not null and completed_at is not null))
);

create index if not exists pi_subscription_payment_intents_owner_created_idx
  on public.pi_subscription_payment_intents(owner_pi_uid, created_at desc);

alter table public.pi_subscription_payment_intents enable row level security;
revoke all on public.pi_subscription_payment_intents from public, anon, authenticated;
grant select, insert, update, delete on public.pi_subscription_payment_intents to service_role;

create or replace function public.record_pi_subscription_payment_intent(
  p_pi_uid text,
  p_payment_id text,
  p_status text,
  p_txid text,
  p_wallet_address text,
  p_metadata jsonb
) returns jsonb
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_existing public.pi_subscription_payment_intents%rowtype;
  v_idempotent boolean := false;
begin
  if p_pi_uid is null or length(btrim(p_pi_uid)) not between 3 and 160
     or p_payment_id is null or length(btrim(p_payment_id)) not between 8 and 160
     or p_status not in ('approved','completed')
     or p_wallet_address is null or p_wallet_address !~ '^G[A-Z2-7]{55}$'
     or p_metadata is null or jsonb_typeof(p_metadata) <> 'object'
     or p_metadata->>'app' <> 'foresight-paths-mainnet'
     or p_metadata->>'planKey' <> 'monthly-30d'
     or (p_status = 'completed' and (p_txid is null or length(btrim(p_txid)) not between 32 and 160))
     or (p_status = 'approved' and p_txid is not null) then
    raise exception 'INVALID_PI_SUBSCRIPTION_PAYMENT_INTENT';
  end if;

  insert into public.user_wallets(pi_uid) values (p_pi_uid)
  on conflict (pi_uid) do nothing;

  select * into v_existing
  from public.pi_subscription_payment_intents
  where payment_id = p_payment_id
  for update;

  if found then
    if v_existing.owner_pi_uid is distinct from p_pi_uid
       or v_existing.plan_key is distinct from 'monthly-30d'
       or v_existing.amount_stroops is distinct from 1000
       or v_existing.receiving_wallet_address is distinct from p_wallet_address
       or v_existing.payment_metadata is distinct from p_metadata then
      raise exception 'PI_PAYMENT_INTENT_MISMATCH';
    end if;

    if v_existing.status = 'completed' then
      if p_status = 'completed' and v_existing.txid is distinct from p_txid then
        raise exception 'PI_PAYMENT_INTENT_TXID_MISMATCH';
      end if;
      v_idempotent := true;
    elsif p_status = 'completed' then
      update public.pi_subscription_payment_intents
      set status = 'completed', txid = p_txid, completed_at = now(), updated_at = now()
      where payment_id = p_payment_id;
    else
      v_idempotent := true;
    end if;
  else
    insert into public.pi_subscription_payment_intents(
      payment_id, owner_pi_uid, plan_key, amount_stroops,
      receiving_wallet_address, payment_metadata, status, txid, completed_at
    ) values (
      p_payment_id, p_pi_uid, 'monthly-30d', 1000,
      p_wallet_address, p_metadata, p_status, p_txid,
      case when p_status = 'completed' then now() else null end
    );
  end if;

  return jsonb_build_object(
    'ok', true,
    'idempotent', v_idempotent,
    'payment_id', p_payment_id,
    'status', p_status
  );
end
$function$;

revoke all on function public.record_pi_subscription_payment_intent(text,text,text,text,text,jsonb) from public, anon, authenticated;
grant execute on function public.record_pi_subscription_payment_intent(text,text,text,text,text,jsonb) to service_role;

create or replace function public.pi_subscription_ledger_ready()
returns boolean
language sql
security definer
set search_path = ''
as $function$
  select
    pg_catalog.to_regclass('public.pi_subscription_entitlements') is not null
    and pg_catalog.to_regclass('public.pi_subscription_payments') is not null
    and pg_catalog.to_regclass('public.pi_subscription_payment_intents') is not null
    and exists (
      select 1 from pg_catalog.pg_proc p
      join pg_catalog.pg_namespace n on n.oid = p.pronamespace
      where n.nspname = 'public'
        and p.proname = 'record_pi_subscription_payment_intent'
        and pg_catalog.pg_get_function_identity_arguments(p.oid) =
          'p_pi_uid text, p_payment_id text, p_status text, p_txid text, p_wallet_address text, p_metadata jsonb'
    );
$function$;

revoke all on function public.pi_subscription_ledger_ready() from public, anon, authenticated;
grant execute on function public.pi_subscription_ledger_ready() to service_role;
