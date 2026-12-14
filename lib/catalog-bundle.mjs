export const CATALOG_BUNDLE_FORMAT = 'foresight-paths-catalog-reference';
export const CATALOG_BUNDLE_VERSION = 1;

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const CATALOG_KEY = /^[a-z0-9][a-z0-9._-]{2,120}$/i;
const CATALOG_KINDS = new Set(['ai_agent', 'smart_contract', 'smart_contract_agent']);

export function createCatalogBundle(item, exportedAt = new Date().toISOString()) {
  if (!item || typeof item !== 'object' || !UUID.test(String(item.id || ''))) {
    throw new Error('A valid catalogue blueprint is required.');
  }
  if (!CATALOG_KEY.test(String(item.catalog_key || '')) || !CATALOG_KINDS.has(item.catalog_kind)) {
    throw new Error('The catalogue blueprint type or key is unsupported.');
  }
  const date = new Date(exportedAt);
  if (!Number.isFinite(date.getTime())) throw new Error('The export timestamp is invalid.');
  return {
    format: CATALOG_BUNDLE_FORMAT,
    schemaVersion: CATALOG_BUNDLE_VERSION,
    kind: 'draft-only-blueprint-reference',
    exportedAtUtc: date.toISOString(),
    blueprint: {
      catalogTemplateId: item.id,
      catalogKey: item.catalog_key,
      catalogKind: item.catalog_kind,
      title: String(item.title || '').slice(0, 160),
    },
  };
}

export function parseCatalogBundle(input) {
  let parsed = input;
  if (typeof input === 'string') {
    if (new TextEncoder().encode(input).byteLength > 64 * 1024) {
      throw new Error('Catalogue bundles must be 64 KB or smaller.');
    }
    try { parsed = JSON.parse(input); } catch { throw new Error('The selected file is not valid JSON.'); }
  }
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    throw new Error('The selected file is not a catalogue blueprint bundle.');
  }
  const allowed = new Set(['format', 'schemaVersion', 'kind', 'exportedAtUtc', 'blueprint']);
  if (Object.keys(parsed).some((key) => !allowed.has(key))) throw new Error('Unsupported catalogue bundle fields.');
  if (parsed.format !== CATALOG_BUNDLE_FORMAT || parsed.schemaVersion !== CATALOG_BUNDLE_VERSION || parsed.kind !== 'draft-only-blueprint-reference') {
    throw new Error('This catalogue bundle format or version is not supported.');
  }
  if (typeof parsed.exportedAtUtc !== 'string' || !Number.isFinite(Date.parse(parsed.exportedAtUtc))) {
    throw new Error('The bundle export timestamp is invalid.');
  }
  const value = parsed.blueprint;
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new Error('The bundle is missing its blueprint reference.');
  const blueprintAllowed = new Set(['catalogTemplateId', 'catalogKey', 'catalogKind', 'title']);
  if (Object.keys(value).some((key) => !blueprintAllowed.has(key))) throw new Error('Unsupported blueprint reference fields.');
  if (typeof value.catalogTemplateId !== 'string' || !UUID.test(value.catalogTemplateId)) throw new Error('Invalid catalogue template ID.');
  if (typeof value.catalogKey !== 'string' || !CATALOG_KEY.test(value.catalogKey)) throw new Error('Invalid catalogue key.');
  if (!CATALOG_KINDS.has(value.catalogKind)) throw new Error('Unsupported smart-contract or agent blueprint type.');
  const title = typeof value.title === 'string' ? value.title.trim() : '';
  if (title.length < 2 || title.length > 160) throw new Error('Invalid blueprint title.');
  return {
    catalogTemplateId: value.catalogTemplateId,
    catalogKey: value.catalogKey,
    catalogKind: value.catalogKind,
    title,
  };
}
