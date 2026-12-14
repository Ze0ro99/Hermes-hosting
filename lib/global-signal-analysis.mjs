/**
 * Convert external, timestamped observation records into inputs for the
 * deterministic scenario engine. These are source observations, not causal
 * attributions, market prices, or statistically calibrated probabilities.
 *
 * @param {import('./types').GlobalSensedSignal[]} signals
 * @returns {import('./types').LiveEvent[]}
 */
export function createForecastEventsFromSignals(signals) {
  if (!Array.isArray(signals)) return [];

  const reliabilityBySource = {
    USGS_Seismic: 'A1',
    NASA_EONET: 'A1',
    GDACS: 'B2',
    OSINT_Relay: 'C3',
  };

  const neutralEvidence = (note) => ({
    polarity: 'neutral',
    weight: 0.25,
    note,
  });

  const validSignals = signals
    .filter((signal) => {
      if (!signal || typeof signal !== 'object') return false;
      if (typeof signal.id !== 'string' || !signal.id.trim()) return false;
      if (typeof signal.title !== 'string' || !signal.title.trim()) return false;
      if (typeof signal.locationName !== 'string' || !signal.locationName.trim()) return false;
      if (!Number.isFinite(signal.lat) || Math.abs(signal.lat) > 90) return false;
      if (!Number.isFinite(signal.lng) || Math.abs(signal.lng) > 180) return false;
      const timestamp = signal.occurredAtIso || signal.observedAtIso || signal.publishedAtIso;
      return typeof timestamp === 'string' && Number.isFinite(Date.parse(timestamp));
    })
    .sort((a, b) => {
      const aTime = Date.parse(a.occurredAtIso || a.observedAtIso || a.publishedAtIso);
      const bTime = Date.parse(b.occurredAtIso || b.observedAtIso || b.publishedAtIso);
      return aTime - bTime;
    });

  const firstTimestamp = validSignals.length
    ? Date.parse(validSignals[0].occurredAtIso || validSignals[0].observedAtIso || validSignals[0].publishedAtIso)
    : 0;

  return validSignals.map((signal, index) => {
      const severity = Math.max(
        0,
        Math.min(10, Number.isFinite(signal.magnitudeOrSeverity) ? signal.magnitudeOrSeverity : 0),
      );
      const category = signal.category;
      const cyber = category === 'cyber_infra';
      const maritime = category === 'maritime';
      const sector = cyber ? 'telecom' : maritime ? 'energy' : 'energy';
      const threatMechanism = cyber ? 'algo_contagion' : 'supply_choke';
      const platformLayer = cyber ? 'cloud_routing' : 'energy_maritime';
      const scenarioDelta = cyber
        ? {
            adaptation: 0.5 + severity * 0.2,
            fragmentation: 1 + severity * 0.65,
            fragility: 1 + severity * 0.55,
          }
        : maritime
          ? {
              adaptation: 0.5 + severity * 0.1,
              fragmentation: 1 + severity * 0.8,
              fragility: 1 + severity * 0.45,
            }
          : {
              adaptation: 0.6 + severity * 0.25,
              fragmentation: 0.6 + severity * 0.3,
              fragility: 1 + severity * 0.8,
            };

      const sourceTimestamp =
        signal.occurredAtIso || signal.observedAtIso || signal.publishedAtIso;
      const elapsedMinutes = Math.max(
        0,
        Math.round((Date.parse(sourceTimestamp) - firstTimestamp) / 60000),
      );
      const sourceName = signal.source;
      const location = signal.locationName;
      const uncertaintyNote =
        'The observation alone does not establish cause or support this hypothesis.';
      const coordinates = {
        lat: signal.lat,
        lng: signal.lng,
        city: location,
        regionCode: category === 'cyber_infra' ? 'GLOBAL-CYBER' : category === 'maritime' ? 'GLOBAL-MARITIME' : 'GLOBAL-HAZARD',
        asnOrHub: location,
      };

      return {
        id: `global-signal-${signal.id}`,
        sequence: index + 1,
        timestamp: new Date(sourceTimestamp).toISOString(),
        elapsedMinutes,
        title: signal.title,
        summary: `${signal.title} — ${signal.severityLabel || 'severity not specified'} at ${location}.`,
        technicalDetails: `Source: ${sourceName}. Observed/published: ${sourceTimestamp}. This record is an external observation, not a causal finding.`,
        sector,
        track: 'osint',
        threatMechanism,
        platformLayer,
        coordinates,
        sourceName,
        reliabilityGrade: reliabilityBySource[signal.source] || 'C3',
        epistemicTier: signal.epistemicTier,
        spofNode: location,
        bgpAnomalyFlag: false,
        latencySpikeMs: 0,
        marketImpactBps: 0,
        disinfoVelocity: 0,
        parentEventId: null,
        achEvidence: {
          human_error: neutralEvidence(uncertaintyNote),
          infra_failure: neutralEvidence(uncertaintyNote),
          cyber_attack: neutralEvidence(uncertaintyNote),
          disinfo_cascade: neutralEvidence(uncertaintyNote),
        },
        scenarioDelta,
        redTeamCounter:
          'Automated scenario contribution is heuristic only; no causal attribution is made from this source record.',
      };
    });
}
