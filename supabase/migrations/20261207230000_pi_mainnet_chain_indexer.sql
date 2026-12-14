-- Read-only Pi Mainnet chain indexer, analytics, and draft proposal pipeline.
-- No private keys, transaction envelopes, signatures, or signing code are stored here.

create table public.pi_chain_ledgers (
  sequence bigint primary key,
  ledger_hash text not null unique,
  previous_ledger_hash text,
  closed_at timestamptz not null,
  successful_transaction_count integer not null default 0,
  failed_transaction_count integer not null default 0,
  operation_count integer not null default 0,
  total_coins numeric(30,7),
  fee_pool numeric(30,7),
  base_fee_stroops bigint,
  protocol_version integer,
  updated_at timestamptz not null default now()
);

create table public.pi_chain_transactions (
  hash text primary key check (hash ~ '^[0-9a-f]{64}$'),
  paging_token numeric(22,0) not null unique,
  ledger_sequence bigint,
  created_at timestamptz not null,
  source_account text,
  successful boolean not null,
  fee_charged_stroops numeric(22,0),
  operation_count integer not null default 0,
  updated_at timestamptz not null default now()
);

create table public.pi_chain_operations (
  id numeric(22,0) primary key,
  paging_token numeric(22,0) not null unique,
  transaction_hash text not null,
  ledger_sequence bigint,
  transaction_successful boolean not null,
  source_account text,
  operation_type text not null,
  operation_type_i integer,
  created_at timestamptz not null,
  from_account text,
  to_account text,
  asset_type text,
  asset_code text,
  asset_issuer text,
  amount numeric(30,7),
  updated_at timestamptz not null default now()
);

create index pi_chain_transactions_created_at_idx on public.pi_chain_transactions (created_at desc);
create index pi_chain_transactions_ledger_idx on public.pi_chain_transactions (ledger_sequence desc);
create index pi_chain_operations_created_at_idx on public.pi_chain_operations (created_at desc);
create index pi_chain_operations_type_created_idx on public.pi_chain_operations (operation_type, created_at desc);
create index pi_chain_operations_transaction_idx on public.pi_chain_operations (transaction_hash);
create index pi_chain_operations_from_created_idx on public.pi_chain_operations (from_account, created_at desc) where from_account is not null;
create index pi_chain_operations_to_created_idx on public.pi_chain_operations (to_account, created_at desc) where to_account is not null;

create table public.pi_chain_sync_state (
  resource text primary key check (resource in ('transactions','operations')),
  last_paging_token numeric(22,0),
  sync_status text not null default 'pending' check (sync_status in ('pending','bootstrapping','healthy','partial','error')),
  last_synced_at timestamptz,
  last_error_code text,
  last_record_count integer not null default 0,
  initial_window_seeded boolean not null default false,
  updated_at timestamptz not null default now()
);

insert into public.pi_chain_sync_state(resource) values ('transactions'),('operations')
on conflict (resource) do nothing;

create table public.pi_chain_indexer_lock (
  lock_id boolean primary key default true check (lock_id),
  lease_token uuid,
  lease_until timestamptz,
  updated_at timestamptz not null default now()
);
insert into public.pi_chain_indexer_lock(lock_id) values (true)
on conflict (lock_id) do nothing;

