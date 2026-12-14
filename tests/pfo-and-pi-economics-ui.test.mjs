import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const workspace = readFileSync(new URL('../components/ResearchWorkspace.tsx', import.meta.url), 'utf8');
const analyzer = readFileSync(new URL('../components/LinkScannerPanel.tsx', import.meta.url), 'utf8');
const pfoPanel = readFileSync(new URL('../components/PFOPlanEconomicsPanel.tsx', import.meta.url), 'utf8');

test('workspace mounts the always-available PFO plan panel', () => {
  assert.match(workspace, /import PFOPlanEconomicsPanel from '\.\/PFOPlanEconomicsPanel'/);
  assert.match(workspace, /<PFOPlanEconomicsPanel locale=\{locale\} \/>/);
});

test('link analyzer provides editable USD and PFO scenarios alongside recommendations', () => {
  assert.match(analyzer, /estimatePlanEconomics/);
  assert.match(analyzer, /useState<'USD' \| 'PFO'>\('USD'\)/);
  assert.match(analyzer, /Expected monthly units|وحدات \/ مبيعات شهرية متوقعة/);
  assert.match(analyzer, /50% \/ 100% \/ 150%/);
  assert.match(analyzer, /breakEvenMonthlyUnits/);
});

test('standalone PFO panel reuses the shared calculator and remains non-transactional', () => {
  assert.match(pfoPanel, /estimatePlanEconomics/);
  assert.match(pfoPanel, /currency: 'PFO'/);
  assert.match(pfoPanel, /not Pi or fiat/i);
  assert.match(pfoPanel, /Suggested specialist agents|الوكلاء المتخصصون المقترحون/);
  assert.doesNotMatch(pfoPanel, /\b(fetch|rpc|supabase|marketplace_rent|process_marketplace_rental)\b/i);
});
