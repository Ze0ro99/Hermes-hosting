export const AGENT_BUNDLE_FORMAT = 'foresight-paths-agent';
export const AGENT_BUNDLE_VERSION = 1;
export const MAX_AGENT_BUNDLE_BYTES = 64 * 1024;

const TEMPLATE_KEY = /^[a-z0-9-]{3,80}$/;

function normalizeAgentFields(value) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    throw new Error('The agent bundle is missing its agent profile.');
  }
  const allowed = new Set(['templateKey', 'name', 'mission']);
  if (Object.keys(value).some((key) => !allowed.has(key))) {
    throw new Error('The bundle contains unsupported agent fields.');
  }
  const templateKey = typeof value.templateKey === 'string' ? value.templateKey.trim() : '';
  const name = typeof value.name === 'string' ? value.name.trim() : '';
  const mission = typeof value.mission === 'string' ? value.mission.trim() : '';
  if (!TEMPLATE_KEY.test(templateKey)) throw new Error('The bundle has an invalid approved-template key.');
  if (name.length < 2 || name.length > 80) throw new Error('Agent names must contain 2–80 characters.');
  if (mission.length < 5 || mission.length > 1200) throw new Error('Agent missions must contain 5–1,200 characters.');
  return { templateKey, name, mission };
}

export function createAgentBundle(agent, exportedAt = new Date().toISOString()) {
  if (!agent || agent.status !== 'active') {
    throw new Error('Only an active, Pioneer-owned saved agent can be exported.');
  }
  const normalized = normalizeAgentFields({
    templateKey: agent.template_key,
    name: agent.name,
    mission: agent.mission,
  });
  const date = new Date(exportedAt);
  if (!Number.isFinite(date.getTime())) throw new Error('The export timestamp is invalid.');
  return {
    format: AGENT_BUNDLE_FORMAT,
    schemaVersion: AGENT_BUNDLE_VERSION,
    kind: 'reviewed-read-only-agent-profile',
    exportedAtUtc: date.toISOString(),
    agent: normalized,
  };
}

export function parseAgentBundle(input) {
  let parsed = input;
  if (typeof input === 'string') {
    if (new TextEncoder().encode(input).byteLength > MAX_AGENT_BUNDLE_BYTES) {
      throw new Error('Agent bundles must be 64 KB or smaller.');
    }
    try {
      parsed = JSON.parse(input);
    } catch {
      throw new Error('The selected file is not valid JSON.');
    }
  }
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    throw new Error('The selected file is not a Foresight Paths agent bundle.');
  }
  const allowed = new Set(['format', 'schemaVersion', 'kind', 'exportedAtUtc', 'agent']);
  if (Object.keys(parsed).some((key) => !allowed.has(key))) {
    throw new Error('The bundle contains unsupported top-level fields.');
  }
  if (
    parsed.format !== AGENT_BUNDLE_FORMAT ||
    parsed.schemaVersion !== AGENT_BUNDLE_VERSION ||
    parsed.kind !== 'reviewed-read-only-agent-profile'
  ) {
    throw new Error('This agent bundle format or version is not supported.');
  }
  if (typeof parsed.exportedAtUtc !== 'string' || !Number.isFinite(Date.parse(parsed.exportedAtUtc))) {
    throw new Error('The bundle export timestamp is invalid.');
  }
  return normalizeAgentFields(parsed.agent);
}
