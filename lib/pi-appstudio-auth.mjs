export const PI_PLATFORM_API_BASE = 'https://api.minepi.com/v2';

export class PiAppStudioAuthError extends Error {
  constructor(message, status = 502) { super(message); this.name = 'PiAppStudioAuthError'; this.status = status; }
}

/** Verify a Pi Browser access token against the official Platform API GET /me. */
export async function exchangePiAccessToken(accessToken, fetchImpl = fetch) {
  const token = typeof accessToken === 'string' ? accessToken.trim() : '';
  if (!token || token.length > 8192) throw new PiAppStudioAuthError('A valid Pi access token is required.', 400);
  let response;
  try {
    response = await fetchImpl(`${PI_PLATFORM_API_BASE}/me`, {
      method: 'GET',
      headers: { Authorization: `Bearer ${token}`, Accept: 'application/json' },
      cache: 'no-store',
      signal: AbortSignal.timeout(10000),
    });
  } catch {
    throw new PiAppStudioAuthError('Pi Platform API is unavailable.', 502);
  }
  const payload = await response.json().catch(() => null);
  if (!response.ok) throw new PiAppStudioAuthError('Pi Platform API rejected the access token.', response.status === 401 || response.status === 403 ? 401 : 502);
  const uid = payload?.uid;
  const username = payload?.username;
  const scopes = Array.isArray(payload?.credentials?.scopes)
    ? payload.credentials.scopes.filter((scope) => typeof scope === 'string')
    : [];
  if (typeof uid !== 'string' || !uid.trim() || uid.length > 256 || typeof username !== 'string' || !username.trim() || username.length > 64) {
    throw new PiAppStudioAuthError('Pi Platform API returned an invalid identity.', 502);
  }
  return { sessionToken: token, scopes, user: { uid: uid.trim(), username: username.trim() } };
}
