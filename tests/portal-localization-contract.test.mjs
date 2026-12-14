import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const locales = ['en', 'ar', 'fr', 'id', 'vi'];
const files = {
  chrome: await readFile(new URL('../lib/portal-i18n.ts', import.meta.url), 'utf8'),
  nav: await readFile(new URL('../components/GatewayNavigation.tsx', import.meta.url), 'utf8'),
  topNav: await readFile(new URL('../components/TopNav.tsx', import.meta.url), 'utf8'),
  workspace: await readFile(new URL('../components/ResearchWorkspace.tsx', import.meta.url), 'utf8'),
  frame: await readFile(new URL('../components/PortalFrame.tsx', import.meta.url), 'utf8'),
  route: await readFile(new URL('../app/portals/[portal]/page.tsx', import.meta.url), 'utf8'),
  status: await readFile(new URL('../components/ServiceStatusPanel.tsx', import.meta.url), 'utf8'),
  language: await readFile(new URL('../components/LanguagePreferenceControl.tsx', import.meta.url), 'utf8'),
};

test('every portal chrome locale has a complete translation record', () => {
  for (const locale of locales) {
    assert.match(files.chrome, new RegExp('^\\s*' + locale + ': \\{', 'm'));
    assert.match(files.nav, new RegExp('\\b' + locale + ':'));
  }
  assert.match(files.frame, /PORTAL_CHROME\[locale\]/);
  assert.match(files.route, /PORTAL_PAGE_COPY\[portalId\]/);
});

test('all public portals, including service status, are reachable from gateway navigation', () => {
  for (const portal of [
    'global-news',
    'cyber-defense',
    'link-analyzer',
    'agent-marketplace',
    'agent-contract-studio',
    'service-status',
  ]) {
    const navigationTarget =
      files.nav.includes('/portals/' + portal) ||
      (portal === 'global-news' && files.nav.includes('/#global-news')) ||
      (portal === 'link-analyzer' && files.nav.includes('/#link-analyzer')) ||
      false;
    assert.ok(navigationTarget, 'Missing navigation entry: ' + portal);
    assert.ok(files.chrome.includes("'" + portal + "'"), 'Missing localized page copy: ' + portal);
    assert.ok(files.route.includes("case '" + portal + "'"), 'Missing portal renderer: ' + portal);
  }
  assert.match(files.topNav, /onOpenSubscription/);
  assert.match(files.topNav, /Open Premium membership/);
  assert.match(files.workspace, /id="premium-membership"/);
  assert.match(files.workspace, /role="dialog"/);
});

test('service status reads the public health contract without exposing credentials', () => {
  assert.match(files.status, /fetch\('\/api\/health'/);
  assert.match(files.status, /cache: 'no-store'/);
  assert.doesNotMatch(files.status, /process\.env|PI_API_KEY|SUPABASE_SERVICE_ROLE|service_role/i);
  for (const status of [
    'configured_not_runtime_verified',
    'setup_required',
    'source_availability_varies',
    'preview_only',
    'draft_only',
    'disabled',
  ]) {
    assert.ok(files.chrome.includes(status), 'Missing explicit status label: ' + status);
  }
});

test('only one language selector is rendered on each portal page', () => {
  assert.match(files.language, /pathname\.startsWith\('\/portals\/'\)/);
  assert.match(files.frame, /portal-locale-select/);
  assert.match(files.frame, /setStoredLocale/);
});

test('the default locale remains English and the full application retains saved preference support', async () => {
  const i18n = await readFile(new URL('../lib/i18n.ts', import.meta.url), 'utf8');
  assert.match(i18n, /let inMemoryLocale: AppLocale = 'en'/);
  assert.match(i18n, /SUPPORTED_LOCALES: readonly AppLocale\[\] = \['en', 'ar', 'fr', 'id', 'vi'\]/);
  assert.match(i18n, /window\.localStorage\.setItem\(LOCALE_STORAGE_KEY, locale\)/);
});
