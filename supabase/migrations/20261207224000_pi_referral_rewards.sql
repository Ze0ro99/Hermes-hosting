-- Verified Pi identity referral campaign for Foresight Paths Mainnet.
-- Five newly enrolled, distinct Pi UIDs earn the referrer 30 days of Premium access.
-- This reward is an app entitlement only: it never transfers Pi or PFO.

alter table public.pi_subscription_entitlements
  alter column last_payment_id drop not null;

alter table public.pi_subscription_entitlements
  add column if not exists entitlement_source text not null default 'pi_paid';

do $constraint$
begin
  if not exists (
    select 1 from pg_catalog.pg_constraint
     where conname = 'pi_subscription_entitlement_source_check'
       and conrelid = 'public.pi_subscription_entitlements'::regclass
  ) then
    alter table public.pi_subscription_entitlements
      add constraint pi_subscription_entitlement_source_check
      check (entitlement_source in ('pi_paid', 'referral', 'mixed'));
  end if;
end
$constraint$;

create table if not exists public.pi_referral_profiles (
  pi_uid text primary key check (length(btrim(pi_uid)) between 3 and 160),
  referral_code text not null unique
    check (referral_code ~ '^[A-F0-9]{16}$'),
  created_at timestamptz not null default now()
);

create table if not exists public.pi_referrals (
  referred_pi_uid text primary key
    references public.pi_referral_profiles(pi_uid) on delete restrict,
  referrer_pi_uid text not null
    references public.pi_referral_profiles(pi_uid) on delete restrict,
  referral_code text not null
    references public.pi_referral_profiles(referral_code) on update restrict,
  qualified_at timestamptz not null default now(),
  constraint pi_referrals_no_self_referral check (referred_pi_uid <> referrer_pi_uid)
);

create index if not exists pi_referrals_referrer_qualified_idx
  on public.pi_referrals(referrer_pi_uid, qualified_at desc);

create table if not exists public.pi_referral_rewards (
  id uuid primary key default gen_random_uuid(),
  referrer_pi_uid text not null
    references public.pi_referral_profiles(pi_uid) on delete restrict,
  milestone_number integer not null check (milestone_number > 0),
  qualified_referrals integer not null check (qualified_referrals = milestone_number * 5),
  reward_days integer not null default 30 check (reward_days = 30),
  granted_at timestamptz not null default now(),
  subscription_expires_at timestamptz not null,
  unique (referrer_pi_uid, milestone_number)
);

create index if not exists pi_referral_rewards_owner_granted_idx
  on public.pi_referral_rewards(referrer_pi_uid, granted_at desc);

-- Existing known Pi accounts are enrolled before the campaign opens, so they
-- cannot become "new referrals" by simply opening a shared link after launch.
insert into public.pi_referral_profiles(pi_uid, referral_code)
select known.pi_uid,
       upper(substr(replace(pg_catalog.gen_random_uuid()::text, '-', ''), 1, 16))
  from (
    select pi_uid from public.user_wallets
    union
    select owner_pi_uid from public.pi_subscription_payments
    union
    select owner_pi_uid from public.pi_subscription_payment_intents
    union
    select owner_pi_uid from public.pi_subscription_entitlements
    union
    select owner_pi_uid from public.hermes_subscription_entitlements
    union
    select owner_pi_uid from public.agent_catalog_instances
    union
    select owner_pi_uid from public.agent_marketplace_listings
    union
    select creator_pi_uid from public.agent_marketplace_rental_entitlements
    union
    select renter_pi_uid from public.agent_marketplace_rental_entitlements
    union
    select seller_pi_uid from public.agent_marketplace_sales
    union
    select buyer_pi_uid from public.agent_marketplace_sales
    union
    select owner_pi_uid from public.agent_proposal_votes
    union
    select proposer_pi_uid from public.agent_proposals
    union
    select renter_pi_uid from public.agent_rental_intents
    union
    select owner_pi_uid from public.agent_run_limits
    union
    select owner_pi_uid from public.agent_runs
    union
    select owner_pi_uid from public.agent_subscription_previews
    union
    select owner_pi_uid from public.creator_asset_audit
    union
    select owner_pi_uid from public.creator_asset_ownership
    union
    select owner_pi_uid from public.creator_asset_permissions
    union
    select owner_pi_uid from public.hermes_device_pairing_codes
    union
    select owner_pi_uid from public.hermes_reward_ledger
    union
    select owner_pi_uid from public.hermes_runtime_devices
    union
    select owner_pi_uid from public.hermes_runtime_receipts
    union
    select pi_uid from public.pi_economy_ledger
    union
    select counterparty_pi_uid from public.pi_economy_ledger
    union
    select pi_uid from public.pi_economy_pfo_grants
    union
    select pi_uid from public.pi_economy_reward_approvals
    union
    select owner_pi_uid from public.user_agents
  ) as known
 where known.pi_uid is not null
   and length(btrim(known.pi_uid)) between 3 and 160
