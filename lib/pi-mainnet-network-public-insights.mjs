const finiteOrNull = (value) => (
  typeof value === 'number' && Number.isFinite(value) ? value : null
);

const count = (value) => {
  const parsed = finiteOrNull(value);
  return parsed === null ? 0 : Math.max(0, Math.trunc(parsed));
};

/**
 * Allowlist the consumer-safe part of Mainnet observatory analytics.
 * Internal agent/contract workplans are server-only and are never returned.
 *
 * @param {Record<string, any>} insights
 * @param {string|null} generatedAtUtc
 */
export function toPublicPiMainnetNetworkInsights(insights = {}, generatedAtUtc = null) {
  const velocity = (Array.isArray(insights.velocity) ? insights.velocity : []).map((row) => ({
    window: String(row?.window ?? ''),
    minutes: finiteOrNull(row?.minutes),
    operations: count(row?.operations),
    payments: count(row?.payments),
    nativePaymentVolume: finiteOrNull(row?.nativePaymentVolume) ?? 0,
    uniqueSenders: count(row?.uniqueSenders),
    uniqueReceivers: count(row?.uniqueReceivers),
    operationsPerMinute: finiteOrNull(row?.operationsPerMinute),
    paymentsPerMinute: finiteOrNull(row?.paymentsPerMinute),
    nativeVolumePerMinute: finiteOrNull(row?.nativeVolumePerMinute),
  }));

  const recentOperationLayers = (Array.isArray(insights.recentOperationLayers)
    ? insights.recentOperationLayers
    : []).map((row) => ({
      id: String(row?.id ?? 'other').slice(0, 48),
      count: count(row?.count),
      percentage: Math.max(0, Math.min(100, finiteOrNull(row?.percentage) ?? 0)),
    }));

  const rawNodeSample = insights.nodeSample && typeof insights.nodeSample === 'object'
    ? insights.nodeSample
    : {};
  const nodeSample = {
    flowRecords: count(rawNodeSample.flowRecords),
    uniqueSenders: count(rawNodeSample.uniqueSenders),
    uniqueReceivers: count(rawNodeSample.uniqueReceivers),
    uniqueNodes: count(rawNodeSample.uniqueNodes),
    scope: 'recent_flow_sample_only',
  };

  const rawCoverage = insights.coverage && typeof insights.coverage === 'object'
    ? insights.coverage
    : {};
  const coverage = {
    recentOperationRecords: count(rawCoverage.recentOperationRecords),
    flowRecords: count(rawCoverage.flowRecords),
    completeHistoricalArchive: false,
    note: 'Operation families and node counts describe bounded recent samples only. They are not full-network totals or a complete historical archive.',
  };

  const shortWindowMomentumPct = finiteOrNull(insights.shortWindowMomentumPct);
  const report = {
    network: 'Pi Mainnet',
    source: 'public read-only indexer; bounded rolling aggregates and recent samples',
    generatedAtUtc: typeof generatedAtUtc === 'string' ? generatedAtUtc : null,
    velocity,
    shortWindowMomentumPct,
    recentOperationLayers,
    nodeSample,
    coverage,
  };

  return { velocity, shortWindowMomentumPct, recentOperationLayers, nodeSample, coverage, report };
}
