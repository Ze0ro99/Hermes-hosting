-- Revoke direct PostgREST execution of trigger-only SECURITY DEFINER functions.
-- They remain executable as triggers attached to creator-owned records.
revoke all on function public.invalidate_creator_asset_on_agent_snapshot_change() from public, anon, authenticated;
revoke all on function public.disable_agent_sale_on_transfer_consent_revocation() from public, anon, authenticated;
