-- Mainnet one-time monthly pass. A grant is possible only after a verified Pi Platform
-- /complete read-back; the RPC is idempotent by payment ID and transaction ID.
create table if not exists public.pi_subscription_entitlements (
  owner_pi_uid text primary key check (length(owner_pi_uid) between 1 and 256),
  plan_key text not null check (plan_key = 'monthly-30d'),
  status text not null default 'active' check (status in ('active','expired')),
  started_at timestamptz not null,
  expires_at timestamptz not null,
  last_payment_id text not null,
  updated_at timestamptz not null default now(),
  constraint pi_subscription_expiry_after_start check (expires_at > started_at)
);

create table if not exists public.pi_subscription_payments (
  payment_id text primary key check (length(payment_id) between 8 and 160),
  txid text not null unique check (length(txid) between 32 and 160),
  owner_pi_uid text not null check (length(owner_pi_uid) between 1 and 256),
  network text not null check (network = 'Pi Network'),
  plan_key text not null check (plan_key = 'monthly-30d'),
  amount_stroops bigint not null check (amount_stroops = 1000),
  completed_at timestamptz not null default now(),
  entitlement_expires_at timestamptz,
  metadata jsonb not null default '{}'::jsonb
);
create index if not exists pi_subscription_payments_owner_completed_idx
  on public.pi_subscription_payments (owner_pi_uid, completed_at desc);

alter table public.pi_subscription_entitlements enable row level security;
alter table public.pi_subscription_payments enable row level security;

revoke all on table public.pi_subscription_entitlements from anon, authenticated;
revoke all on table public.pi_subscription_payments from anon, authenticated;
grant select, insert, update, delete on table public.pi_subscription_entitlements to service_role;
grant select, insert, update, delete on table public.pi_subscription_payments to service_role;

drop policy if exists "service role manages Pi subscription entitlements" on public.pi_subscription_entitlements;
create policy "service role manages Pi subscription entitlements"
  on public.pi_subscription_entitlements for all to service_role using (true) with check (true);
drop policy if exists "service role manages Pi subscription payments" on public.pi_subscription_payments;
create policy "service role manages Pi subscription payments"
  on public.pi_subscription_payments for all to service_role using (true) with check (true);


create or replace function public.pi_subscription_ledger_ready()
returns boolean
language sql
security definer
set search_path = ''
as $function$
  select
    pg_catalog.to_regclass('public.pi_subscription_entitlements') is not null
    and pg_catalog.to_regclass('public.pi_subscription_payments') is not null;
$function$;
revoke all on function public.pi_subscription_ledger_ready() from public, anon, authenticated;
grant execute on function public.pi_subscription_ledger_ready() to service_role;

create or replace function public.grant_pi_monthly_subscription(
  p_pi_uid text,
  p_payment_id text,
  p_txid text,
  p_network text,
  p_amount_stroops bigint,
  p_plan_key text
)
returns table(status text, started_at timestamptz, expires_at timestamptz, was_granted boolean)
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_existing public.pi_subscription_payments%rowtype;
  v_subscription public.pi_subscription_entitlements%rowtype;
  v_now timestamptz := now();
begin
  if p_pi_uid is null or length(p_pi_uid) < 1 or length(p_pi_uid) > 256
     or p_payment_id is null or length(p_payment_id) < 8 or length(p_payment_id) > 160
     or p_txid is null or length(p_txid) < 32 or length(p_txid) > 160
     or p_network <> 'Pi Network'
     or p_amount_stroops <> 1000
     or p_plan_key <> 'monthly-30d' then
    raise exception 'Invalid verified Mainnet monthly payment data';
  end if;

  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(p_pi_uid, 0));

  select * into v_existing
    from public.pi_subscription_payments
   where payment_id = p_payment_id
   for update;

  if found then
    if v_existing.owner_pi_uid <> p_pi_uid or v_existing.txid <> p_txid
       or v_existing.amount_stroops <> p_amount_stroops or v_existing.plan_key <> p_plan_key then
      raise exception 'Payment ID is already bound to a different subscription purchase';
    end if;
    select * into v_subscription
      from public.pi_subscription_entitlements
     where owner_pi_uid = p_pi_uid;
    if not found then
      raise exception 'Existing payment has no entitlement record; manual reconciliation required';
    end if;
    return query select v_subscription.status, v_subscription.started_at, v_subscription.expires_at, false;
    return;
  end if;

  if exists (select 1 from public.pi_subscription_payments where txid = p_txid) then
    raise exception 'Transaction ID is already bound to another payment';
  end if;

  insert into public.pi_subscription_payments (
    payment_id, txid, owner_pi_uid, network, plan_key, amount_stroops, completed_at
  ) values (
    p_payment_id, p_txid, p_pi_uid, p_network, p_plan_key, p_amount_stroops, v_now
  );

  insert into public.pi_subscription_entitlements (
    owner_pi_uid, plan_key, status, started_at, expires_at, last_payment_id, updated_at
  ) values (
    p_pi_uid, p_plan_key, 'active', v_now, v_now + interval '30 days', p_payment_id, v_now
  )
  on conflict (owner_pi_uid) do update
    set plan_key = excluded.plan_key,
        status = 'active',
        started_at = case
          when public.pi_subscription_entitlements.expires_at > v_now
            then public.pi_subscription_entitlements.started_at
          else v_now
        end,
        expires_at = greatest(public.pi_subscription_entitlements.expires_at, v_now) + interval '30 days',
        last_payment_id = excluded.last_payment_id,
        updated_at = v_now
  returning * into v_subscription;

  update public.pi_subscription_payments
     set entitlement_expires_at = v_subscription.expires_at
   where payment_id = p_payment_id;

  return query select v_subscription.status, v_subscription.started_at, v_subscription.expires_at, true;
end;
$function$;

revoke all on function public.grant_pi_monthly_subscription(text,text,text,text,bigint,text) from public, anon, authenticated;
grant execute on function public.grant_pi_monthly_subscription(text,text,text,text,bigint,text) to service_role;
