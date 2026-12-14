import test from 'node:test';
import assert from 'node:assert/strict';
import { buildCyberDefenseIndicatorDraft, getCyberDefensePlaybooks } from '../lib/cyber-defense-playbooks.mjs';
import { readFileSync } from 'node:fs';

for (const locale of ['en', 'ar']) {
  test(`${locale} defense playbooks contain the five operational layers`, () => {
    const copy = getCyberDefensePlaybooks(locale);
    assert.equal(copy.stages.length, 5);
    assert.deepEqual(copy.stages.map((stage) => stage.id), ['isolate', 'support', 'clean-layer', 'migrate', 'monitor']);
    assert.ok(copy.stages.every((stage) => stage.tasks.length >= 4));
    assert.ok(copy.stages.every((stage) => stage.exit.length > 20));
    assert.ok(copy.safety.length > 40);
  });
}

test('unsupported locales safely fall back to English', () => {
  assert.deepEqual(getCyberDefensePlaybooks('fr'), getCyberDefensePlaybooks('en'));
});

test('playbooks are planning checklists, not automated containment or migration commands', () => {
  const serialized = JSON.stringify(getCyberDefensePlaybooks('en')).toLowerCase();
  assert.match(serialized, /does not isolate devices/);
  assert.match(serialized, /owner-approved/);
  assert.doesNotMatch(serialized, /\b(rm -rf|iptables -f|format c:|wipe disk)\b/);
});


const kevItems = [
  {
    cveID: 'CVE-2026-1010', vendorProject: 'Vendor A', product: 'Product X',
    vulnerabilityName: 'Example vulnerability', shortDescription: 'Affected product versions require review.',
    requiredAction: 'Apply the vendor mitigation after validating exposure.', dateAdded: '2026-12-01',
    dueDate: '2026-12-10', knownRansomwareCampaignUse: 'Known',
    nvdUrl: 'https://nvd.nist.gov/vuln/detail/CVE-2026-1010',
  },
  {
    cveID: 'CVE-2026-2020', vendorProject: 'Vendor B', product: 'Product Y',
    vulnerabilityName: 'Another vulnerability', shortDescription: 'Product-specific mitigation is required.',
    requiredAction: 'Update to the vendor-supported fixed release.', dateAdded: '2026-12-02',
    dueDate: '2026-12-20', knownRansomwareCampaignUse: 'Unknown',
    nvdUrl: 'https://nvd.nist.gov/vuln/detail/CVE-2026-2020',
  },
];

test('indicator-linked draft includes only selected CISA KEV entries and preserves source evidence', () => {
  const draft = buildCyberDefenseIndicatorDraft(kevItems, ['CVE-2026-2020'], '2026-12-08T12:00:00Z');
  assert.equal(draft.status, 'draft_only');
  assert.equal(draft.evidence.length, 1);
  assert.equal(draft.evidence[0].cveID, 'CVE-2026-2020');
  assert.equal(draft.evidence[0].sourceUrl, kevItems[1].nvdUrl);
  assert.equal(draft.evidence[0].dueDate, '2026-12-20');
  assert.equal(draft.tasks.length, 3);
  assert.deepEqual(draft.tasks.map((task) => task.stageId), ['isolate','clean-layer','monitor']);
  assert.ok(draft.tasks.every((task) => task.ownerApprovalRequired === true));
  assert.match(draft.notice, /nothing is executed/i);
});

test('known ransomware context is marked from the source field without inventing a severity score', () => {
  const draft = buildCyberDefenseIndicatorDraft(kevItems, ['CVE-2026-1010'], null);
  assert.equal(draft.evidence[0].ransomwareCampaignUse, 'Known');
  assert.equal(draft.tasks[2].ransomwareContext, true);
  assert.equal('severity' in draft.evidence[0], false);
  assert.equal(draft.fetchedAtUtc, null);
});

test('indicator draft rejects empty selection, limits selection to five, and filters unsafe NVD links', () => {
  assert.equal(buildCyberDefenseIndicatorDraft(kevItems, []), null);
  const many = Array.from({ length: 7 }, (_, index) => ({
    cveID: 'CVE-2026-' + String(3000 + index),
    vendorProject: 'Vendor',
    product: 'Product',
    nvdUrl: 'https://evil.example/vuln',
    knownRansomwareCampaignUse: 'Unknown',
  }));
  const draft = buildCyberDefenseIndicatorDraft(many, many.map((item) => item.cveID));
  assert.equal(draft.evidence.length, 5);
  assert.ok(draft.evidence.every((item) => item.sourceUrl === null));
});

test('cyber defense UI uses the live CISA KEV endpoint and creates a manual, non-executing draft', () => {
  const component = readFileSync(new URL('../components/CyberDefensePlaybooks.tsx', import.meta.url), 'utf8');
  const helper = readFileSync(new URL('../lib/cyber-defense-playbooks.mjs', import.meta.url), 'utf8');
  assert.match(component, /fetch\('\/api\/cyber\/kev'/);
  assert.match(component, /buildCyberDefenseIndicatorDraft\(kevItems, selectedKev, kevFetchedAt\)/);
  assert.match(component, /draftOnly/);
  assert.match(helper, /ownerApprovalRequired: true/);
  assert.match(component, /Nothing is executed|nothing is executed|no device isolation/i);
  assert.doesNotMatch(component, /fetch\([^)]*(\/isolate|\/patch|\/remediate)|applyMitigation\(/i);
});
