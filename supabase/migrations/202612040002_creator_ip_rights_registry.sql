-- Creator ownership attestations and purpose-specific consent records.
-- This records a Pioneer-authenticated declaration and a hash of the saved agent
-- snapshot. It is not a legal certification, source-code transfer, payment, or licence execution.

create table if not exists public.creator_asset_ownership (
  id uuid primary key default gen_random_uuid(),
  owner_pi_uid text not null check (length(owner_pi_uid) between 3 and 160),
  agent_id uuid not null unique references public.user_agents(id) on delete cascade,
  fingerprint_sha256 text not null check (fingerprint_sha256 ~ '^[0-9a-f]{64}$'),
  attestation_version smallint not null default 1 check (attestation_version = 1),
  status text not null default 'declared' check (status in ('declared','withdrawn','disputed')),
  attested_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint creator_asset_ownership_id_owner_unique unique (id, owner_pi_uid)
);
create index if not exists creator_asset_ownership_owner_created_idx
  on public.creator_asset_ownership(owner_pi_uid, created_at desc);

create table if not exists public.creator_asset_permissions (
  asset_id uuid not null,
  owner_pi_uid text not null,
  scope text not null check (scope in (
    'platform_improvement',
    'ai_training',
    'third_party_rental',
    'commercial_derivative'
  )),
  status text not null check (status in ('granted','revoked')),
  consent_version smallint not null check (consent_version = 1),
  granted_at timestamptz not null,
  revoked_at timestamptz,
  updated_at timestamptz not null default now(),
  primary key (asset_id, scope),
  constraint creator_asset_permissions_owner_fk
    foreign key (asset_id, owner_pi_uid)
    references public.creator_asset_ownership(id, owner_pi_uid)
    on delete cascade,
  constraint creator_asset_permissions_state_check check (
    (status = 'granted' and revoked_at is null)
    or (status = 'revoked' and revoked_at is not null)
  )
);
create index if not exists creator_asset_permissions_owner_idx
  on public.creator_asset_permissions(owner_pi_uid, updated_at desc);

create table if not exists public.creator_asset_audit (
  id uuid primary key default gen_random_uuid(),
  owner_pi_uid text not null check (length(owner_pi_uid) between 3 and 160),
  asset_id uuid references public.creator_asset_ownership(id) on delete set null,
  event_type text not null check (event_type in (
    'ownership_attested',
    'permission_granted',
    'permission_revoked',
    'ownership_withdrawn'
  )),
  scope text check (scope is null or scope in (
    'platform_improvement',
    'ai_training',
    'third_party_rental',
    'commercial_derivative'
  )),
  consent_version smallint check (consent_version is null or consent_version = 1),
  details jsonb not null default '{}'::jsonb check (jsonb_typeof(details) = 'object'),
  created_at timestamptz not null default now()
);
create index if not exists creator_asset_audit_owner_created_idx
  on public.creator_asset_audit(owner_pi_uid, created_at desc);

alter table public.creator_asset_ownership enable row level security;
alter table public.creator_asset_permissions enable row level security;
alter table public.creator_asset_audit enable row level security;

revoke all on table public.creator_asset_ownership from public, anon, authenticated;
revoke all on table public.creator_asset_permissions from public, anon, authenticated;
revoke all on table public.creator_asset_audit from public, anon, authenticated;
grant select, insert, update on table public.creator_asset_ownership to service_role;
grant select, insert, update on table public.creator_asset_permissions to service_role;
grant select, insert on table public.creator_asset_audit to service_role;

drop policy if exists "service role manages creator asset ownership" on public.creator_asset_ownership;
create policy "service role manages creator asset ownership"
  on public.creator_asset_ownership for all to service_role using (true) with check (true);
drop policy if exists "service role manages creator asset permissions" on public.creator_asset_permissions;
create policy "service role manages creator asset permissions"
  on public.creator_asset_permissions for all to service_role using (true) with check (true);
drop policy if exists "service role reads and appends creator asset audit" on public.creator_asset_audit;
create policy "service role reads and appends creator asset audit"
  on public.creator_asset_audit for all to service_role using (true) with check (true);

create or replace function public.register_creator_asset_ownership(
  p_owner_pi_uid text,
  p_agent_id uuid,
  p_fingerprint_sha256 text
) returns uuid
language plpgsql
security invoker
set search_path = pg_catalog, public
as $function$
declare
  v_asset_id uuid;
  v_existing_fingerprint text;
  v_permission record;
