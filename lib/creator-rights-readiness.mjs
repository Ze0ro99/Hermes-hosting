import {
  getSupabaseServerHeaders,
  getSupabaseServerKey,
  getSupabaseServerKeyKind,
  getSupabaseServerUrl,
} from './supabase-server-headers.mjs';

const CREATOR_RIGHTS_TABLES = Object.freeze([
  ['creator_asset_ownership', 'id'],
  ['creator_asset_permissions', 'asset_id'],
  ['creator_asset_audit', 'id'],
]);

/**
 * Verify that the creator-rights tables are reachable through the Supabase
 * Data API using a server-only elevated key. The query returns zero rows and
 * never reads or exposes creator records.
 */
export async function isCreatorRightsRegistryReady(
  env = process.env,
  fetchImpl = fetch,
) {
  const base = getSupabaseServerUrl(env);
  const key = getSupabaseServerKey(env);
  const keyKind = getSupabaseServerKeyKind(key);

  if (
    !base ||
    !key ||
    (keyKind !== 'secret_key' && keyKind !== 'legacy_service_role_jwt')
  ) {
    return false;
  }

  let headers;
  try {
    headers = {
      ...getSupabaseServerHeaders(key),
      Accept: 'application/json',
      'Accept-Profile': 'public',
    };
  } catch {
    return false;
  }

  const endpoint = base.replace(/\/+$/, '') + '/rest/v1';
  try {
    const checks = await Promise.all(
      CREATOR_RIGHTS_TABLES.map(async ([table, column]) => {
        const response = await fetchImpl(
          endpoint + '/' + table + '?select=' + column + '&limit=0',
          {
            method: 'GET',
            headers,
            cache: 'no-store',
            signal: AbortSignal.timeout(5000),
          },
        );
        return response.ok;
      }),
    );
    return checks.every(Boolean);
  } catch {
    return false;
  }
}
