const DEFAULT_MAINNET_SUPABASE_ORIGIN = 'https://zbnhrfndkonltgvwsiev.supabase.co';
const SUPABASE_HOSTNAME = /^[a-z0-9-]+\.supabase\.co$/i;

/**
 * Resolve the only Supabase origin the browser may contact.
 * Preview/development and production receive their own Vercel environment URL.
 * Invalid or untrusted values fall back to the known production origin rather
 * than widening connect-src to arbitrary hosts.
 */
export function resolveSupabaseConnectOrigin(candidate) {
  if (typeof candidate !== 'string' || candidate.length > 300) {
    return DEFAULT_MAINNET_SUPABASE_ORIGIN;
  }

  try {
    const url = new URL(candidate.trim());
    if (
      url.protocol !== 'https:' ||
      !SUPABASE_HOSTNAME.test(url.hostname) ||
      url.username ||
      url.password ||
      url.port ||
      (url.pathname !== '/' && url.pathname !== '') ||
      url.search ||
      url.hash
    ) {
      return DEFAULT_MAINNET_SUPABASE_ORIGIN;
    }

    return url.origin;
  } catch {
    return DEFAULT_MAINNET_SUPABASE_ORIGIN;
  }
}
