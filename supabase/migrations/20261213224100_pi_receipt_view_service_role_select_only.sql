-- Limit the server-only receipt provenance projection to the one operation
-- used by the Mainnet activity route. The service_role retains SELECT only on
-- this view; it continues to have its normal elevated platform role elsewhere.
revoke all privileges on table public.pi_chain_verified_app_receipts
  from service_role;

grant select on table public.pi_chain_verified_app_receipts
  to service_role;

notify pgrst, 'reload schema';
