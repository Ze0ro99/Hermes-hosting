-- Add covering indexes for the remaining foreign-key columns flagged by
-- the Mainnet database linter. These indexes do not change data or access policy.

create index if not exists agent_catalog_instances_template_id_idx
  on public.agent_catalog_instances(catalog_template_id);

create index if not exists agent_marketplace_rental_entitlements_agent_id_idx
  on public.agent_marketplace_rental_entitlements(agent_id);

create index if not exists agent_marketplace_rental_entitlements_creator_pi_uid_idx
  on public.agent_marketplace_rental_entitlements(creator_pi_uid);

create index if not exists agent_marketplace_sales_agent_id_idx
  on public.agent_marketplace_sales(agent_id);

create index if not exists agent_marketplace_sales_asset_id_idx
  on public.agent_marketplace_sales(asset_id);

create index if not exists agent_marketplace_sales_seller_pi_uid_idx
  on public.agent_marketplace_sales(seller_pi_uid);

create index if not exists creator_asset_audit_asset_id_idx
  on public.creator_asset_audit(asset_id);

create index if not exists creator_asset_permissions_asset_owner_idx
  on public.creator_asset_permissions(asset_id,owner_pi_uid);
