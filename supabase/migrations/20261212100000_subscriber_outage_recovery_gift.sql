-- Idempotent three-day recovery extension for active, paid Pi Mainnet monthly passes.
-- This exact migration was applied to Mainnet on 2026-12-12 before being committed.
create table if not exists public.subscription_entitlement_gifts (
  campaign_key text not null,
  owner_pi_uid text not null check (length(owner_pi_uid) between 1 and 256),
  gift_kind text not null check (gift_kind = 'pi_paid_subscription_extension'),
  payment_id text not null,
  granted_days integer not null check (granted_days = 3),
  expires_at_before timestamptz not null,
  expires_at_after timestamptz not null,
  granted_at timestamptz not null default now(),
  primary key (campaign_key, owner_pi_uid),
  constraint subscription_entitlement_gift_expiry_check
    check (expires_at_after = expires_at_before + interval '3 days')
);

comment on table public.subscription_entitlement_gifts is
  'Private, idempotent audit log for explicit subscription recovery gifts; does not represent a Pi payment.';

alter table public.subscription_entitlement_gifts enable row level security;
revoke all on table public.subscription_entitlement_gifts from public, anon, authenticated;
grant select, insert, update, delete on table public.subscription_entitlement_gifts to service_role;
drop policy if exists "service role manages subscription entitlement gifts" on public.subscription_entitlement_gifts;
create policy "service role manages subscription entitlement gifts"
  on public.subscription_entitlement_gifts for all to service_role
  using (true) with check (true);

with eligible as materialized (
  select owner_pi_uid, last_payment_id, expires_at
  from public.pi_subscription_entitlements
  where plan_key = 'monthly-30d'
    and status = 'active'
    and expires_at > now()
    and last_payment_id is not null
  for update
),
new_gifts as (
  insert into public.subscription_entitlement_gifts (
    campaign_key, owner_pi_uid, gift_kind, payment_id, granted_days,
    expires_at_before, expires_at_after
  )
  select
    'subscriber-outage-recovery-2026-12-12',
    owner_pi_uid,
    'pi_paid_subscription_extension',
    last_payment_id,
    3,
    expires_at,
    expires_at + interval '3 days'
  from eligible
  on conflict (campaign_key, owner_pi_uid) do nothing
  returning owner_pi_uid, payment_id, expires_at_before, expires_at_after
),
extended as (
  update public.pi_subscription_entitlements e
  set expires_at = g.expires_at_after,
      updated_at = now()
  from new_gifts g
  where e.owner_pi_uid = g.owner_pi_uid
    and e.expires_at = g.expires_at_before
  returning e.owner_pi_uid, e.last_payment_id, e.expires_at
)
update public.pi_subscription_payments p
set entitlement_expires_at = x.expires_at
from extended x
where p.payment_id = x.last_payment_id
  and p.owner_pi_uid = x.owner_pi_uid;
