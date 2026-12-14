import test from 'node:test';
import assert from 'node:assert/strict';
import { collectExportRows, toCsv } from '../lib/data-export.mjs';

test('collects only explicitly supported workspace and public-source collections', () => {
  const bundle = {
    workspace: {
      events: [{ id: 'event-1', title: 'Observed event' }],
      globalSignals: [{ id: 'signal-1', source: 'USGS' }],
      forecasts: [{ id: 'forecast-1', probability: 42 }],
      scenarioProbabilities: { adaptation: 40, fragility: 30, fragmentation: 30 },
    },
    sources: {
      globalSense: { signals: [{ id: 'signal-2', source: 'NASA_EONET' }] },
      news: { articles: [{ id: 'news-1', title: 'Public article' }] },
      intelligence: {
        data: {
          sources: [{ source_key: 'usgs' }],
          agents: [{ template_key: 'read-only-agent' }],
          news: [{ id: 'public-news-1' }],
          hazards: [{ id: 'hazard-1' }],
          risks: [{ id: 'risk-1' }],
        },
      },
    },
    privatePaymentLedger: [{ payment_id: 'must-not-be-read' }],
  };

  const rows = collectExportRows(bundle);
  const types = rows.map((row) => row.record_type);

  assert.deepEqual(types, [
    'workspace_summary',
    'workspace_event',
    'workspace_global_signal',
    'global_signal',
    'forecast',
    'news_article',
    'source_registry',
    'agent_template',
    'public_news_record',
    'hazard_record',
    'risk_assessment',
  ]);
  assert.equal(rows.some((row) => row.payment_id), false);
  assert.equal(rows.find((row) => row.record_type === 'workspace_event').record_type, 'workspace_event');
});

test('records unavailable source status without dropping locally available data', () => {
  const rows = collectExportRows({
    workspace: { events: [{ id: 'event-1' }] },
    sourceStatus: {
      news: { status: 'unavailable', error: 'timeout' },
    },
  });

  assert.equal(rows[0].record_type, 'workspace_event');
  assert.equal(rows[1].record_type, 'source_status');
  assert.equal(rows[1].status, 'unavailable');
});

test('CSV includes a UTF-8 BOM and escapes quotes, commas and line breaks', () => {
  const csv = toCsv([
    { title: 'A, "quoted" title', summary: 'first line\nsecond line' },
  ]);

  assert.ok(csv.startsWith('\uFEFF'));
  assert.match(csv, /"A, ""quoted"" title"/);
  assert.match(csv, /"first line\nsecond line"/);
});

test('CSV neutralizes spreadsheet formula injection in strings', () => {
  const csv = toCsv([
    { title: '=HYPERLINK("https://example.invalid")', numeric: -12 },
  ]);

  assert.match(csv, /"'=HYPERLINK/);
  assert.match(csv, /"-12"/);
});

test('nested structures remain readable JSON in CSV cells', () => {
  const csv = toCsv([{ coordinates: { lat: 31.9, lng: 35.9 } }]);
  assert.match(csv, /"\{""lat"":31.9,""lng"":35.9\}"/);
});


test('external records cannot override the normalized CSV record type', () => {
  const rows = collectExportRows({
    workspace: { events: [{ id: 'event-2', record_type: 'private_payment' }] },
  });
  assert.equal(rows[0].record_type, 'workspace_event');
});
