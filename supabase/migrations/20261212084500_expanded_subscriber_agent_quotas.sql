-- Increase per-Pioneer Mainnet workbench capacity for server-verified Premium subscribers.
-- The Edge Function verifies an active paid Pi or verified Hermes entitlement before any action.
-- This migration changes only the subscriber rate-limit ceiling and per-user cooldown.

begin;

alter table public.agent_run_limits
  drop constraint if exists agent_run_limits_daily_count_check;

alter table public.agent_run_limits
  add constraint agent_run_limits_daily_count_check
  check (daily_count >= 1 and daily_count <= 100) not valid;

alter table public.agent_run_limits
  validate constraint agent_run_limits_daily_count_check;

create or replace function public.claim_agent_run_slot(p_owner_pi_uid text)
returns boolean
language plpgsql
security invoker
set search_path = ''
as $function$
declare
  v_claimed boolean := false;
begin
  if p_owner_pi_uid is null or length(p_owner_pi_uid) < 3 or length(p_owner_pi_uid) > 160 then
    return false;
  end if;

  insert into public.agent_run_limits (owner_pi_uid, next_allowed_at, daily_window_started_at, daily_count)
  values (p_owner_pi_uid, now() + interval '10 seconds', now(), 1)
  on conflict (owner_pi_uid) do update
  set
    daily_count = case
      when public.agent_run_limits.daily_window_started_at <= now() - interval '24 hours' then 1
      else public.agent_run_limits.daily_count + 1
    end,
    daily_window_started_at = case
      when public.agent_run_limits.daily_window_started_at <= now() - interval '24 hours' then now()
      else public.agent_run_limits.daily_window_started_at
    end,
    next_allowed_at = now() + interval '10 seconds'
  where public.agent_run_limits.next_allowed_at <= now()
    and (
      public.agent_run_limits.daily_window_started_at <= now() - interval '24 hours'
      or public.agent_run_limits.daily_count < 100
    )
  returning true into v_claimed;

  return coalesce(v_claimed, false);
end;
$function$;

revoke all on function public.claim_agent_run_slot(text) from public, anon, authenticated;
grant execute on function public.claim_agent_run_slot(text) to service_role;

comment on function public.claim_agent_run_slot(text) is
  'Atomic subscriber workbench limiter: 100 simulation runs per 24-hour account window and 10 second minimum interval. Called only by the server-side Edge Function after verifying a paid Pi or verified Hermes entitlement.';

commit;
