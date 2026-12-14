const ARRAY_EXPORTS = [
  ['workspace_event', (workspace) => workspace.events],
  ['workspace_global_signal', (workspace) => workspace.globalSignals],
  ['global_signal', (_workspace, sources) => sources.globalSense?.signals],
  ['forecast', (workspace) => workspace.forecasts],
  ['news_article', (_workspace, sources) => sources.news?.articles],
  ['source_registry', (_workspace, sources) => sources.intelligence?.data?.sources],
  ['agent_template', (_workspace, sources) => sources.intelligence?.data?.agents],
  ['public_news_record', (_workspace, sources) => sources.intelligence?.data?.news],
  ['hazard_record', (_workspace, sources) => sources.intelligence?.data?.hazards],
  ['risk_assessment', (_workspace, sources) => sources.intelligence?.data?.risks],
];

function flattenRecord(value) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    return { value: value ?? '' };
  }

  return Object.fromEntries(
    Object.entries(value).map(([key, entry]) => [
      key,
      entry && typeof entry === 'object' ? JSON.stringify(entry) : entry ?? '',
    ]),
  );
}

/**
 * Converts only explicitly approved, public/read-only record collections and
 * the current client workspace into a single, clearly typed CSV row set.
 */
export function collectExportRows(bundle) {
  const workspace = bundle?.workspace ?? {};
  const sources = bundle?.sources ?? {};
  const rows = [];
  const summaryKeys = [
    'scenarioProbabilities',
    'trajectoryMetrics',
    'achRankings',
    'platformImpactMatrix',
    'sourceCoverage',
    'selectedItem',
    'selectedDossier',
  ];
  const summary = Object.fromEntries(
    summaryKeys
      .filter((key) => workspace[key] !== undefined && workspace[key] !== null)
      .map((key) => [key, workspace[key]]),
  );
  if (Object.keys(summary).length > 0) {
    rows.push({ ...flattenRecord(summary), record_type: 'workspace_summary' });
  }

  if (bundle?.exportMetadata) {
    rows.push({
      record_type: 'export_metadata',
      application: bundle.exportMetadata.application ?? '',
      exportedAtUtc: bundle.exportMetadata.exportedAtUtc ?? '',
      schemaVersion: bundle.exportMetadata.schemaVersion ?? '',
      scope: bundle.exportMetadata.scope ?? '',
    });
  }

  for (const [recordType, selectRecords] of ARRAY_EXPORTS) {
    const records = selectRecords(workspace, sources);
    if (!Array.isArray(records)) continue;

    for (const record of records) {
      rows.push({
        ...flattenRecord(record),
        record_type: recordType,
      });
    }
  }

  for (const [sourceName, status] of Object.entries(bundle?.sourceStatus ?? {})) {
    rows.push({
      record_type: 'source_status',
      source: sourceName,
      status: status?.status ?? 'unknown',
      error: status?.error ?? '',
    });
  }

  if (rows.length === 0) {
    rows.push({
      record_type: 'export_notice',
      note: 'No data records were available in this export.',
    });
  }

  return rows;
}

function csvValue(value) {
  if (value === null || value === undefined) return '';

  const isNumber = typeof value === 'number';
  let text = typeof value === 'string'
    ? value
    : typeof value === 'object'
      ? JSON.stringify(value)
      : String(value);

  // Prevent spreadsheet formula execution for text values while preserving
  // legitimate negative numeric values.
  if (!isNumber && /^[\u0000-\u0020]*[=+\-@]/.test(text)) {
    text = "'" + text;
  }

  return '"' + text.replace(/"/g, '""') + '"';
}

/** Builds an RFC-4180-style CSV document with a UTF-8 BOM for spreadsheet apps. */
export function toCsv(rows) {
  const safeRows = Array.isArray(rows) ? rows : [];
  if (safeRows.length === 0) return '\uFEFF';

  const headers = [...new Set(safeRows.flatMap((row) => Object.keys(row)))];
  const lines = [
    headers.map(csvValue).join(','),
    ...safeRows.map((row) => headers.map((header) => csvValue(row[header])).join(',')),
  ];

  return '\uFEFF' + lines.join('\r\n') + '\r\n';
}
