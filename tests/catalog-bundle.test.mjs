import assert from 'node:assert/strict';
import test from 'node:test';
import {
  CATALOG_BUNDLE_FORMAT,
  createCatalogBundle,
  parseCatalogBundle,
} from '../lib/catalog-bundle.mjs';

const item = {
  id: 'cefbf9c0-0481-4a31-89bf-cdb3c4a8f321',
  catalog_key: 'smart-contract-00001',
  catalog_kind: 'smart_contract',
  title: 'Treasury policy scaffold',
  generated_spec: { source: 'never-exported' },
};

test('catalog bundles export only a draft reference and not generated source', () => {
  const bundle = createCatalogBundle(item, '2026-12-06T00:00:00.000Z');
  assert.equal(bundle.format, CATALOG_BUNDLE_FORMAT);
  assert.equal(bundle.blueprint.catalogKind, 'smart_contract');
  assert.equal('generated_spec' in bundle.blueprint, false);
  assert.deepEqual(parseCatalogBundle(JSON.stringify(bundle)), {
    catalogTemplateId: item.id,
    catalogKey: item.catalog_key,
    catalogKind: item.catalog_kind,
    title: item.title,
  });
});

test('catalog bundle parser rejects malformed identifiers, types and untrusted payload fields', () => {
  const bundle = createCatalogBundle(item);
  assert.throws(() => parseCatalogBundle({ ...bundle, blueprint: { ...bundle.blueprint, catalogTemplateId: 'not-a-uuid' } }), /ID/i);
  assert.throws(() => parseCatalogBundle({ ...bundle, blueprint: { ...bundle.blueprint, catalogKind: 'shell_script' } }), /type/i);
  assert.throws(() => parseCatalogBundle({ ...bundle, blueprint: { ...bundle.blueprint, executable: 'run this' } }), /fields/i);
  assert.throws(() => parseCatalogBundle({ ...bundle, extra: 'not allowed' }), /fields/i);
});
