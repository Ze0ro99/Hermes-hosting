import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const source = await readFile(new URL('../lib/i18n.ts', import.meta.url), 'utf8');

test('Mainnet defaults to English without overwriting a saved language preference', () => {
  assert.match(source, /let inMemoryLocale: AppLocale = 'en'/);
  assert.match(source, /export function getServerLocaleSnapshot\(\): AppLocale\s*\{\s*return 'en';\s*\}/);
  assert.match(
    source,
    /return SUPPORTED_LOCALES\.includes\(savedLocale as AppLocale\)\s*\?\s*\(savedLocale as AppLocale\)\s*:\s*inMemoryLocale/s,
  );
  assert.doesNotMatch(source, /if \(savedLocale === 'ar'\)/);
  assert.doesNotMatch(source, /window\.localStorage\.setItem\(LOCALE_STORAGE_KEY, 'en'\)/);
});

test('users may explicitly select and persist each supported language', () => {
  assert.match(source, /SUPPORTED_LOCALES: readonly AppLocale\[\] = \['en', 'ar', 'fr', 'id', 'vi'\]/);
  assert.match(source, /export function setStoredLocale\(locale: AppLocale\)/);
  assert.match(source, /window\.localStorage\.setItem\(LOCALE_STORAGE_KEY, locale\)/);
});

const overviewRoute = await readFile(new URL('../app/api/intelligence/overview/route.ts', import.meta.url), 'utf8');

test('Mainnet intelligence overview identifies its own production data project', () => {
  assert.match(overviewRoute, /project: 'foresight-paths-mainnet'/);
  assert.doesNotMatch(overviewRoute, /foresight-paths-dev|Supabase preview configuration/);
});

const control = await readFile(new URL('../components/LanguagePreferenceControl.tsx', import.meta.url), 'utf8');

test('first visit detects a supported browser language after hydration, with English fallback', () => {
  assert.match(source, /function getBrowserPreferredLocale\(preferences: readonly string\[\]\): AppLocale/);
  assert.match(source, /window\.navigator\.languages/);
  assert.match(source, /window\.navigator\.language/);
  assert.match(source, /replace\(\/_\/g, '-'\)\.split\('-'\)\[0\]/);
  assert.match(source, /: getBrowserPreferredLocale\(preferences\)/);
  assert.match(control, /useEffect\(\(\) => \{\s*initializeLocaleFromDevice\(\);\s*\}, \[\]\)/);
  assert.match(control, /initializeLocaleFromDevice/);
});

test('device language detection does not persist over an explicit saved preference', () => {
  const initialization = source.match(/export function initializeLocaleFromDevice\(\): AppLocale \{[\s\S]*?\n\}/)?.[0] ?? '';
  assert.ok(initialization.length > 0, 'device initializer exists');
  assert.match(initialization, /localStorage\.getItem\(LOCALE_STORAGE_KEY\)/);
  assert.doesNotMatch(initialization, /localStorage\.setItem/);
  assert.match(initialization, /SUPPORTED_LOCALES\.includes\(savedLocale as AppLocale\)/);
  assert.match(source, /window\.localStorage\.setItem\(LOCALE_STORAGE_KEY, locale\)/);
});
