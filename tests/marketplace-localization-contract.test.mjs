import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const panel = await readFile(new URL('../components/AgentMarketplacePanel.tsx', import.meta.url), 'utf8');
const dictionary = await readFile(new URL('../lib/marketplace-i18n.ts', import.meta.url), 'utf8');

function localeSection(locale) {
  const start = dictionary.indexOf('  ' + locale + ': {');
  assert.notEqual(start, -1, 'Missing locale: ' + locale);
  const end = dictionary.indexOf('\n  },', start);
  assert.notEqual(end, -1, 'Locale dictionary is not closed: ' + locale);
  return dictionary.slice(start, end);
}

test('French, Indonesian, and Vietnamese cover every marketplace interface key', () => {
  const usedKeys = [...new Set([...panel.matchAll(/\bt\('([^']+)',\s*locale\)/g)].map((match) => match[1]))];
  for (const locale of ['fr', 'id', 'vi']) {
    const section = localeSection(locale);
    for (const key of usedKeys) {
      assert.match(section, new RegExp('\\b' + key + '\\s*:'), locale + ' is missing marketplace key: ' + key);
    }
  }
});

test('the selected locale is sent to agent creation and simulation, and payment remains preview-only', () => {
  assert.match(panel, /create_agent'[\s\S]*?locale/);
  assert.match(panel, /run_agent'[\s\S]*?locale/);
  assert.match(panel, /marketplace_rent_pfos/);
  assert.match(panel, /marketplace_my_rentals/);
  assert.match(panel, /getMarketplaceCopy\(locale, key\)/);
});
