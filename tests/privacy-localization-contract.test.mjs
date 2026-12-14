import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const locales = ['en', 'ar', 'fr', 'id', 'vi'];
const dictionary = await readFile(new URL('../lib/privacy-i18n.ts', import.meta.url), 'utf8');
const component = await readFile(new URL('../components/PrivacyPolicyContent.tsx', import.meta.url), 'utf8');
const page = await readFile(new URL('../app/privacy/page.tsx', import.meta.url), 'utf8');
const selector = await readFile(new URL('../components/LanguagePreferenceControl.tsx', import.meta.url), 'utf8');

test('privacy policy contains all eight sections in every supported locale', () => {
  for (const locale of locales) {
    const start = dictionary.indexOf('  ' + locale + ': {');
    assert.notEqual(start, -1, 'Missing locale: ' + locale);
    const end = dictionary.indexOf('\n  },', start);
    const section = dictionary.slice(start, end);
    for (let i = 1; i <= 8; i += 1) {
      assert.ok(section.includes(i + '.'), locale + ' missing policy section ' + i);
    }
    assert.match(section, /lastUpdated:/);
    assert.match(section, /introduction:/);
  }
  assert.match(component, /PRIVACY_PAGE_COPY\[locale\]/);
  assert.match(component, /document\.documentElement\.lang = locale/);
  assert.match(page, /PrivacyPolicyContent/);
});

test('global language selector label is localized in all supported locales', () => {
  for (const locale of locales) {
    assert.match(selector, new RegExp('\\b' + locale + ':'));
  }
  assert.match(selector, /LANGUAGE_LABEL\[locale\]/);
});