begin
  if p_owner_pi_uid is null or length(p_owner_pi_uid) < 3 or length(p_owner_pi_uid) > 160 then
    raise exception 'INVALID_OWNER';
  end if;
  if p_agent_id is null or p_fingerprint_sha256 is null
    or p_fingerprint_sha256 !~ '^[0-9a-f]{64}$' then
    raise exception 'INVALID_ASSET_FINGERPRINT';
  end if;
  if not exists (
    select 1 from public.user_agents a
    where a.id = p_agent_id and a.owner_pi_uid = p_owner_pi_uid and a.status = 'active'
  ) then
    raise exception 'ASSET_NOT_OWNED_OR_INACTIVE';
  end if;

  select a.id, a.fingerprint_sha256
    into v_asset_id, v_existing_fingerprint
  from public.creator_asset_ownership a
  where a.agent_id = p_agent_id and a.owner_pi_uid = p_owner_pi_uid
  for update;

  if v_asset_id is not null and v_existing_fingerprint is distinct from p_fingerprint_sha256 then
    for v_permission in
      select p.scope
      from public.creator_asset_permissions p
      where p.asset_id = v_asset_id and p.owner_pi_uid = p_owner_pi_uid and p.status = 'granted'
      for update
    loop
      update public.creator_asset_permissions
      set status = 'revoked', revoked_at = now(), updated_at = now()
      where asset_id = v_asset_id and owner_pi_uid = p_owner_pi_uid and scope = v_permission.scope;

      insert into public.creator_asset_audit (
        owner_pi_uid, asset_id, event_type, scope, consent_version, details
      ) values (
        p_owner_pi_uid, v_asset_id, 'permission_revoked', v_permission.scope, 1,
        jsonb_build_object('reason', 'snapshot_changed')
      );
    end loop;
  end if;

  insert into public.creator_asset_ownership (
    owner_pi_uid, agent_id, fingerprint_sha256, attestation_version, status, attested_at, updated_at
  )
  values (p_owner_pi_uid, p_agent_id, p_fingerprint_sha256, 1, 'declared', now(), now())
  on conflict (agent_id) do update
  set fingerprint_sha256 = excluded.fingerprint_sha256,
      attestation_version = 1,
      status = 'declared',
      attested_at = now(),
      updated_at = now()
  where public.creator_asset_ownership.owner_pi_uid = excluded.owner_pi_uid
  returning id into v_asset_id;

  if v_asset_id is null then
    raise exception 'ASSET_NOT_OWNED';
  end if;

  insert into public.creator_asset_audit (
    owner_pi_uid, asset_id, event_type, details
  ) values (
    p_owner_pi_uid, v_asset_id, 'ownership_attested',
    jsonb_build_object('fingerprint_sha256', p_fingerprint_sha256, 'attestation_version', 1)
  );

  return v_asset_id;
end;
$function$;

create or replace function public.set_creator_asset_permission(
  p_owner_pi_uid text,
  p_asset_id uuid,
  p_scope text,
  p_granted boolean,
  p_consent_version smallint default 1
) returns boolean
language plpgsql
security invoker
set search_path = pg_catalog, public
as $function$
declare
  v_asset_status text;
  v_current_status text;