create table public.pi_chain_proposals (
  proposal_key text primary key,
  proposal_kind text not null check (proposal_kind in ('agent','smart_contract')),
  title text not null,
  summary text not null,
  evidence jsonb not null default '{}'::jsonb,
  confidence numeric(4,3) not null default 0.250 check (confidence >= 0 and confidence <= 1),
  status text not null default 'draft' check (status in ('draft','review','rejected','approved')),
  testnet_enabled boolean not null default false,
  mainnet_enabled boolean not null default false,
  execution_enabled boolean not null default false,
  generated_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index pi_chain_proposals_created_idx on public.pi_chain_proposals (generated_at desc);

alter table public.pi_chain_ledgers enable row level security;
alter table public.pi_chain_transactions enable row level security;
alter table public.pi_chain_operations enable row level security;
alter table public.pi_chain_sync_state enable row level security;
alter table public.pi_chain_indexer_lock enable row level security;
alter table public.pi_chain_proposals enable row level security;

revoke all on public.pi_chain_ledgers, public.pi_chain_transactions,
  public.pi_chain_operations, public.pi_chain_sync_state,
  public.pi_chain_indexer_lock, public.pi_chain_proposals
  from anon, authenticated;

grant select on public.pi_chain_ledgers, public.pi_chain_transactions,
  public.pi_chain_operations, public.pi_chain_proposals to anon, authenticated;
grant select (resource, sync_status, last_synced_at, last_error_code,
  last_record_count, initial_window_seeded, updated_at)
  on public.pi_chain_sync_state to anon, authenticated;
grant all on public.pi_chain_ledgers, public.pi_chain_transactions,
  public.pi_chain_operations, public.pi_chain_sync_state,
  public.pi_chain_indexer_lock, public.pi_chain_proposals to service_role;

create policy pi_chain_ledgers_public_read on public.pi_chain_ledgers
  for select to anon, authenticated using (true);
create policy pi_chain_transactions_public_read on public.pi_chain_transactions
  for select to anon, authenticated using (true);
create policy pi_chain_operations_public_read on public.pi_chain_operations
  for select to anon, authenticated using (true);
create policy pi_chain_sync_status_public_read on public.pi_chain_sync_state
  for select to anon, authenticated using (true);
create policy pi_chain_proposals_public_drafts_read on public.pi_chain_proposals
  for select to anon, authenticated using (
    status in ('draft','review')
    and testnet_enabled = false
    and mainnet_enabled = false
    and execution_enabled = false
  );

create or replace view public.pi_chain_recent_activity
with (security_invoker = true)
as
select
  o.id::text as id,
  o.transaction_hash,
  coalesce(o.ledger_sequence,t.ledger_sequence) as ledger_sequence,
  o.operation_type,
  o.operation_type_i,
  o.created_at,
  o.transaction_successful,
  o.source_account,
  o.from_account,
  o.to_account,
  o.asset_type,
  o.asset_code,
  o.amount,
  t.fee_charged_stroops
from public.pi_chain_operations o
left join public.pi_chain_transactions t on t.hash = o.transaction_hash;

create or replace view public.pi_chain_activity_windows
with (security_invoker = true)
as
with windows(window_key, window_interval) as (
  values ('15m'::text, interval '15 minutes'),
         ('1h'::text, interval '1 hour'),
         ('24h'::text, interval '24 hours')
)
select
  w.window_key,
  now() - w.window_interval as window_started_at,
  count(o.id)::bigint as operation_count,
  count(o.id) filter (where o.operation_type = 'payment')::bigint as payment_count,
  count(o.id) filter (where o.operation_type = 'create_claimable_balance')::bigint as claimable_created_count,
  count(o.id) filter (where o.operation_type = 'claim_claimable_balance')::bigint as claimable_claimed_count,
  coalesce(sum(o.amount) filter (
    where o.operation_type = 'payment'
      and (o.asset_type = 'native' or o.asset_type is null)
  ), 0)::numeric(30,7) as native_payment_volume,
  count(distinct coalesce(o.from_account, o.source_account)) filter (
    where coalesce(o.from_account, o.source_account) is not null
  )::bigint as unique_senders,
  count(distinct o.to_account) filter (where o.to_account is not null)::bigint as unique_receivers,
  max(o.created_at) as last_activity_at
from windows w
left join public.pi_chain_operations o
  on o.created_at >= now() - w.window_interval
 and o.transaction_successful = true
group by w.window_key, w.window_interval;

create or replace view public.pi_chain_network_overview
with (security_invoker = true)
as
select
  'Pi Mainnet'::text as network,
  (select l.sequence from public.pi_chain_ledgers l order by l.sequence desc limit 1) as latest_ledger_sequence,
  (select l.protocol_version from public.pi_chain_ledgers l order by l.sequence desc limit 1) as protocol_version,
  (select l.closed_at from public.pi_chain_ledgers l order by l.sequence desc limit 1) as latest_ledger_closed_at,
  (select l.successful_transaction_count from public.pi_chain_ledgers l order by l.sequence desc limit 1) as latest_ledger_successful_transactions,
  (select l.failed_transaction_count from public.pi_chain_ledgers l order by l.sequence desc limit 1) as latest_ledger_failed_transactions,
  (select count(*)::bigint from public.pi_chain_transactions t where t.created_at >= now() - interval '24 hours') as transactions_24h,
  (select count(*)::bigint from public.pi_chain_transactions t where t.created_at >= now() - interval '24 hours' and t.successful) as successful_transactions_24h,
  (select count(*)::bigint from public.pi_chain_operations o where o.created_at >= now() - interval '24 hours' and o.transaction_successful) as operations_24h,
  (select coalesce(sum(o.amount),0)::numeric(30,7) from public.pi_chain_operations o where o.created_at >= now() - interval '24 hours' and o.transaction_successful and o.operation_type='payment' and (o.asset_type='native' or o.asset_type is null)) as native_payment_volume_24h,
  (select max(o.created_at) from public.pi_chain_operations o) as latest_indexed_activity_at,
  (select max(s.last_synced_at) from public.pi_chain_sync_state s) as indexer_last_synced_at,
  (select count(s.resource)::integer from public.pi_chain_sync_state s where s.sync_status='healthy') as healthy_resources,
  (select count(s.resource)::integer from public.pi_chain_sync_state s) as total_resources;

create or replace view public.pi_chain_indexer_status
with (security_invoker = true)
as
select resource, sync_status, last_synced_at, last_error_code,
       last_record_count, initial_window_seeded, updated_at
from public.pi_chain_sync_state;

grant select on public.pi_chain_recent_activity, public.pi_chain_activity_windows,
  public.pi_chain_network_overview, public.pi_chain_indexer_status to anon, authenticated, service_role;

create or replace function public.verify_pi_mainnet_indexer_trigger(p_candidate text)
returns boolean
language sql
stable
security definer
set search_path = pg_catalog, vault
as $$
  select coalesce(
    p_candidate is not null
    and length(p_candidate) >= 32
    and p_candidate = (
      select ds.decrypted_secret
      from vault.decrypted_secrets ds
      where ds.name = 'pi_mainnet_indexer_cron_secret'
      limit 1
    ),
    false
  );
$$;

create or replace function public.acquire_pi_mainnet_indexer_lock(
  p_lease_token uuid,
  p_lease_seconds integer default 50
)
returns boolean
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
begin
  update public.pi_chain_indexer_lock
     set lease_token = p_lease_token,
         lease_until = clock_timestamp() + make_interval(secs => least(greatest(coalesce(p_lease_seconds,50),10),90)),
         updated_at = clock_timestamp()
   where lock_id = true
     and (lease_until is null or lease_until < clock_timestamp());
  return found;
end;
$$;

create or replace function public.release_pi_mainnet_indexer_lock(p_lease_token uuid)
returns boolean
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
begin
  update public.pi_chain_indexer_lock
     set lease_token = null, lease_until = null, updated_at = clock_timestamp()
   where lock_id = true and lease_token = p_lease_token;
  return found;
end;
$$;

create or replace function public.generate_pi_mainnet_draft_proposals()
returns integer
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
declare
  v_transactions bigint;
  v_operations bigint;
  v_payments bigint;
  v_volume numeric(30,7);
  v_senders bigint;
  v_receivers bigint;
  v_claimable_created bigint;
  v_claimable_claimed bigint;
  v_latest_ledger bigint;
  v_day text := to_char((now() at time zone 'UTC')::date, 'YYYY-MM-DD');
  v_written integer := 0;
  v_evidence jsonb;
begin
  select count(*) into v_transactions
    from public.pi_chain_transactions
   where created_at >= now() - interval '24 hours';
  select count(*),
         count(*) filter (where operation_type='payment'),
         coalesce(sum(amount) filter (
           where operation_type='payment' and (asset_type='native' or asset_type is null)
         ),0),
         count(distinct coalesce(from_account,source_account)) filter (
           where coalesce(from_account,source_account) is not null
         ),
         count(distinct to_account) filter (where to_account is not null),
         count(*) filter (where operation_type='create_claimable_balance'),
         count(*) filter (where operation_type='claim_claimable_balance')
    into v_operations, v_payments, v_volume, v_senders, v_receivers,
         v_claimable_created, v_claimable_claimed
    from public.pi_chain_operations
   where created_at >= now() - interval '24 hours'
     and transaction_successful = true;
  select max(sequence) into v_latest_ledger from public.pi_chain_ledgers;

  if v_transactions = 0 and v_operations = 0 then
    return 0;
  end if;

  v_evidence := jsonb_build_object(
    'network','Pi Mainnet',
    'window','24h',
    'transactions',v_transactions,
    'successfulOperations',v_operations,
    'paymentOperations',v_payments,
    'nativePaymentVolumePi',v_volume,
    'uniqueSenders',v_senders,
    'uniqueReceivers',v_receivers,
    'claimableBalancesCreated',v_claimable_created,
    'claimableBalancesClaimed',v_claimable_claimed,
    'latestLedgerSequence',v_latest_ledger,
    'evidenceSource','Pi Mainnet Horizon public ledger',
    'generatedAt',now()
  );

  insert into public.pi_chain_proposals(
    proposal_key,proposal_kind,title,summary,evidence,confidence,status,
    testnet_enabled,mainnet_enabled,execution_enabled
  ) values (
    'pi-mainnet-agent-payment-flow-'||v_day,
    'agent',
    'مراقب تدفق المدفوعات والتحويلات على Pi Mainnet',
    'مسودة وكيل قراءة فقط يرصد عدد المعاملات والدفعات وحجم التحويلات والحسابات النشطة. لا يرسل معاملات ولا يصنف الحسابات كخطرة دون خط أساس وأدلة مستقلة.',
    v_evidence,
    0.350,'draft',false,false,false
  )
  on conflict (proposal_key) do update set
    summary=excluded.summary,evidence=excluded.evidence,
    confidence=excluded.confidence,updated_at=now();
  v_written := v_written + 1;

  insert into public.pi_chain_proposals(
    proposal_key,proposal_kind,title,summary,evidence,confidence,status,
    testnet_enabled,mainnet_enabled,execution_enabled
  ) values (
    'pi-mainnet-agent-claimable-watch-'||v_day,
    'agent',
    'وكيل متابعة الأرصدة القابلة للمطالبة',
    'مسودة وكيل يراقب إنشاء الأرصدة القابلة للمطالبة والمطالبات بها، ويقارنها بسجل الدفتر. لا يطالب بالأرصدة ولا يتحكم في المحافظ.',
    v_evidence,
    0.300,'draft',false,false,false
  )
  on conflict (proposal_key) do update set
    summary=excluded.summary,evidence=excluded.evidence,
    confidence=excluded.confidence,updated_at=now();
  v_written := v_written + 1;

  if v_payments > 0 then
    insert into public.pi_chain_proposals(
      proposal_key,proposal_kind,title,summary,evidence,confidence,status,
      testnet_enabled,mainnet_enabled,execution_enabled
    ) values (
      'pi-mainnet-contract-payment-receipt-spec-'||v_day,
      'smart_contract',
      'مواصفة مسودة لعقد إيصالات واستحقاقات الدفع',
      'مقترح تصميم غير منشور لعقد يسجل حالة الإيصال والاستحقاق بصورة حتمية. يتطلب إثبات دعم Pi Mainnet الرسمي للعقود وRPC، ومراجعة قانونية وأمنية، وتنفيذاً ناجحاً على Testnet قبل أي قرار نشر.',
      v_evidence,
      0.250,'draft',false,false,false
    )
    on conflict (proposal_key) do update set
      summary=excluded.summary,evidence=excluded.evidence,
      confidence=excluded.confidence,updated_at=now();
    v_written := v_written + 1;
  end if;

  return v_written;
end;
$$;

revoke all on function public.verify_pi_mainnet_indexer_trigger(text) from public, anon, authenticated;
revoke all on function public.acquire_pi_mainnet_indexer_lock(uuid,integer) from public, anon, authenticated;
revoke all on function public.release_pi_mainnet_indexer_lock(uuid) from public, anon, authenticated;
revoke all on function public.generate_pi_mainnet_draft_proposals() from public, anon, authenticated;
grant execute on function public.verify_pi_mainnet_indexer_trigger(text) to service_role;
grant execute on function public.acquire_pi_mainnet_indexer_lock(uuid,integer) to service_role;
grant execute on function public.release_pi_mainnet_indexer_lock(uuid) to service_role;
grant execute on function public.generate_pi_mainnet_draft_proposals() to service_role;

-- Keep the cron credential in Vault; never emit or return its value.
do $vault$
begin
  if not exists (
    select 1 from vault.secrets where name='pi_mainnet_indexer_cron_secret'
  ) then
    perform vault.create_secret(
      encode(gen_random_bytes(32),'hex'),
      'pi_mainnet_indexer_cron_secret',
      'Private invocation credential for the read-only Pi Mainnet chain indexer'
    );
  end if;
end;
$vault$;

do $cron$
begin
  if not exists (
    select 1 from cron.job where jobname='pi-mainnet-chain-indexer'
  ) then
    perform cron.schedule(
      'pi-mainnet-chain-indexer',
      '* * * * *',
      $job$
        select net.http_post(
          url := (select decrypted_secret from vault.decrypted_secrets where name='foresight_mainnet_project_url')
                 || '/functions/v1/pi-mainnet-indexer',
          headers := jsonb_build_object(
            'Content-Type','application/json',
            'apikey',(select decrypted_secret from vault.decrypted_secrets where name='foresight_mainnet_publishable_key'),
            'x-indexer-secret',(select decrypted_secret from vault.decrypted_secrets where name='pi_mainnet_indexer_cron_secret')
          ),
          body := '{}'::jsonb,
          timeout_milliseconds := 15000
        );
      $job$
    );
  end if;
end;
$cron$;

comment on table public.pi_chain_transactions is 'Public Pi Mainnet transaction metadata indexed from Horizon; excludes XDR and signatures.';
comment on table public.pi_chain_operations is 'Public Pi Mainnet operation/movement metadata indexed from Horizon; not application payment ledger.';
comment on table public.pi_chain_proposals is 'Evidence-linked draft ideas generated from public Mainnet observations; execution is explicitly disabled.';
