-- Persist only non-reversible transaction provenance fingerprints.
-- Raw memo text, signatures and envelope XDR are intentionally never stored.

alter table public.pi_chain_transactions
  add column if not exists memo_type text,
  add column if not exists memo_sha256 text,
  add column if not exists signature_count smallint not null default 0,
  add column if not exists signatures_sha256 text,
  add column if not exists provenance_checked_at timestamptz;

do $$
begin
  alter table public.pi_chain_transactions
    add constraint pi_chain_transactions_memo_type_check
    check (memo_type is null or memo_type in ('none','text','id','hash','return'));
exception when duplicate_object then null;
end $$;

do $$
begin
  alter table public.pi_chain_transactions
    add constraint pi_chain_transactions_memo_sha256_check
    check (memo_sha256 is null or memo_sha256 ~ '^[0-9a-f]{64}$');
exception when duplicate_object then null;
end $$;

do $$
begin
  alter table public.pi_chain_transactions
    add constraint pi_chain_transactions_signature_count_check
    check (signature_count between 0 and 20);
exception when duplicate_object then null;
end $$;

do $$
begin
  alter table public.pi_chain_transactions
    add constraint pi_chain_transactions_signatures_sha256_check
    check (signatures_sha256 is null or signatures_sha256 ~ '^[0-9a-f]{64}$');
exception when duplicate_object then null;
end $$;

create index if not exists pi_chain_transactions_provenance_pending_idx
  on public.pi_chain_transactions (provenance_checked_at)
  where provenance_checked_at is null;

-- Keep the new fingerprints private on the base chain table. Existing public
-- observatory views only need the legacy columns below; the sanitized receipt
-- view is the only public surface that returns proof fingerprints.
revoke select on public.pi_chain_transactions from anon, authenticated;
grant select (
  hash,
  paging_token,
  ledger_sequence,
  created_at,
  source_account,
  successful,
  fee_charged_stroops,
  operation_count,
  updated_at
) on public.pi_chain_transactions to anon, authenticated;

create index if not exists pi_subscription_payments_txid_provenance_idx
  on public.pi_subscription_payments (txid)
  where txid is not null and completed_at is not null;

-- A deliberately narrow, sanitized view. It does not expose payment_id, owner_pi_uid,
-- plan data or arbitrary payment metadata. The view runs with its owner privileges
-- because source receipt tables are service_role-only; it emits only public chain
-- identifiers and proof fingerprints for exact, completed app receipts.
create or replace view public.pi_chain_verified_app_receipts
with (security_barrier = true)
as
select distinct
  o.transaction_hash,
  coalesce(o.ledger_sequence, t.ledger_sequence) as ledger_sequence,
  o.created_at,
  o.source_account,
  o.from_account,
  o.to_account,
  o.asset_type,
  o.amount,
  t.memo_type,
  t.memo_sha256,
  t.signature_count,
  t.signatures_sha256,
  t.provenance_checked_at
from public.pi_subscription_payments p
join public.pi_subscription_payment_intents i
  on i.payment_id = p.payment_id
join public.pi_chain_transactions t
  on lower(t.hash) = lower(p.txid)
join public.pi_chain_operations o
  on lower(o.transaction_hash) = lower(t.hash)
where p.network = 'Pi Network'
  and p.completed_at is not null
  and p.txid is not null
  and p.amount_stroops > 0
  and i.status = 'completed'
  and i.receiving_wallet_address is not null
  and t.successful is true
  and t.signature_count > 0
  and t.signatures_sha256 is not null
  and t.provenance_checked_at is not null
  and o.transaction_successful is true
  and o.operation_type = 'payment'
  and o.asset_type = 'native'
  and o.to_account = i.receiving_wallet_address
  and o.amount * 10000000 = p.amount_stroops::numeric;

comment on view public.pi_chain_verified_app_receipts is
  'Sanitized app receipt provenance; exact completed Pi U2A receipt joined to a successful signed native payment with matching destination and stroops amount. Memo/signature values are represented by SHA-256 fingerprints only.';

grant select on public.pi_chain_verified_app_receipts to anon, authenticated, service_role;
notify pgrst, 'reload schema';