begin
  if p_owner_pi_uid is null or length(p_owner_pi_uid) < 3 or length(p_owner_pi_uid) > 160 then
    raise exception 'INVALID_OWNER';
  end if;
  if p_asset_id is null or p_scope is null or p_scope not in (
    'platform_improvement','ai_training','third_party_rental','commercial_derivative'
  ) or p_granted is null or p_consent_version is distinct from 1 then
    raise exception 'INVALID_PERMISSION_REQUEST';
  end if;

  select a.status into v_asset_status
  from public.creator_asset_ownership a
  where a.id = p_asset_id and a.owner_pi_uid = p_owner_pi_uid
  for update;
  if v_asset_status is null then
    raise exception 'ASSET_NOT_OWNED';
  end if;
  if p_granted and v_asset_status <> 'declared' then
    raise exception 'ASSET_NOT_ACTIVE';
  end if;

  select p.status into v_current_status
  from public.creator_asset_permissions p
  where p.asset_id = p_asset_id and p.owner_pi_uid = p_owner_pi_uid and p.scope = p_scope
  for update;

  if p_granted and v_current_status = 'granted' then
    return false;
  end if;
  if not p_granted and v_current_status is distinct from 'granted' then
    return false;
  end if;

  if p_granted then
    insert into public.creator_asset_permissions (
      asset_id, owner_pi_uid, scope, status, consent_version, granted_at, revoked_at, updated_at
    ) values (
      p_asset_id, p_owner_pi_uid, p_scope, 'granted', 1, now(), null, now()
    )
    on conflict (asset_id, scope) do update
    set status = 'granted',
        consent_version = 1,
        granted_at = now(),
        revoked_at = null,
        updated_at = now();
  else
    update public.creator_asset_permissions
    set status = 'revoked', revoked_at = now(), updated_at = now()
    where asset_id = p_asset_id and owner_pi_uid = p_owner_pi_uid and scope = p_scope;
  end if;

  insert into public.creator_asset_audit (
    owner_pi_uid, asset_id, event_type, scope, consent_version
  ) values (
    p_owner_pi_uid, p_asset_id,
    case when p_granted then 'permission_granted' else 'permission_revoked' end,
    p_scope, 1
  );

  return true;
end;
$function$;

create or replace function public.withdraw_creator_asset_ownership(
  p_owner_pi_uid text,
  p_asset_id uuid
) returns boolean
language plpgsql
security invoker
set search_path = pg_catalog, public
as $function$
declare
  v_asset_status text;
  v_permission record;
begin
  if p_owner_pi_uid is null or length(p_owner_pi_uid) < 3 or length(p_owner_pi_uid) > 160 then
    raise exception 'INVALID_OWNER';
  end if;
  if p_asset_id is null then
    raise exception 'INVALID_ASSET';
  end if;

  select a.status into v_asset_status
  from public.creator_asset_ownership a
  where a.id = p_asset_id and a.owner_pi_uid = p_owner_pi_uid
  for update;
  if v_asset_status is null then
    raise exception 'ASSET_NOT_OWNED';
  end if;
  if v_asset_status = 'withdrawn' then
    return false;
  end if;

  update public.creator_asset_ownership
  set status = 'withdrawn', updated_at = now()
  where id = p_asset_id and owner_pi_uid = p_owner_pi_uid;

  for v_permission in
    select p.scope
    from public.creator_asset_permissions p
    where p.asset_id = p_asset_id and p.owner_pi_uid = p_owner_pi_uid and p.status = 'granted'
    for update
  loop
    update public.creator_asset_permissions
    set status = 'revoked', revoked_at = now(), updated_at = now()
    where asset_id = p_asset_id and owner_pi_uid = p_owner_pi_uid and scope = v_permission.scope;

    insert into public.creator_asset_audit (
      owner_pi_uid, asset_id, event_type, scope, consent_version, details
    ) values (
      p_owner_pi_uid, p_asset_id, 'permission_revoked', v_permission.scope, 1,
      jsonb_build_object('reason', 'ownership_withdrawn')
    );
  end loop;

  insert into public.creator_asset_audit (
    owner_pi_uid, asset_id, event_type, details
  ) values (
    p_owner_pi_uid, p_asset_id, 'ownership_withdrawn',
    jsonb_build_object('reason', 'owner_requested')
  );

  return true;
end;
$function$;

revoke all on function public.register_creator_asset_ownership(text, uuid, text) from public, anon, authenticated;
revoke all on function public.set_creator_asset_permission(text, uuid, text, boolean, smallint) from public, anon, authenticated;
revoke all on function public.withdraw_creator_asset_ownership(text, uuid) from public, anon, authenticated;
grant execute on function public.register_creator_asset_ownership(text, uuid, text) to service_role;
grant execute on function public.set_creator_asset_permission(text, uuid, text, boolean, smallint) to service_role;
grant execute on function public.withdraw_creator_asset_ownership(text, uuid) to service_role;

comment on table public.creator_asset_ownership is
  'Private Pioneer ownership attestations for saved agents. Fingerprints are evidence of a recorded snapshot, not legal certification.';
comment on table public.creator_asset_permissions is
  'Private, purpose-specific opt-in grants. Missing or revoked rows do not authorize use.';
comment on table public.creator_asset_audit is
  'Append-only owner-scoped history of ownership attestations and permission changes.';
