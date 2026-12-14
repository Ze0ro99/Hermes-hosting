import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  creatorAgentFingerprintPayload,
  hashCreatorAgentFingerprint,
  isCreatorAssetPermissionScope,
} from '../supabase/functions/agent-workbench/creator-rights.mjs';

const root = new URL('../', import.meta.url);
const migration = readFileSync(new URL('supabase/migrations/202612040002_creator_ip_rights_registry.sql', root), 'utf8');
const saleMigration = readFileSync(new URL('supabase/migrations/20261206150000_agent_marketplace_pfo_sales.sql', root), 'utf8');
const edge = readFileSync(new URL('supabase/functions/agent-workbench/index.ts', root), 'utf8');
const panel = readFileSync(new URL('components/CreatorRightsPanel.tsx', root), 'utf8');
const marketplacePanel = readFileSync(new URL('components/AgentMarketplacePanel.tsx', root), 'utf8');

const agent = {
  id: '11111111-1111-4111-8111-111111111111',
  template_key: 'news-source-verifier',
  name: 'Source guardian',
  mission: 'Compare publication dates and independent source evidence.',
};

test('creator permission scopes are explicit and reject arbitrary execution permissions', () => {
  assert.equal(isCreatorAssetPermissionScope('platform_improvement'), true);
  assert.equal(isCreatorAssetPermissionScope('ai_training'), true);
  assert.equal(isCreatorAssetPermissionScope('third_party_rental'), true);
  assert.equal(isCreatorAssetPermissionScope('commercial_derivative'), true);
  assert.equal(isCreatorAssetPermissionScope('permanent_transfer'), true);
  assert.equal(isCreatorAssetPermissionScope('execute_shell'), false);
  assert.equal(isCreatorAssetPermissionScope('wallet_transfer'), false);
  assert.equal(isCreatorAssetPermissionScope(null), false);
});

test('agent fingerprint is stable, SHA-256 sized, and changes when the saved snapshot changes', async () => {
  const payload = creatorAgentFingerprintPayload(agent);
  assert.match(payload, /foresight.creator-agent.snapshot.v1/);
  const first = await hashCreatorAgentFingerprint(agent);
  const repeated = await hashCreatorAgentFingerprint({ ...agent });
  const changed = await hashCreatorAgentFingerprint({ ...agent, mission: 'A changed saved mission.' });
  assert.match(first, /^[0-9a-f]{64}$/);
  assert.equal(first, repeated);
  assert.notEqual(first, changed);
  assert.equal(payload.includes(agent.mission), true);
});

test('fingerprint payload rejects missing or oversized agent fields', () => {
  assert.throws(() => creatorAgentFingerprintPayload({ ...agent, mission: '' }), /INVALID_AGENT_SNAPSHOT/);
  assert.throws(() => creatorAgentFingerprintPayload({ ...agent, mission: 'x'.repeat(1201) }), /INVALID_AGENT_SNAPSHOT/);
});

test('creator ownership and consent tables are private to the service role', () => {
  assert.match(migration, /alter table public\.creator_asset_ownership enable row level security/i);
  assert.match(migration, /alter table public\.creator_asset_permissions enable row level security/i);
  assert.match(migration, /alter table public\.creator_asset_audit enable row level security/i);
  assert.match(migration, /revoke all on table public\.creator_asset_ownership from public, anon, authenticated/i);
  assert.match(migration, /revoke all on table public\.creator_asset_permissions from public, anon, authenticated/i);
  assert.match(migration, /grant select, insert on table public\.creator_asset_audit to service_role/i);
  assert.match(migration, /grant execute on function public\.set_creator_asset_permission\(text, uuid, text, boolean, smallint\) to service_role/i);
  assert.doesNotMatch(migration, /grant[^;]*creator_asset_[^;]*\bto\s+(?:anon|authenticated)\b/i);
});

test('ownership RPC verifies that the active saved agent belongs to the authenticated Pioneer UID', () => {
  assert.match(migration, /where a\.id = p_agent_id and a\.owner_pi_uid = p_owner_pi_uid and a\.status = 'active'/i);
  assert.match(migration, /fingerprint_sha256 !~ '\^\[0-9a-f\]\{64\}\$'/i);
  assert.match(migration, /on conflict \(agent_id\) do update/i);
  assert.match(migration, /v_existing_fingerprint is distinct from p_fingerprint_sha256/i);
  assert.match(migration, /jsonb_build_object\('reason', 'snapshot_changed'\)/i);
  assert.match(migration, /'ownership_attested'/i);
});

test('permission RPC restricts scopes, enforces asset ownership, and writes grant/revoke audit events', () => {
  assert.match(migration, /'platform_improvement','ai_training','third_party_rental','commercial_derivative'/i);
  assert.match(saleMigration, /'commercial_derivative','permanent_transfer'/i);
  assert.match(migration, /where a\.id = p_asset_id and a\.owner_pi_uid = p_owner_pi_uid/i);
  assert.match(migration, /'permission_granted' else 'permission_revoked'/i);
  assert.match(migration, /if p_granted and v_asset_status <> 'declared' then/i);
});

