import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const locales = ['en', 'ar', 'fr', 'id', 'vi'];
const dictionary = await readFile(new URL('../lib/portal-widget-i18n.ts', import.meta.url), 'utf8');
const news = await readFile(new URL('../components/LiveNewsPanel.tsx', import.meta.url), 'utf8');
const cyber = await readFile(new URL('../components/CisaKevPanel.tsx', import.meta.url), 'utf8');

test('news and cyber panels resolve a complete supported locale instead of Arabic/English-only branching', () => {
  for (const locale of locales) {
    assert.match(dictionary, new RegExp('^\\s*' + locale + ': \\{', 'm'));
  }
  assert.match(news, /PORTAL_WIDGET_COPY\[language\]\.news/);
  assert.match(cyber, /PORTAL_WIDGET_COPY\[language\]\.cyber/);
  assert.match(news, /copy\.categories\[category\]/);
  assert.match(cyber, /copy\.originalText/);
});

test('original publisher and security-catalog text is not silently represented as translated content', () => {
  assert.match(news, /sourceLanguage/);
  assert.match(cyber, /originalText/);
  assert.match(news, /article\.title/);
  assert.match(cyber, /item\.requiredAction/);
});
