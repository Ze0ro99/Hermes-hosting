'use client';

import React, { useEffect, useMemo, useState, useSyncExternalStore } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { AlertCircle, X } from 'lucide-react';
import { SEED_EVENTS, SEMIOTIC_MARKERS } from '@/lib/seed-data';
import {
  buildDeterministicEventAnalysis,
  buildFullScenarioDossier,
  buildTrajectoryGraph,
  computeGeodesicArcs,
  computePiTrajectoryMetrics,
  computePlatformImpactMatrix,
  computeScenarioProbabilities,
  evaluateACHMatrix,
  generateFilmBeatFromEvent,
  generateNextForecasts,
} from '@/lib/trajectory-engine';
import {
  ENCRYPTED_MAP_NODES,
  buildWorldSignalDossier,
} from '@/lib/world-monitor-engine';
import { UI_COPY, getServerLocaleSnapshot, getStoredLocaleSnapshot, localizeEvent, setStoredLocale, subscribeToLocale } from '@/lib/i18n';
import {
  EventDraftInput,
  GeoCoordinates,
  GlobalSensedSignal,
  LiveEvent,
  PlatformLayerId,
  RedTeamNote,
  ReliabilityGrade,
  ResearchTrack,
  SectorType,
  SelectedMapItem,
  ThreatMechanismId,
} from '@/lib/types';
import TopNav from './TopNav';
import OnboardingTour, { ONBOARDING_STORAGE_KEY } from './OnboardingTour';
import FullScreenMapCanvas from './FullScreenMapCanvas';
import ScenarioDetailDrawer from './ScenarioDetailDrawer';
import AddEventModal from './AddEventModal';
import GatewayNavigation from './GatewayNavigation';
import CommandCenterCanvas from './observatory/CommandCenterCanvas';
import ObservatoryAnalyticsPanel from './ObservatoryAnalyticsPanel';
import LiveNewsPanel from './LiveNewsPanel';
import ReleaseNotice72h from './ReleaseNotice72h';
import PiMonthlySubscriptionPanel from './PiMonthlySubscriptionPanel';
import ServiceStatusPanel from './ServiceStatusPanel';
import AnalysisHistoryPanel from './AnalysisHistoryPanel';
import LinkScannerPanel from './LinkScannerPanel';
import ProjectEconomicsPanel from './ProjectEconomicsPanel';
import PFOPlanEconomicsPanel from './PFOPlanEconomicsPanel';
import { getMapPresentation } from '@/lib/presentation-mode.mjs';
import { GLOBAL_SENSE_POLL_INTERVAL_MS } from '@/lib/global-sense-polling.mjs';
import { createForecastEventsFromSignals } from '@/lib/global-signal-analysis.mjs';
import MarketIndicatorsPanel from './MarketIndicatorsPanel';
import MapIntelligenceWorkbench from './MapIntelligenceWorkbench';

