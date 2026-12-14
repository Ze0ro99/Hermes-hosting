-- Throttle the expensive evidence-derived Pi Mainnet proposal refresh.
-- The indexer runs every minute. Proposal aggregation scans the recent operation
-- window and performs sender/receiver distinct counts; it is an optional,
-- draft-only side task and must not run on every cursor-sync cycle.
--
-- This guard is acquired in its own RPC transaction before the proposal RPC.
-- Therefore, a timeout in generate_pi_mainnet_draft_proposals() cannot roll back
-- the guard and cause the same expensive query to be retried every minute.

create table public.pi_chain_proposal_refresh_guard (
  singleton boolean primary key default true check (singleton),
  last_attempt_at timestamptz,
  updated_at timestamptz not null default now()
);

insert into public.pi_chain_proposal_refresh_guard(singleton)
values (true)
on conflict (singleton) do nothing;

alter table public.pi_chain_proposal_refresh_guard enable row level security;

revoke all on public.pi_chain_proposal_refresh_guard from public, anon, authenticated;
grant all on public.pi_chain_proposal_refresh_guard to service_role;

create or replace function public.acquire_pi_mainnet_proposal_refresh(
  p_min_interval_seconds integer default 900
)
returns boolean
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
begin
  update public.pi_chain_proposal_refresh_guard
     set last_attempt_at = clock_timestamp(),
         updated_at = clock_timestamp()
   where singleton = true
     and (
       last_attempt_at is null
       or last_attempt_at <= clock_timestamp() - make_interval(
         secs => least(greatest(coalesce(p_min_interval_seconds, 900), 60), 3600)
       )
     );

  return found;
end;
$$;

revoke all on function public.acquire_pi_mainnet_proposal_refresh(integer)
  from public, anon, authenticated;
grant execute on function public.acquire_pi_mainnet_proposal_refresh(integer)
  to service_role;

comment on table public.pi_chain_proposal_refresh_guard is
  'Private throttle state for the read-only, draft-only Pi Mainnet proposal aggregation. Does not authorize agent execution or settlement.';
comment on function public.acquire_pi_mainnet_proposal_refresh(integer) is
  'Atomically allows at most one proposal aggregation per configured interval; service_role only.';
