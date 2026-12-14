-- Private, owner-scoped Pro analysis history.
-- Raw prompts, wallet data, Pi access tokens and client event payloads are never stored.
create schema if not exists private;

create table if not exists private.pi_user_analysis_history (
  id uuid primary key default gen_random_uuid(),
  owner_pi_uid text not null check (length(btrim(owner_pi_uid)) between 1 and 160),
  analysis_mode text not null check (analysis_mode in ('risk', 'scenario')),
  model_name text not null check (length(btrim(model_name)) between 1 and 120),
  input_sha256 text not null check (input_sha256 ~ '^[0-9a-f]{64}$'),
  payload jsonb not null check (
    jsonb_typeof(payload) = 'object'
    and pg_column_size(payload) <= 65536
  ),
  generated_at timestamptz not null default now(),
  expires_at timestamptz not null default (now() + interval '30 days'),
  constraint pi_user_analysis_history_expiry_valid check (
    expires_at > generated_at
    and expires_at <= generated_at + interval '30 days 5 minutes'
  )
);

create index if not exists pi_user_analysis_history_owner_generated_idx
  on private.pi_user_analysis_history (owner_pi_uid, generated_at desc);

create index if not exists pi_user_analysis_history_expiry_idx
  on private.pi_user_analysis_history (expires_at);

alter table private.pi_user_analysis_history enable row level security;
revoke all on schema private from public, anon, authenticated;
grant usage on schema private to service_role;
revoke all on table private.pi_user_analysis_history from public, anon, authenticated;
grant select, insert on table private.pi_user_analysis_history to service_role;

create or replace function public.record_pi_user_analysis_history(
  p_owner_pi_uid text,
  p_analysis_mode text,
  p_model_name text,
  p_input_sha256 text,
  p_payload jsonb
) returns jsonb
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_id uuid;
  v_generated_at timestamptz;
  v_expires_at timestamptz;
begin
  if p_owner_pi_uid is null or length(btrim(p_owner_pi_uid)) not between 1 and 160 then
    raise exception 'INVALID_PI_OWNER';
  end if;
  if p_analysis_mode is null or p_analysis_mode not in ('risk', 'scenario') then
    raise exception 'INVALID_ANALYSIS_MODE';
  end if;
  if p_model_name is null or length(btrim(p_model_name)) not between 1 and 120 then
    raise exception 'INVALID_ANALYSIS_MODEL';
  end if;
  if p_input_sha256 is null or p_input_sha256 !~ '^[0-9a-f]{64}$' then
    raise exception 'INVALID_INPUT_DIGEST';
  end if;
  if p_payload is null or jsonb_typeof(p_payload) <> 'object' or pg_column_size(p_payload) > 65536 then
    raise exception 'INVALID_ANALYSIS_PAYLOAD';
  end if;

  insert into private.pi_user_analysis_history (
    owner_pi_uid, analysis_mode, model_name, input_sha256, payload
  ) values (
    p_owner_pi_uid, p_analysis_mode, btrim(p_model_name), p_input_sha256, p_payload
  )
  returning id, generated_at, expires_at
  into v_id, v_generated_at, v_expires_at;

  return jsonb_build_object(
    'ok', true,
    'id', v_id,
    'generated_at', v_generated_at,
    'expires_at', v_expires_at
  );
end
$function$;

create or replace function public.list_pi_user_analysis_history(
  p_owner_pi_uid text,
  p_limit integer default 20
) returns table (
  id uuid,
  analysis_mode text,
  model_name text,
  generated_at timestamptz,
  expires_at timestamptz,
  payload jsonb
)
language plpgsql
security definer
set search_path = ''
as $function$
begin
  if p_owner_pi_uid is null or length(btrim(p_owner_pi_uid)) not between 1 and 160 then
    raise exception 'INVALID_PI_OWNER';
  end if;
  if p_limit is null or p_limit not between 1 and 50 then
    raise exception 'INVALID_HISTORY_LIMIT';
  end if;

  return query
    select h.id, h.analysis_mode, h.model_name, h.generated_at, h.expires_at, h.payload
    from private.pi_user_analysis_history h
    where h.owner_pi_uid = p_owner_pi_uid
      and h.expires_at > now()
    order by h.generated_at desc
    limit p_limit;
end
$function$;

revoke all on function public.record_pi_user_analysis_history(text, text, text, text, jsonb) from public, anon, authenticated;
grant execute on function public.record_pi_user_analysis_history(text, text, text, text, jsonb) to service_role;

revoke all on function public.list_pi_user_analysis_history(text, integer) from public, anon, authenticated;
grant execute on function public.list_pi_user_analysis_history(text, integer) to service_role;

comment on table private.pi_user_analysis_history is
  'Private 30-day Pro analysis history keyed by verified Pi UID; accessible only through service_role-backed RPCs.';
comment on function public.record_pi_user_analysis_history(text, text, text, text, jsonb) is
  'Records sanitized model output for an already Pi-authenticated, active-entitlement user. Caller must derive owner UID from the verified server session.';
comment on function public.list_pi_user_analysis_history(text, integer) is
  'Lists non-expired Pro analysis history for a Pi UID supplied only by a verified server-side session.';

-- Expired private history must be physically removed, not merely hidden from reads.
create or replace function public.prune_pi_user_analysis_history()
returns bigint
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_deleted bigint := 0;
begin
  delete from private.pi_user_analysis_history
  where expires_at <= now();

  get diagnostics v_deleted = row_count;
  return v_deleted;
end
$function$;

revoke all on function public.prune_pi_user_analysis_history() from public, anon, authenticated;
grant execute on function public.prune_pi_user_analysis_history() to service_role;

-- Schedule a small daily retention sweep when pg_cron is available.
-- The migration remains safe in projects where pg_cron is not installed.
do $schedule$
declare
  v_job_id bigint;
begin
  if to_regclass('cron.job') is not null
     and to_regprocedure('cron.schedule(text, text, text)') is not null then
    for v_job_id in execute
      'select jobid from cron.job where jobname = $1'
      using 'prune-pi-user-analysis-history'
    loop
      execute 'select cron.unschedule($1)' using v_job_id;
    end loop;

    execute 'select cron.schedule($1, $2, $3)'
      using
        'prune-pi-user-analysis-history',
        '17 3 * * *',
        'select public.prune_pi_user_analysis_history();';
  end if;
end
$schedule$;
