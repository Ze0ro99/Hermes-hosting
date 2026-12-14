const PERMISSION_SCOPES = new Set([
  'platform_improvement',
  'ai_training',
  'third_party_rental',
  'commercial_derivative',
  'permanent_transfer',
]);

export function isCreatorAssetPermissionScope(value) {
  return typeof value === 'string' && PERMISSION_SCOPES.has(value);
}

export function creatorAgentFingerprintPayload(agent) {
  if (!agent || typeof agent !== 'object' || Array.isArray(agent)) {
    throw new TypeError('INVALID_AGENT_SNAPSHOT');
  }
  const fields = ['id', 'template_key', 'name', 'mission'];
  const values = {};
  for (const field of fields) {
    const value = agent[field];
    if (typeof value !== 'string' || value.trim().length === 0 || value.length > (field === 'mission' ? 1200 : 160)) {
      throw new TypeError('INVALID_AGENT_SNAPSHOT');
    }
    values[field] = value.trim();
  }
  return JSON.stringify({
    schema: 'foresight.creator-agent.snapshot.v1',
    id: values.id,
    template_key: values.template_key,
    name: values.name,
    mission: values.mission,
  });
}

export async function hashCreatorAgentFingerprint(agent) {
  if (!globalThis.crypto?.subtle) throw new Error('WEB_CRYPTO_UNAVAILABLE');
  const payload = creatorAgentFingerprintPayload(agent);
  const digest = await globalThis.crypto.subtle.digest('SHA-256', new TextEncoder().encode(payload));
  return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, '0')).join('');
}
