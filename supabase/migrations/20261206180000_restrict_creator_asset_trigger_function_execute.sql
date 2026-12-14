-- Trigger-only SECURITY DEFINER functions must not be callable as public RPCs.
-- Existing triggers continue to invoke these functions; direct anon/authenticated
-- EXECUTE grants are not needed and unnecessarily expose privileged entry points.

revoke all on function public.disable_agent_sale_on_transfer_consent_revocation()
  from public, anon, authenticated;
revoke all on function public.invalidate_creator_asset_on_agent_snapshot_change()
  from public, anon, authenticated;

grant execute on function public.disable_agent_sale_on_transfer_consent_revocation()
  to service_role;
grant execute on function public.invalidate_creator_asset_on_agent_snapshot_change()
  to service_role;
