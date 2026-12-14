import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const component = readFileSync(new URL('../components/OnboardingTour.tsx', import.meta.url), 'utf8');
const workspace = readFileSync(new URL('../components/ResearchWorkspace.tsx', import.meta.url), 'utf8');
const navigation = readFileSync(new URL('../components/TopNav.tsx', import.meta.url), 'utf8');

test('first-run onboarding includes all supported locales and six safety/product topics', () => {
  for (const locale of ['en', 'ar', 'fr', 'id', 'vi']) {
    assert.match(component, new RegExp('^\\s*' + locale + ': \\{', 'm'));
  }
  assert.equal((component.match(/\{ title:/g) || []).length >= 30, true);
  assert.match(component, /role="dialog"/);
  assert.match(component, /aria-modal="true"/);
  assert.match(component, /ONBOARDING_STORAGE_KEY/);
});

test('onboarding opens on first visit and can be replayed from navigation', () => {
  assert.match(workspace, /localStorage\.getItem\(ONBOARDING_STORAGE_KEY\)/);
  assert.match(workspace, /onOpenOnboarding=\{\(\) => setIsOnboardingOpen\(true\)\}/);
  assert.match(navigation, /onOpenOnboarding/);
  assert.match(navigation, /Replay product tour/);
});