on conflict (pi_uid) do nothing;

alter table public.pi_referral_profiles enable row level security;
alter table public.pi_referrals enable row level security;
alter table public.pi_referral_rewards enable row level security;

revoke all on table public.pi_referral_profiles from public, anon, authenticated;
revoke all on table public.pi_referrals from public, anon, authenticated;
revoke all on table public.pi_referral_rewards from public, anon, authenticated;
grant select, insert, update, delete on table public.pi_referral_profiles to service_role;
grant select, insert, update, delete on table public.pi_referrals to service_role;
grant select, insert, update, delete on table public.pi_referral_rewards to service_role;

drop policy if exists "service role manages Pi referral profiles" on public.pi_referral_profiles;
create policy "service role manages Pi referral profiles"
  on public.pi_referral_profiles for all to service_role using (true) with check (true);
drop policy if exists "service role manages Pi referrals" on public.pi_referrals;
create policy "service role manages Pi referrals"
  on public.pi_referrals for all to service_role using (true) with check (true);
drop policy if exists "service role manages Pi referral rewards" on public.pi_referral_rewards;
create policy "service role manages Pi referral rewards"
  on public.pi_referral_rewards for all to service_role using (true) with check (true);

create or replace function public.award_pi_referral_milestones(p_referrer_pi_uid text)
returns integer
language plpgsql
security invoker
set search_path = ''
as $function$
declare
  v_qualified integer;
  v_milestone integer;
  v_awarded integer := 0;
  v_now timestamptz;
  v_started_at timestamptz;
  v_expires_at timestamptz;
  v_rows integer;
begin
  if p_referrer_pi_uid is null or length(btrim(p_referrer_pi_uid)) not between 3 and 160 then
    raise exception 'INVALID_REFERRER_UID';
  end if;

  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(p_referrer_pi_uid, 0));

  select count(*)::integer
    into v_qualified
    from public.pi_referrals
   where referrer_pi_uid = p_referrer_pi_uid;

  loop
    select coalesce(max(milestone_number), 0) + 1
      into v_milestone
      from public.pi_referral_rewards
     where referrer_pi_uid = p_referrer_pi_uid;

    exit when v_qualified < v_milestone * 5;

    v_now := pg_catalog.now();

    insert into public.pi_subscription_entitlements (
      owner_pi_uid, plan_key, status, started_at, expires_at,
      last_payment_id, entitlement_source, updated_at
    ) values (
      p_referrer_pi_uid, 'monthly-30d', 'active', v_now,
      v_now + interval '30 days', null, 'referral', v_now
    )
    on conflict (owner_pi_uid) do update
      set plan_key = 'monthly-30d',
          status = 'active',
          started_at = case
            when public.pi_subscription_entitlements.expires_at > v_now
              then public.pi_subscription_entitlements.started_at
            else v_now
          end,
          expires_at = greatest(public.pi_subscription_entitlements.expires_at, v_now)
                       + interval '30 days',
          entitlement_source = case
            when public.pi_subscription_entitlements.entitlement_source = 'pi_paid' then 'mixed'
            else public.pi_subscription_entitlements.entitlement_source
          end,
          updated_at = v_now
    returning started_at, expires_at into v_started_at, v_expires_at;

    insert into public.pi_referral_rewards (
      referrer_pi_uid, milestone_number, qualified_referrals,
      reward_days, granted_at, subscription_expires_at
    ) values (
      p_referrer_pi_uid, v_milestone, v_milestone * 5,
      30, v_now, v_expires_at
    )
    on conflict (referrer_pi_uid, milestone_number) do nothing;

    get diagnostics v_rows = row_count;
    if v_rows = 0 then
      exit;
    end if;
    v_awarded := v_awarded + 1;
  end loop;

  return v_awarded;
end;
$function$;

revoke all on function public.award_pi_referral_milestones(text) from public, anon, authenticated;
grant execute on function public.award_pi_referral_milestones(text) to service_role;

create or replace function public.register_pi_referral_user(
  p_pi_uid text,
  p_referral_code text default null
)
returns jsonb
language plpgsql
security invoker
set search_path = ''
as $function$
declare
  v_referrer_pi_uid text;
  v_referral_code text := nullif(upper(btrim(coalesce(p_referral_code, ''))), '');
  v_existing boolean;
  v_referral_status text := 'enrolled';
  v_referral_rows integer := 0;
  v_qualified integer := 0;
  v_awards integer := 0;
  v_own_code text;