export default function ResearchWorkspace() {
  const router = useRouter();
  const [events, setEvents] = useState<LiveEvent[]>(() =>
    SEED_EVENTS.slice(0, 4)
  );
  const [selectedItem, setSelectedItem] = useState<SelectedMapItem | null>(
    null
  );
  const [isStreaming, setIsStreaming] = useState(false);
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [isOnboardingOpen, setIsOnboardingOpen] = useState(false);
  const [isSubscriptionOpen, setIsSubscriptionOpen] = useState(false);
  const [isProMode, setIsProMode] = useState(false);
  const onboardingCompleted = useSyncExternalStore(
    () => () => {},
    () => { try { return window.localStorage.getItem(ONBOARDING_STORAGE_KEY) === 'true'; } catch { return true; } },
    () => true,
  );
  const [isAnalyzingAi, setIsAnalyzingAi] = useState(false);
  const [apiError, setApiError] = useState<string | null>(null);
  const [apiNotice, setApiNotice] = useState<string | null>(null);
  const [redTeamNotes, setRedTeamNotes] = useState<RedTeamNote[]>([]);
  const locale = useSyncExternalStore(
    subscribeToLocale,
    getStoredLocaleSnapshot,
    getServerLocaleSnapshot
  );
  const [globalSignals, setGlobalSignals] = useState<GlobalSensedSignal[]>([]);
  const [lastSenseUtc, setLastSenseUtc] = useState<string | null>(null);
  const [senseCoverageNote, setSenseCoverageNote] = useState<string | null>(null);
  const [senseSourceCounts, setSenseSourceCounts] = useState<{
    usgsCount?: number;
    eonetCount?: number;
    gdacsCount?: number;
    osintCount?: number;
  } | null>(null);
  const [senseSourceStatus, setSenseSourceStatus] = useState<Record<string, string> | null>(null);
  const [isSensingNow, setIsSensingNow] = useState(false);
  const [autoSenseEnabled, setAutoSenseEnabled] = useState(true);
  const [qClockMinuteTick, setQClockMinuteTick] = useState(() =>
    new Date().getUTCMinutes()
  );

  useEffect(() => {
    document.documentElement.dir = locale === 'ar' ? 'rtl' : 'ltr';
    document.documentElement.lang = locale;
  }, [locale]);

  useEffect(() => {
    if (!isSubscriptionOpen) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setIsSubscriptionOpen(false);
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isSubscriptionOpen]);

  const handleSenseNow = async () => {
    setIsSensingNow(true);
    try {
      const res = await fetch('/api/global-sense', {
          credentials: 'same-origin',
          cache: 'no-store',
          signal: AbortSignal.timeout(8000),
        });
      if (res.ok) {
        const data = (await res.json()) as {
          fetchedAtUtc: string;
          coverageNote?: string;
          sourceStatus?: Record<string, string>;
          sources?: { usgsCount?: number; eonetCount?: number; gdacsCount?: number; osintCount?: number };
          signals: GlobalSensedSignal[];
        };
        if (Array.isArray(data.signals)) {
          setGlobalSignals(data.signals);
          setLastSenseUtc(data.fetchedAtUtc);
          setSenseCoverageNote(data.coverageNote ?? null);
          setSenseSourceCounts(data.sources ?? null);
          setSenseSourceStatus(data.sourceStatus ?? null);
        }
      }
    } catch {
      // keep existing cached signals
    } finally {
      setIsSensingNow(false);
    }
  };

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const res = await fetch('/api/global-sense', {
          credentials: 'same-origin',
          cache: 'no-store',
          signal: AbortSignal.timeout(8000),
        });
        if (!res.ok) return;
        const data = (await res.json()) as {
          fetchedAtUtc: string;
          coverageNote?: string;
          sourceStatus?: Record<string, string>;
          sources?: { usgsCount?: number; eonetCount?: number; gdacsCount?: number; osintCount?: number };
          signals: GlobalSensedSignal[];
        };
        if (!cancelled && Array.isArray(data.signals)) {
          setGlobalSignals(data.signals);
          setLastSenseUtc(data.fetchedAtUtc);
          setSenseCoverageNote(data.coverageNote ?? null);
          setSenseSourceCounts(data.sources ?? null);
          setSenseSourceStatus(data.sourceStatus ?? null);
        }
      } catch {
        // ignore safely
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (!autoSenseEnabled) return;
    let refreshInFlight = false;
    const senseInterval = window.setInterval(async () => {
      if (document.visibilityState !== 'visible' || refreshInFlight) return;
      refreshInFlight = true;
      try {
        const res = await fetch('/api/global-sense', {
          credentials: 'same-origin',
          cache: 'no-store',
          signal: AbortSignal.timeout(8000),
        });
        if (!res.ok) return;
        const data = (await res.json()) as {
          fetchedAtUtc: string;
          coverageNote?: string;
          sourceStatus?: Record<string, string>;
          sources?: { usgsCount?: number; eonetCount?: number; gdacsCount?: number; osintCount?: number };
          signals: GlobalSensedSignal[];
        };
        if (Array.isArray(data.signals)) {
          setGlobalSignals(data.signals);
          setLastSenseUtc(data.fetchedAtUtc);
          setSenseCoverageNote(data.coverageNote ?? null);
          setSenseSourceCounts(data.sources ?? null);
          setSenseSourceStatus(data.sourceStatus ?? null);
        }
      } catch {
        // ignore safely
      } finally {
        refreshInFlight = false;
      }
    }, GLOBAL_SENSE_POLL_INTERVAL_MS);

    const qClockInterval = setInterval(() => {
      setQClockMinuteTick((t) => (t + 1) % 60);
    }, 15000);

    return () => {
      clearInterval(senseInterval);
      clearInterval(qClockInterval);
    };
  }, [autoSenseEnabled]);

  useEffect(() => {
    let mounted = true;
    const refreshEntitlement = async () => {
      try {
        const response = await fetch('/api/pi/subscriptions/status', {
          credentials: 'same-origin',
          cache: 'no-store',
          signal: AbortSignal.timeout(6000),
        });
        const payload = await response.json().catch(() => ({})) as {
          authenticated?: boolean;
          active?: boolean;
          features?: string[];
        };
        if (!mounted) return;
        if (response.status === 401 || response.ok) {
          setIsProMode(
            response.ok &&
            payload.authenticated === true &&
            payload.active === true &&
            Array.isArray(payload.features) &&
            payload.features.includes('advanced_event_and_map_ai_analysis')
          );
        }
      } catch {
        // Preserve the last verified entitlement during transient network failures.
      }
    };

    void refreshEntitlement();
    window.addEventListener('foresight:entitlement-updated', refreshEntitlement);
    window.addEventListener('focus', refreshEntitlement);
    return () => {
      mounted = false;
      window.removeEventListener('foresight:entitlement-updated', refreshEntitlement);
      window.removeEventListener('focus', refreshEntitlement);
    };
  }, []);

  const localizedEvents = useMemo(
    () => events.map((e) => localizeEvent(e, locale)),
    [events, locale]
  );

  const liveSignalEvents = useMemo(
    () => createForecastEventsFromSignals(globalSignals).map((event) => localizeEvent(event, locale)),
    [globalSignals, locale]
  );

  const analysisEvents = useMemo(() => {
    if (liveSignalEvents.length === 0) return localizedEvents;
    const seedIds = new Set(SEED_EVENTS.map((seed) => seed.id));
    const authoredEvents = localizedEvents.filter((event) => !seedIds.has(event.id));
    return [...liveSignalEvents, ...authoredEvents];
  }, [liveSignalEvents, localizedEvents]);

  const probabilities = useMemo(
    () => computeScenarioProbabilities(analysisEvents),
    [analysisEvents]
  );

  const mathMetrics = useMemo(
    () =>
      computePiTrajectoryMetrics(
        analysisEvents,
        SEMIOTIC_MARKERS,
        probabilities,
        locale
      ),
    [analysisEvents, probabilities, locale]
  );

  const forecasts = useMemo(
    () => generateNextForecasts(analysisEvents, probabilities, mathMetrics, locale),
    [analysisEvents, probabilities, mathMetrics, locale]
  );

  const achRankings = useMemo(
    () => evaluateACHMatrix(analysisEvents, locale),
    [analysisEvents, locale]
  );

  const selectedEventId =
    selectedItem?.kind === 'event' && analysisEvents.some((event) => event.id === selectedItem.id)
      ? selectedItem.id
      : analysisEvents[analysisEvents.length - 1]?.id ?? null;

  const trajectoryGraph = useMemo(
    () => buildTrajectoryGraph(analysisEvents, selectedEventId, forecasts, locale),
    [analysisEvents, selectedEventId, forecasts, locale]
  );

  const geodesicArcs = useMemo(
    () => computeGeodesicArcs(analysisEvents, selectedEventId),
    [analysisEvents, selectedEventId]
  );

  // Public map forecasts are derived only from the currently returned, source-attributed
  // global signals. The seeded scenario workspace and its extra geometry remain Pro-only.
  const liveProbabilities = useMemo(
    () => computeScenarioProbabilities(liveSignalEvents),
    [liveSignalEvents]
  );

  const liveMathMetrics = useMemo(
    () => computePiTrajectoryMetrics(
      liveSignalEvents,
      SEMIOTIC_MARKERS,
      liveProbabilities,
      locale
    ),
    [liveSignalEvents, liveProbabilities, locale]
  );

  const liveForecasts = useMemo(
    () => liveSignalEvents.length > 0
      ? generateNextForecasts(liveSignalEvents, liveProbabilities, liveMathMetrics, locale)
      : [],
    [liveSignalEvents, liveProbabilities, liveMathMetrics, locale]
  );

  const mapPresentation = useMemo(
    () => getMapPresentation(isProMode ? 'pro' : 'simple', {
      events: analysisEvents,
      forecasts,
      geodesicArcs,
      liveEvents: liveSignalEvents,
      liveForecasts,
    }),
    [analysisEvents, forecasts, geodesicArcs, isProMode, liveSignalEvents, liveForecasts]
  );

  const platformMatrix = useMemo(
    () => computePlatformImpactMatrix(analysisEvents, locale),
    [analysisEvents, locale]
  );

  const selectedDossier = useMemo(() => {
    if (!selectedItem) return null;
    if (selectedItem.kind === 'global_signal') {
      const sig = globalSignals.find((s) => s.id === selectedItem.id);
      return sig
        ? buildWorldSignalDossier(
            { kind: 'global_signal', signal: sig },
            probabilities,
            locale
          )
        : null;
    }
    if (selectedItem.kind === 'encrypted_node') {
      const node = ENCRYPTED_MAP_NODES.find((n) => n.id === selectedItem.id);
      return node
        ? buildWorldSignalDossier(
            { kind: 'encrypted_node', node },
            probabilities,
            locale
          )
        : null;
    }
    const dossierEvents = analysisEvents.some((event) => event.id === selectedItem.id)
      ? analysisEvents
      : localizedEvents;
    return buildFullScenarioDossier(
      selectedItem,
      dossierEvents,
      forecasts,
      probabilities,
      achRankings,
      mathMetrics,
      locale
    );
  }, [
    selectedItem,
    globalSignals,
    localizedEvents,
    analysisEvents,
    forecasts,
    probabilities,
    achRankings,
    mathMetrics,
    locale,
  ]);

  const remainingSeedEvents = useMemo(
    () => SEED_EVENTS.filter((seed) => !events.some((e) => e.id === seed.id)),
    [events]
  );

  const effectiveStreaming = isStreaming && remainingSeedEvents.length > 0;

  useEffect(() => {
    if (!effectiveStreaming) return;

    const timer = setInterval(() => {
      setEvents((prev) => {
        const nextSeed = SEED_EVENTS.find(
          (seed) => !prev.some((e) => e.id === seed.id)
        );
        if (!nextSeed) {
          setIsStreaming(false);
          return prev;
        }
        return [...prev, nextSeed];
      });
    }, 3200);

    return () => clearInterval(timer);
  }, [effectiveStreaming]);

  const handleStepForward = () => {
    const nextSeed = remainingSeedEvents[0];
    if (!nextSeed) return;
    setEvents((prev) => [...prev, nextSeed]);
    setSelectedItem({ kind: 'event', id: nextSeed.id });
  };

  const handleResetTimeline = () => {
    setIsStreaming(false);
    setEvents(SEED_EVENTS.slice(0, 3));
    setSelectedItem(null);
    setApiError(null);
  };

  const mergeAiAnalysisIntoEvent = (
    baseEvent: LiveEvent,
    aiData: Record<string, unknown>,
    currentProbs = probabilities,
    aiAnalysisQuality?: LiveEvent['aiAnalysisQuality']
  ): LiveEvent => {
    const validSectors: SectorType[] = [
      'telecom',
      'finance',
      'aviation',
      'energy',
      'media',
    ];
    const validTracks: ResearchTrack[] = [
      'osint',
      'ach',
      'semiotics',
      'contagion',
    ];
    const validGrades: ReliabilityGrade[] = ['A1', 'B2', 'C3', 'D4'];
    const validThreats: ThreatMechanismId[] = [
      'bgp_spof',
      'algo_contagion',
      'narrative_swarm',
      'supply_choke',
      'ai_amplification',
    ];
    const validLayers: PlatformLayerId[] = [
      'cloud_routing',
      'financial_hft',
      'social_swarm',
      'energy_maritime',
      'discourse_media',
    ];

    const aiCoords = aiData.coordinates as Partial<GeoCoordinates> | undefined;
    const mergedCoords: GeoCoordinates = {
      lat:
        typeof aiCoords?.lat === 'number' && Math.abs(aiCoords.lat) <= 90
          ? aiCoords.lat
          : baseEvent.coordinates.lat,
      lng:
        typeof aiCoords?.lng === 'number' && Math.abs(aiCoords.lng) <= 180
          ? aiCoords.lng
          : baseEvent.coordinates.lng,
      city: String(aiCoords?.city || baseEvent.coordinates.city),
      regionCode: String(
        aiCoords?.regionCode || baseEvent.coordinates.regionCode
      ),
      asnOrHub: String(aiCoords?.asnOrHub || baseEvent.coordinates.asnOrHub),
    };

    const aiFilm = aiData.filmScene as Record<string, unknown> | undefined;
    const actRaw = String(aiFilm?.act ?? 'II').toUpperCase();
    const act: 'I' | 'II' | 'III' =
      actRaw === 'I' || actRaw === 'III' ? actRaw : 'II';

    return {
      ...baseEvent,
      title: String(aiData.title || baseEvent.title),
      summary: String(aiData.summary || baseEvent.summary),
      technicalDetails: String(
        aiData.technicalDetails || baseEvent.technicalDetails
      ),
      sector: validSectors.includes(aiData.sector as SectorType)
        ? (aiData.sector as SectorType)
        : baseEvent.sector,
      track: validTracks.includes(aiData.track as ResearchTrack)
        ? (aiData.track as ResearchTrack)
        : baseEvent.track,
      threatMechanism: validThreats.includes(
        aiData.threatMechanism as ThreatMechanismId
      )
        ? (aiData.threatMechanism as ThreatMechanismId)
        : baseEvent.threatMechanism,
      platformLayer: validLayers.includes(
        aiData.platformLayer as PlatformLayerId
      )
        ? (aiData.platformLayer as PlatformLayerId)
        : baseEvent.platformLayer,
      coordinates: mergedCoords,
      sourceName: String(aiData.sourceName || baseEvent.sourceName),
      reliabilityGrade: validGrades.includes(
        aiData.reliabilityGrade as ReliabilityGrade
      )
        ? (aiData.reliabilityGrade as ReliabilityGrade)
        : baseEvent.reliabilityGrade,
      spofNode: String(aiData.spofNode || baseEvent.spofNode),
      latencySpikeMs:
        typeof aiData.latencySpikeMs === 'number'
          ? aiData.latencySpikeMs
          : baseEvent.latencySpikeMs,
      marketImpactBps:
        typeof aiData.marketImpactBps === 'number'
          ? aiData.marketImpactBps
          : baseEvent.marketImpactBps,
      disinfoVelocity:
        typeof aiData.disinfoVelocity === 'number'
          ? aiData.disinfoVelocity
          : baseEvent.disinfoVelocity,
      scenarioDelta:
        (aiData.scenarioDelta as LiveEvent['scenarioDelta']) ||
        baseEvent.scenarioDelta,
      achEvidence:
        (aiData.achEvidence as LiveEvent['achEvidence']) ||
        baseEvent.achEvidence,
      redTeamCounter: String(
        aiData.redTeamCounter || baseEvent.redTeamCounter
      ),
      aiAnalyzed: aiAnalysisQuality?.confidenceMethod === 'deterministic_rules_not_a_probability'
        ? Boolean(baseEvent.aiAnalyzed)
        : true,
      aiAnalysisQuality: aiAnalysisQuality || baseEvent.aiAnalysisQuality,
      filmScene: aiFilm
        ? {
            id: `scene-${baseEvent.id}`,
            act,
            sceneNumber: baseEvent.sequence,
            timecode: `T+${String(baseEvent.elapsedMinutes).padStart(3, '0')}m`,
            location: String(aiFilm.location || mergedCoords.city),
            title: String(aiFilm.title || baseEvent.title),
            protagonists: String(
              aiFilm.protagonists || 'Forensic & Operations Team'
            ),
            groundedReality: String(
              aiFilm.groundedReality || baseEvent.summary
            ),
            dramaticConflict: String(aiFilm.dramaticConflict || ''),
            dialogueExcerpt: String(aiFilm.dialogueExcerpt || ''),
            linkedEventId: baseEvent.id,
            dominantScenarioAtBeat: currentProbs.dominant,
          }
        : generateFilmBeatFromEvent(
            baseEvent,
            currentProbs,
            baseEvent.sequence,
            locale
          ),
    };
  };

  const handleAddEvent = async (draft: EventDraftInput, useAi: boolean) => {
    setApiError(null);
    setApiNotice(null);
    const nextSequence = events.length + 1;
    const lastElapsed = events[events.length - 1]?.elapsedMinutes ?? 0;
    const baseEvent = buildDeterministicEventAnalysis(
      draft,
      nextSequence,
      lastElapsed + 16,
      locale
    );

    if (!useAi) {
      const nextList = [...events, baseEvent];
      const nextProbs = computeScenarioProbabilities(nextList);
      baseEvent.filmScene = generateFilmBeatFromEvent(
        baseEvent,
        nextProbs,
        nextSequence,
        locale
      );
      setEvents(nextList);
      setSelectedItem({ kind: 'event', id: baseEvent.id });
      setIsAddModalOpen(false);
      return;
    }

    setIsAnalyzingAi(true);
    try {
      const res = await fetch('/api/analyze-event', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mode: 'analyze',
          locale,
          event: baseEvent,
          contextEvents: analysisEvents,
          mathMetrics,
        }),
      });
      const payload = await res.json();
      if (!res.ok && [
        'AI_PROVIDER_QUOTA_EXHAUSTED',
        'AI_PROVIDER_RATE_LIMITED',
        'AI_PROVIDER_UNAVAILABLE',
      ].includes(payload.code)) {
        // Keep the already-built local event available when the external AI provider
        // is out of quota or temporarily unreachable. It is deliberately not marked
        // as AI-analyzed and no premium entitlement check is bypassed.
        const nextList = [...events, baseEvent];
        const nextProbs = computeScenarioProbabilities([...analysisEvents, baseEvent]);
        baseEvent.filmScene = generateFilmBeatFromEvent(
          baseEvent,
          nextProbs,
          nextSequence,
          locale
        );
        setEvents(nextList);
        setSelectedItem({ kind: 'event', id: baseEvent.id });
        setIsAddModalOpen(false);
        setApiError(locale === 'ar'
          ? 'تعذر الوصول إلى Gemini؛ أُضيف الحدث بالتحليل المحلي الحتمي. لم يُنتج تحليل ذكاء اصطناعي.'
          : 'Gemini is unavailable; the event was added with local deterministic analysis. No AI analysis was generated.');
        return;
      }
      if (!res.ok) {
        setApiError(payload.error || UI_COPY[locale].geminiErrTitle);
        return;
      }
      if (payload.history?.saved === true) window.dispatchEvent(new Event('foresight:analysis-history-updated'));
      if (payload.mode === 'deterministic_fallback' && payload.note) setApiNotice(payload.note);
      const enriched = mergeAiAnalysisIntoEvent(baseEvent, payload.analysis, probabilities, payload.analysisQuality);
      setEvents((prev) => [...prev, enriched]);
      setSelectedItem({ kind: 'event', id: enriched.id });
      setIsAddModalOpen(false);
    } catch (err) {
      setApiError(
        err instanceof Error ? err.message : UI_COPY[locale].geminiErrConnect
      );
    } finally {
      setIsAnalyzingAi(false);
    }
  };

  const handleRunDeepAiOnExisting = async (target: LiveEvent) => {
    setApiError(null);
    setApiNotice(null);
    setIsAnalyzingAi(true);
    try {
      const res = await fetch('/api/analyze-event', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mode: 'analyze',
          locale,
          event: target,
          contextEvents: analysisEvents.filter((e) => e.id !== target.id),
          mathMetrics,
        }),
      });
      const payload = await res.json();
      if (!res.ok) {
        setApiError(payload.error || UI_COPY[locale].geminiErrTitle);
        return;
      }
      if (payload.history?.saved === true) window.dispatchEvent(new Event('foresight:analysis-history-updated'));
      if (payload.mode === 'deterministic_fallback' && payload.note) setApiNotice(payload.note);
      const enriched = mergeAiAnalysisIntoEvent(target, payload.analysis, probabilities, payload.analysisQuality);
      setEvents((prev) =>
        prev.map((ev) => (ev.id === target.id ? enriched : ev))
      );
    } catch (err) {
      setApiError(
        err instanceof Error ? err.message : UI_COPY[locale].geminiErrConnect
      );
    } finally {
      setIsAnalyzingAi(false);
    }
  };

  const handleSimulateAiEvent = async () => {
    setApiError(null);
    setApiNotice(null);
    setIsAnalyzingAi(true);
    try {
      const res = await fetch('/api/analyze-event', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mode: 'simulate_next',
          locale,
          contextEvents: analysisEvents,
          mathMetrics,
        }),
      });
      const payload = await res.json();
      if (!res.ok) {
        setApiError(payload.error || UI_COPY[locale].geminiErrTitle);
        return;
      }
      if (payload.history?.saved === true) window.dispatchEvent(new Event('foresight:analysis-history-updated'));
      if (payload.mode === 'deterministic_fallback') {
        setApiNotice(payload.note || 'No model forecast was generated; deterministic fallback used only the supplied context.');
        return;
      }

      const nextSequence = events.length + 1;
      const lastEvent = analysisEvents[analysisEvents.length - 1];
      const skeleton = buildDeterministicEventAnalysis(
        {
          title: String(payload.analysis?.title || 'Projected Live Event'),
          summary: String(payload.analysis?.summary || 'Live path projection'),
          sector: 'finance',
          track: 'contagion',
          threatMechanism: 'algo_contagion',
          platformLayer: 'financial_hft',
          city: 'Tokyo',
          lat: 35.6762,
          lng: 139.6503,
          sourceName: String(
            payload.analysis?.sourceName || 'Hypothetical scenario model (not a verified source)'
          ),
          reliabilityGrade: 'B2',
          spofNode: String(
            payload.analysis?.spofNode ||
              lastEvent?.spofNode ||
              'Central Clearing Node'
          ),
          parentEventId: lastEvent?.id ?? null,
          marketImpactBps: 0,
          latencySpikeMs: 0,
          disinfoVelocity: 0,
        },
        nextSequence,
        (lastEvent?.elapsedMinutes ?? 0) + 18,
        locale
      );
      const enriched = mergeAiAnalysisIntoEvent(skeleton, payload.analysis, probabilities, payload.analysisQuality);
      setEvents((prev) => [...prev, enriched]);
      setSelectedItem({ kind: 'event', id: enriched.id });
    } catch (err) {
      setApiError(
        err instanceof Error ? err.message : UI_COPY[locale].geminiErrConnect
      );
    } finally {
      setIsAnalyzingAi(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#07070B] text-[#F3F4F6]">
      <TopNav
        locale={locale}
        onChangeLocale={setStoredLocale}
        onResetSelection={() => setSelectedItem(null)}
        onOpenAddEvent={() => setIsAddModalOpen(true)}
        onOpenOnboarding={() => setIsOnboardingOpen(true)}
        onOpenSubscription={() => setIsSubscriptionOpen(true)}
        exportSnapshot={{
          events: localizedEvents,
          globalSignals,
          forecasts,
          scenarioProbabilities: probabilities,
          trajectoryMetrics: mathMetrics,
          achRankings,
          platformImpactMatrix: platformMatrix,
          sourceCoverage: {
            lastSenseUtc,
            coverageNote: senseCoverageNote,
            sourceCounts: senseSourceCounts,
          },
          selectedItem,
          selectedDossier,
        }}
      />
      <GatewayNavigation locale={locale} />
      <ReleaseNotice72h locale={locale} />

      <section
        id="premium-membership"
        dir={locale === 'ar' ? 'rtl' : 'ltr'}
        className="mx-4 mt-3 rounded-xl border border-violet-300/20 bg-violet-300/[0.045] px-4 py-3 md:mx-6"
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-sm font-bold text-violet-100">
              {locale === 'ar' ? 'عضوية Foresight Paths Premium' : 'Foresight Paths Premium'}
            </h2>
            <p className="mt-1 text-xs text-slate-300">
              {locale === 'ar'
                ? '0.0001 Pi لمدة 30 يوماً · التجديد يدوي · تحقق من حالة اشتراكك هنا'
                : '0.0001 Pi for 30 days · manual renewal · check your membership here'}
            </p>
          </div>
          <button
            type="button"
            onClick={() => setIsSubscriptionOpen(true)}
            className="inline-flex min-h-9 items-center gap-2 rounded-lg bg-violet-600 px-4 py-2 text-xs font-bold text-white transition hover:bg-violet-500 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violet-300"
          >
            {locale === 'ar' ? 'إدارة الاشتراك' : 'Manage membership'}
          </button>
        </div>
      </section>

      {senseCoverageNote && (
        <section
          aria-label={locale === 'ar' ? 'تغطية مصادر الرصد' : 'Global signal source coverage'}
          className="mx-4 mt-3 rounded-md border border-white/10 bg-white/[0.03] px-4 py-3 text-xs text-white/70 md:mx-6"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="font-semibold text-white/90">
              {locale === 'ar'
                ? (senseSourceStatus?.usgs === 'ok' && senseSourceStatus?.nasaEonet === 'ok' && senseSourceStatus?.gdacs === 'ok'
                  ? 'تغطية المصادر: جميع المصادر المباشرة متاحة'
                  : 'تغطية المصادر: جزئية')
                : (senseSourceStatus?.usgs === 'ok' && senseSourceStatus?.nasaEonet === 'ok' && senseSourceStatus?.gdacs === 'ok'
                  ? 'Source coverage: all connected live feeds available'
                  : 'Source coverage: partial')}
            </p>
            {senseSourceCounts && (
              <p aria-live="polite" className="tabular-nums">
                USGS {senseSourceCounts.usgsCount ?? 0} · NASA EONET {senseSourceCounts.eonetCount ?? 0} · GDACS {senseSourceCounts.gdacsCount ?? 0}
              </p>
            )}
          </div>
          <p className="mt-1 leading-relaxed">{senseCoverageNote}</p>
        </section>
      )}

      {/* Primary Experience: Full-Screen Interactive World Map */}
      <main id="global-intelligence">
        <FullScreenMapCanvas
          locale={locale}
          isProMode={isProMode}
          events={mapPresentation.events}
          forecasts={mapPresentation.forecasts}
          geodesicArcs={mapPresentation.geodesicArcs}
          globalSignals={globalSignals}
          lastSenseUtc={lastSenseUtc}
          sourceStatus={senseSourceStatus}
          isSensingNow={isSensingNow}
          autoSenseEnabled={autoSenseEnabled}
          onToggleAutoSense={() => setAutoSenseEnabled((v) => !v)}
          onSenseNow={() => void handleSenseNow()}
          onOpenCloudAgents={() => router.push('/portals/agent-marketplace')}
          qClockMinuteTick={qClockMinuteTick}
          selectedItem={selectedItem}
          onSelectItem={setSelectedItem}
          isStreaming={effectiveStreaming}
          onToggleStream={() => {
            if (remainingSeedEvents.length === 0) return;
            setIsStreaming((v) => !v);
          }}
          onStepForward={handleStepForward}
          onResetTimeline={handleResetTimeline}
          onSimulateAiEvent={handleSimulateAiEvent}
          isSimulatingAi={isAnalyzingAi}
          hasMoreSeedEvents={remainingSeedEvents.length > 0}
        />
      </main>

      <MapIntelligenceWorkbench
        locale={locale}
        signals={globalSignals}
        forecasts={mapPresentation.forecasts}
        lastSenseUtc={lastSenseUtc}
        sourceStatus={senseSourceStatus}
        coverageNote={senseCoverageNote}
        onSelectItem={setSelectedItem}
      />

      <CommandCenterCanvas
        locale={locale}
        events={analysisEvents}
        signals={globalSignals}
        selectedItem={selectedItem}
        senseSourceStatus={senseSourceStatus ?? undefined}
        senseFetchedAtUtc={lastSenseUtc ?? undefined}
        senseCoverageNote={senseCoverageNote ?? undefined}
        scenarioProbabilities={probabilities}
      />

      <LiveNewsPanel locale={locale} />

      <LinkScannerPanel locale={locale} />

      <ProjectEconomicsPanel locale={locale} />
      <PFOPlanEconomicsPanel locale={locale} />
      <MarketIndicatorsPanel locale={locale} />

      <ObservatoryAnalyticsPanel
        locale={locale}
        eventCount={analysisEvents.length}
        events={analysisEvents}
        globalSignals={globalSignals}
        forecasts={forecasts}
        selectedItem={selectedItem}
        onSelectItem={setSelectedItem}
        forecastCount={forecasts.length}
        probabilities={probabilities}
        metrics={mathMetrics}
        hypotheses={achRankings}
        platformImpact={platformMatrix}
        lastSenseUtc={lastSenseUtc}
        coverageNote={senseCoverageNote}
        sourceCounts={senseSourceCounts}
      />

      <section id="service-health" className="mx-4 my-4 md:mx-6">
        <ServiceStatusPanel locale={locale} />
      </section>

      <AnalysisHistoryPanel locale={locale} />

      {apiNotice && (
        <div
          role="status"
          className="fixed top-16 left-4 right-4 z-50 mx-auto flex max-w-xl items-center justify-between gap-4 rounded-md border border-[#2B2856] bg-[#101124]/95 px-4 py-3 text-xs font-medium text-[#C4B5FD] shadow-xl backdrop-blur-md"
        >
          <span>{apiNotice}</span>
          <button
            type="button"
            onClick={() => setApiNotice(null)}
            aria-label={UI_COPY[locale].closeLabel}
            className="rounded p-1 hover:bg-white/10"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      )}

      {apiError && (
        <div
          role="alert"
          className="fixed top-16 left-4 right-4 z-50 mx-auto flex max-w-xl items-center justify-between gap-4 rounded-md border border-[#DC2626] bg-[#1F0910]/95 px-4 py-3 text-xs font-medium text-[#FDA4AF] shadow-xl backdrop-blur-md"
        >
          <div className="flex items-center gap-2">
            <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{apiError}</span>
          </div>
          <button
            type="button"
            onClick={() => setApiError(null)}
            aria-label={UI_COPY[locale].closeLabel}
            className="rounded p-1 hover:bg-white/10"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      )}



      {isSubscriptionOpen && (
        <div className="fixed inset-0 z-[100] overflow-y-auto bg-black/80 p-3 backdrop-blur-sm sm:p-6">
          <div className="mx-auto flex min-h-full max-w-3xl items-start justify-center py-3 sm:py-8">
            <section
              role="dialog"
              aria-modal="true"
              aria-labelledby="home-premium-dialog-title"
              dir={locale === 'ar' ? 'rtl' : 'ltr'}
              className="w-full overflow-hidden rounded-2xl border border-violet-300/25 bg-[#090D17] shadow-2xl"
            >
              <div className="flex items-center justify-between gap-3 border-b border-white/10 px-4 py-3">
                <h2 id="home-premium-dialog-title" className="text-sm font-bold text-violet-100">
                  {locale === 'ar' ? 'الاشتراك والميزات المميزة' : 'Premium membership and features'}
                </h2>
                <button
                  type="button"
                  onClick={() => setIsSubscriptionOpen(false)}
                  aria-label={locale === 'ar' ? 'إغلاق نافذة الاشتراك' : 'Close membership dialog'}
                  className="rounded-lg border border-white/10 p-2 text-slate-300 transition hover:bg-white/10 hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violet-300"
                >
                  <X className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
              <div className="max-h-[calc(100vh-7rem)] overflow-y-auto p-1 sm:p-2">
                <PiMonthlySubscriptionPanel locale={locale} />
              </div>
            </section>
          </div>
        </div>
      )}

      {/* Instant Full Scenario Slide-Over on Clicking ANY News, Forecast, Global Signal, or Encrypted Map Node */}
      <ScenarioDetailDrawer
        locale={locale}
        dossier={selectedDossier}
        onClose={() => setSelectedItem(null)}
        onAnalyzeEventWithAi={handleRunDeepAiOnExisting}
        onSimulateNextWithAi={handleSimulateAiEvent}
        isAnalyzingAi={isAnalyzingAi}
      />

      <OnboardingTour key={isOnboardingOpen ? 'manual-tour' : 'first-run-tour'} locale={locale} open={!onboardingCompleted || isOnboardingOpen} onClose={() => setIsOnboardingOpen(false)} />
      <AddEventModal
        open={isAddModalOpen}
        locale={locale}
        existingEvents={localizedEvents}
        onClose={() => setIsAddModalOpen(false)}
        onSubmitEvent={handleAddEvent}
        isSubmitting={isAnalyzingAi}
      />
      <footer className="border-t border-white/10 bg-[#090A12] px-4 py-5 text-xs text-white/50">
        <div className="mx-auto flex max-w-[1600px] flex-wrap items-center justify-between gap-3">
          <span>© {new Date().getUTCFullYear()} Foresight Paths</span>
          <Link href="/privacy" className="text-cyan-200/80 underline-offset-4 hover:text-cyan-100 hover:underline">
            Privacy Policy
          </Link>
        </div>
      </footer>
    </div>
  );
}
