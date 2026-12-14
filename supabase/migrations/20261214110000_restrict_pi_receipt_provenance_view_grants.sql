-- Remove default DML grants that are not needed by public receipt readers.
-- The public contract for this view is SELECT only. The owner-privilege execution
-- model remains deliberate: source payment/intent tables stay private and are not
-- granted to anon/authenticated. Keep the view projection narrow and audited.
revoke all privileges on table public.pi_chain_verified_app_receipts from anon, authenticated;
grant select on table public.pi_chain_verified_app_receipts to anon, authenticated, service_role;
notify pgrst, 'reload schema';
