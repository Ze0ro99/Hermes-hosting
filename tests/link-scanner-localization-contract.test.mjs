import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const dictionary = await readFile(new URL('../lib/link-scanner-i18n.ts', import.meta.url), 'utf8');
const panel = await readFile(new URL('../components/LinkScannerPanel.tsx', import.meta.url), 'utf8');

test('link analyzer UI and review blueprints define all supported languages', () => {
  for (const locale of ['en', 'ar', 'fr', 'id', 'vi']) {
    assert.match(dictionary, new RegExp('^\\s*' + locale + ': \\{', 'm'));
  }
  assert.match(panel, /getLinkScannerCopy\(locale\)/);
  assert.match(panel, /buildIntegrationBlueprints\(report, copy\)/);
  assert.match(panel, /body: JSON\.stringify\(\{\s*locale,/);
});

test('link analyzer labels the report as passive and non-certifying', () => {
  assert.match(dictionary, /SSRF-protected passive check/);
  assert.match(dictionary, /Rapport préliminaire non certifiant/);
  assert.match(dictionary, /does not execute code or perform penetration testing/);
  assert.match(panel, /copy\.reportCaveat/);
});