test('Edge Function dispatches rights actions only after server-side Pi token verification', () => {
  assert.match(edge, /const user = await verifyPiToken\(tokenMatch\[1\]\.trim\(\)\)/);
  assert.match(edge, /case "creator_assets_list":[\s\S]*?listCreatorAssets\(admin, user\.uid\)/);
  assert.match(edge, /case "creator_asset_register":[\s\S]*?registerCreatorAsset\(admin, user\.uid, body\)/);
  assert.match(edge, /case "creator_asset_permission_set":[\s\S]*?setCreatorAssetPermission\(admin, user\.uid, body\)/);
  assert.match(edge, /\.eq\("owner_pi_uid", uid\)/);
  assert.match(edge, /case "creator_asset_withdraw":[\s\S]*?withdrawCreatorAssetOwnership\(admin, user\.uid, body\)/);
  assert.match(edge, /admin\.from\("creator_asset_audit"\)[\s\S]*?\.eq\("owner_pi_uid", uid\)/);
});

test('creator UI exposes five locales, requires an ownership attestation, and keeps permissions revocable', () => {
  for (const locale of ['en:', 'ar:', 'fr:', 'id:', 'vi:']) assert.ok(panel.includes(locale));
  assert.match(panel, /checked=\{confirmed\}/);
  assert.match(panel, /disabled=\{!token \|\| !registryAvailable \|\| !activeAgentId \|\| !confirmed/);
  assert.match(panel, /onPermissionChange\(assetId, scope, granted\)/);
  assert.match(panel, /copy\.revoke/);
  assert.match(panel, /registryAvailable/);
  assert.match(panel, /disabled=\{!token \|\| !registryAvailable/);
  assert.match(panel, /Permanent sale transfers the saved-agent record inside this application|إذن البيع الدائم ينقل سجل الوكيل داخل التطبيق فقط/);
  assert.match(panel, /copy\.withdrawWarning/);
  assert.match(panel, /permanent_transfer/);
  assert.match(panel, /eventOwnershipTransferred/);
  assert.match(panel, /copy\.confirmWithdraw/);
  assert.match(panel, /asset\.activity\.slice\(0, 8\)/);
});

test('creator marketplace stays available while the separate ownership migration is pending', () => {
  const marketplace = readFileSync(new URL('components/AgentMarketplacePanel.tsx', root), 'utf8');
  assert.match(marketplace, /call\(accessToken, 'marketplace_browse'\)/);
  assert.match(marketplace, /call\(accessToken, 'marketplace_my_listings'\)/);
  assert.match(marketplace, /try\s*\{\s*const rights = await call\(accessToken, 'creator_assets_list'\)/);
  assert.match(marketplace, /catch\s*\{\s*setCreatorAssets\(\[\]\);\s*setCreatorRightsAvailable\(false\);/);
  assert.match(marketplace, /registryAvailable=\{creatorRightsAvailable === true\}/);
  assert.match(marketplace, /registryChecked=\{creatorRightsAvailable !== null\}/);
  assert.match(marketplace, /import type \{ CreatorAsset, CreatorAssetPermissionScope \} from '\.\/creator-rights-types'/);
  assert.doesNotMatch(marketplace, /OwnedAgent.*creator-rights-types/);
});

test('ownership withdrawal revokes all active permissions and records the owner request', () => {
  assert.match(migration, /create or replace function public\.withdraw_creator_asset_ownership\(\s*p_owner_pi_uid text,\s*p_asset_id uuid\s*\)/i);
  assert.match(migration, /set status = 'withdrawn', updated_at = now\(\)/i);
  assert.match(migration, /jsonb_build_object\('reason', 'ownership_withdrawn'\)/i);
  assert.match(migration, /'ownership_withdrawn'/i);
  assert.match(migration, /grant execute on function public\.withdraw_creator_asset_ownership\(text, uuid\) to service_role/i);
});

test('owner-facing activity history is capped and the withdrawal action remains owner-scoped', () => {
  assert.match(edge, /\.in\("asset_id", assetIds\)[\s\S]*?\.order\("created_at", \{ ascending: false \}\)\.limit\(200\)/);
  assert.match(edge, /p_owner_pi_uid: uid,[\s\S]*?p_asset_id: assetId/);
  assert.match(marketplacePanel, /call\(token, 'creator_asset_withdraw', \{ assetId \}\)/);
});


test('permanent-transfer permission is explicit, revocable, and disables an enabled sale immediately', () => {
  assert.match(saleMigration, /creator_asset_permissions_scope_check/);
  assert.match(saleMigration, /'commercial_derivative','permanent_transfer'/);
  assert.match(saleMigration, /disable_agent_sale_on_transfer_consent_revocation/);
  assert.match(saleMigration, /old\.scope = 'permanent_transfer' and old\.status = 'granted' and new\.status = 'revoked'/);
  assert.match(saleMigration, /sale_enabled = false/);
  assert.match(saleMigration, /PERMANENT_TRANSFER_CONSENT_REQUIRED/);
});

test('marketplace sale transfers only an owned saved-agent record after all active rentals end', () => {
  assert.match(saleMigration, /create table if not exists public\.agent_marketplace_sales/);
  assert.match(saleMigration, /seller_pi_uid text not null/);
  assert.match(saleMigration, /buyer_pi_uid text not null/);
  assert.match(saleMigration, /agent_id uuid not null references public\.user_agents/);
  assert.match(saleMigration, /where e\.listing_id=p_listing_id and e\.status='active'/);
  assert.match(saleMigration, /ACTIVE_RENTALS_BLOCK_SALE/);
  assert.match(saleMigration, /where id=v_agent_id and owner_pi_uid=v_seller_pi_uid/);
  assert.match(saleMigration, /set owner_pi_uid=p_buyer_pi_uid/);
  assert.match(saleMigration, /ownership_transferred/);
  assert.match(saleMigration, /permanent_transfer/);
});

test('editing an attested agent snapshot marks ownership disputed and invalidates all consents', () => {
  assert.match(saleMigration, /create or replace function public\.invalidate_creator_asset_on_agent_snapshot_change/);
  assert.match(saleMigration, /after update of template_key,name,mission on public\.user_agents/);
  assert.match(saleMigration, /set status='disputed'/);
  assert.match(saleMigration, /ownership_disputed/);
  assert.match(saleMigration, /permission_revoked/);
  assert.match(saleMigration, /disable_agent_sale_on_transfer_consent_revocation/);
  assert.match(saleMigration, /reason','snapshot_changed'/);
});

test('permanent PFO sale burns buyer points, accrues seller value as PFO accounting, and is idempotent', () => {
  assert.match(saleMigration, /'marketplace_sale'/);
  assert.match(saleMigration, /pfos_balance=pfos_balance-v_price_pfos/);
  assert.match(saleMigration, /pfo_accrued_earnings=public\.user_wallets\.pfo_accrued_earnings\+excluded\.pfo_accrued_earnings/);
  assert.match(saleMigration, /'marketplace_sale_earning'/);
  assert.match(saleMigration, /total_pfos_burned=total_pfos_burned\+v_price_pfos/);
  assert.match(saleMigration, /pfo_points_burned/);
  assert.match(saleMigration, /IDEMPOTENCY_KEY_REUSED/);
  assert.match(saleMigration, /for update of l,p,a,own/);
  assert.match(saleMigration, /on conflict \(pi_uid,idempotency_key\) do nothing/);
  assert.match(saleMigration, /not an on-chain/i);
});

test('seller-selected PFO sale price is auto-capped at 15 percent and demand uses 30-day activity', () => {
  assert.match(saleMigration, /seller_markup_cap_bps/);
  assert.match(saleMigration, /v_cap:=ceil\(v_reference\*\(10000\+v_policy\.seller_markup_cap_bps\)\/10000\)/);
  assert.match(saleMigration, /v_final:=least\(v_pricing\.sale_seller_price_pfos::numeric,v_cap\)/);
  assert.match(saleMigration, /e\.created_at>=now\(\)-interval '30 days'/);
  assert.match(saleMigration, /s\.created_at>=now\(\)-interval '30 days'/);
  assert.match(saleMigration, /agent_marketplace_sale_price_history/);
});

test('sale is authenticated through Pi identity, shown as a separate listing option, and remains distinct from rental', async () => {
  const edge = readFileSync(new URL('../supabase/functions/agent-workbench/index.ts', import.meta.url), 'utf8');
  const ui = readFileSync(new URL('../components/AgentMarketplacePanel.tsx', import.meta.url), 'utf8');
  const rights = readFileSync(new URL('../components/CreatorRightsPanel.tsx', import.meta.url), 'utf8');
  assert.match(edge, /case "marketplace_buy_pfos":[\s\S]*?marketplaceBuyPfos\(admin, user\.uid, user\.username, body\)/);
  assert.match(edge, /p_buyer_pi_uid: uid/);
  assert.match(edge, /p_sale_enabled: saleEnabled/);
  assert.match(edge, /PERMANENT_TRANSFER_CONSENT_REQUIRED/);
  assert.match(ui, /marketplace_buy_pfos/);
  assert.match(ui, /purchaseWithPfos/);
  assert.match(ui, /saleEnabled/);
  assert.match(ui, /salePricePfos/);
  assert.match(ui, /saleConsentRequired/);
  assert.match(rights, /permanent_transfer/);
});

test('sale pricing has a required effective price and a service-role-only audit trail', () => {
  assert.match(saleMigration, /sale_enabled=false and sale_price_pfos is null/);
  assert.match(saleMigration, /sale_enabled=true and sale_price_pfos between 1 and 9007199254740991/);
  assert.match(saleMigration, /alter table public\.agent_marketplace_sales enable row level security/);
  assert.match(saleMigration, /revoke all on public\.agent_marketplace_sale_price_history,public\.agent_marketplace_sales from public,anon,authenticated/);
  assert.match(saleMigration, /grant select,insert,update,delete on public\.agent_marketplace_sale_price_history,public\.agent_marketplace_sales to service_role/);
  assert.match(saleMigration, /not an on-chain transfer/i);
});
