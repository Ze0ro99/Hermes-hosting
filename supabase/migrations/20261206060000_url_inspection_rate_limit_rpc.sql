-- Private per-Pioneer sliding-window quota for passive URL inspection and paid AI routes.
-- The caller hashes the Pi UID; raw identities are never stored in this table.
create table if not exists public.url_inspection_rate_limits (
  subject_hash text primary key
    check (subject_hash ~ '^[0-9a-f]{64}$'),
  window_started_at timestamptz not null,
  request_count integer not null check (request_count > 0),
  updated_at timestamptz not null default now()
);

comment on table public.url_inspection_rate_limits is
  'Private hashed-subject rate-limit buckets for URL inspection and related AI endpoints.';

alter table public.url_inspection_rate_limits enable row level security;
revoke all on table public.url_inspection_rate_limits from public, anon, authenticated, service_role;

create or replace function public.consume_url_inspection_slot(
  p_subject_hash text,
  p_limit integer,
  p_window_seconds integer
)
returns table(allowed boolean, retry_after_seconds integer)
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_now timestamptz := pg_catalog.clock_timestamp();
  v_window_started_at timestamptz;
  v_request_count integer;
begin
  if p_subject_hash is null
     or p_subject_hash !~ '^[0-9a-f]{64}$'
     or p_limit is null or p_limit < 1 or p_limit > 100
     or p_window_seconds is null or p_window_seconds < 1 or p_window_seconds > 3600 then
    raise exception 'Invalid URL inspection quota parameters'
      using errcode = '22023';
  end if;

  insert into public.url_inspection_rate_limits as current_bucket (
    subject_hash, window_started_at, request_count, updated_at
  )
  values (p_subject_hash, v_now, 1, v_now)
  on conflict (subject_hash) do update
    set window_started_at = case
          when current_bucket.window_started_at <=
               v_now - pg_catalog.make_interval(secs => p_window_seconds)
          then v_now
          else current_bucket.window_started_at
        end,
        request_count = case
          when current_bucket.window_started_at <=
               v_now - pg_catalog.make_interval(secs => p_window_seconds)
          then 1
          else current_bucket.request_count + 1
        end,
        updated_at = v_now
  returning window_started_at, request_count
    into v_window_started_at, v_request_count;

  return query
    select
      v_request_count <= p_limit,
      case
        when v_request_count <= p_limit then 0
        else greatest(
          1,
          ceil(extract(epoch from (
            v_window_started_at + pg_catalog.make_interval(secs => p_window_seconds) - v_now
          )))::integer
        )
      end;
end;
$function$;

comment on function public.consume_url_inspection_slot(text, integer, integer) is
  'Atomically consumes one bounded request slot for a hashed subject; callable only by service_role.';

revoke all on function public.consume_url_inspection_slot(text, integer, integer)
  from public, anon, authenticated;
grant execute on function public.consume_url_inspection_slot(text, integer, integer)
  to service_role;