begin
  if p_pi_uid is null or length(btrim(p_pi_uid)) not between 3 and 160 then
    raise exception 'INVALID_PI_UID';
  end if;

  if v_referral_code is not null then
    if v_referral_code !~ '^[A-F0-9]{16}$' then
      return pg_catalog.jsonb_build_object(
        'ok', false, 'referral_status', 'invalid_code'
      );
    end if;

    select pi_uid into v_referrer_pi_uid
      from public.pi_referral_profiles
     where referral_code = v_referral_code;

    if v_referrer_pi_uid is null then
      return pg_catalog.jsonb_build_object(
        'ok', false, 'referral_status', 'invalid_code'
      );
    end if;

    if v_referrer_pi_uid = p_pi_uid then
      return pg_catalog.jsonb_build_object(
        'ok', false, 'referral_status', 'self_referral'
      );
    end if;

    -- Acquire identity locks in lexical order to avoid cross-referral deadlocks.
    if p_pi_uid < v_referrer_pi_uid then
      perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(p_pi_uid, 0));
      perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(v_referrer_pi_uid, 0));
    else
      perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(v_referrer_pi_uid, 0));
      perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(p_pi_uid, 0));
    end if;
  else
    perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(p_pi_uid, 0));
  end if;

  select exists (
    select 1 from public.pi_referral_profiles where pi_uid = p_pi_uid
  ) into v_existing;

  if v_existing then
    select referral_code into v_own_code
      from public.pi_referral_profiles
     where pi_uid = p_pi_uid;

    if v_referral_code is not null then
      v_referral_status := 'existing_user_not_eligible';
    else
      v_referral_status := 'already_enrolled';
    end if;
  else
    v_own_code := upper(substr(replace(pg_catalog.gen_random_uuid()::text, '-', ''), 1, 16));

    insert into public.pi_referral_profiles(pi_uid, referral_code)
    values (p_pi_uid, v_own_code);

    if v_referral_code is not null then
      insert into public.pi_referrals(
        referred_pi_uid, referrer_pi_uid, referral_code, qualified_at
      ) values (
        p_pi_uid, v_referrer_pi_uid, v_referral_code, pg_catalog.now()
      )
      on conflict (referred_pi_uid) do nothing;

      get diagnostics v_referral_rows = row_count;
      if v_referral_rows = 1 then
        v_referral_status := 'qualified';
        v_awards := public.award_pi_referral_milestones(v_referrer_pi_uid);
      else
        v_referral_status := 'already_referred';
      end if;
    end if;
  end if;

  select count(*)::integer into v_qualified
    from public.pi_referrals
   where referrer_pi_uid = coalesce(v_referrer_pi_uid, p_pi_uid);

  return pg_catalog.jsonb_build_object(
    'ok', true,
    'referral_status', v_referral_status,
    'referral_code', v_own_code,
    'qualified_referrals', v_qualified,
    'awards_granted_now', v_awards
  );
end;
$function$;

revoke all on function public.register_pi_referral_user(text, text) from public, anon, authenticated;
grant execute on function public.register_pi_referral_user(text, text) to service_role;

create or replace function public.get_pi_referral_dashboard(p_pi_uid text)
returns jsonb
language plpgsql
security invoker
set search_path = ''
as $function$
declare
  v_code text;
  v_qualified integer;
  v_awards integer;
  v_days integer;
  v_rewards jsonb;
begin
  if p_pi_uid is null or length(btrim(p_pi_uid)) not between 3 and 160 then
    raise exception 'INVALID_PI_UID';
  end if;

  perform public.register_pi_referral_user(p_pi_uid, null);

  select referral_code into v_code
    from public.pi_referral_profiles
   where pi_uid = p_pi_uid;

  select count(*)::integer into v_qualified
    from public.pi_referrals
   where referrer_pi_uid = p_pi_uid;

  select count(*)::integer, coalesce(sum(reward_days), 0)::integer
    into v_awards, v_days
    from public.pi_referral_rewards
   where referrer_pi_uid = p_pi_uid;

  select coalesce(
    pg_catalog.jsonb_agg(
      pg_catalog.jsonb_build_object(
        'milestone', milestone_number,
        'qualifiedReferrals', qualified_referrals,
        'rewardDays', reward_days,
        'grantedAt', granted_at,
        'subscriptionExpiresAt', subscription_expires_at
      ) order by milestone_number desc
    ),
    '[]'::jsonb
  ) into v_rewards
  from public.pi_referral_rewards
  where referrer_pi_uid = p_pi_uid;

  return pg_catalog.jsonb_build_object(
    'referralCode', v_code,
    'qualifiedReferrals', v_qualified,
    'progressInCurrentMilestone', v_qualified % 5,
    'remainingToNextReward', 5 - (v_qualified % 5),
    'milestonesGranted', v_awards,
    'freeDaysAwarded', v_days,
    'rewards', v_rewards
  );
end;
$function$;

revoke all on function public.get_pi_referral_dashboard(text) from public, anon, authenticated;
grant execute on function public.get_pi_referral_dashboard(text) to service_role;
