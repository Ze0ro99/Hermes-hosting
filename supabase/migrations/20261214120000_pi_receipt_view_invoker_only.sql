-- Stop executing the verified receipt view with its owner's privileges.
-- Only the server-side Mainnet activity route may query this projection with the
-- server-only Supabase secret/service-role key. Source payment and intent tables
-- remain private; the browser/publishable key receives no direct view access.
alter view public.pi_chain_verified_app_receipts
  set (security_invoker = true);

revoke all privileges on table public.pi_chain_verified_app_receipts
  from public, anon, authenticated;

grant select on table public.pi_chain_verified_app_receipts
  to service_role;

notify pgrst, 'reload schema';
