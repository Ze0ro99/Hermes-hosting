'use client';

import { useEffect, useMemo, useState } from 'react';
import {
  buildDeterministicEventAnalysis,
  buildTrajectoryGraph,
  computePiTrajectoryMetrics,
  computePlatformImpactMatrix,
  computeScenarioProbabilities,
  generateNextForecasts,
} from '@/lib/trajectory-engine';
import { localizeEvent } from '@/lib/i18n';
import { SEMIOTIC_MARKERS, SEED_EVENTS } from '@/lib/seed-data';
import type { AppLocale, EventDraftInput, LiveEvent } from '@/lib/types';
import RiskAgentGeneratorView from './RiskAgentGeneratorView';
import VisualPathBuilder from './VisualPathBuilder';
import { STUDIO_COPY } from '@/lib/studio-i18n';
import { clearNeural4DDraft, readNeural4DDraft } from '@/lib/obsidian/neural4d-draft-storage.mjs';

function readText(value: unknown, fallback: string): string {
  return typeof value === 'string' && value.trim().length > 0
    ? value.trim().slice(0, 800)
    : fallback;
}

function readNumber(
  value: unknown,
  minimum: number,
  maximum: number,
  fallback: number,
): number {
  return typeof value === 'number' && Number.isFinite(value)
    ? Math.min(maximum, Math.max(minimum, value))
    : fallback;
}

export default function AgentContractStudioPortal({
  locale,
}: {
  locale: AppLocale;
}) {
  const copy = STUDIO_COPY[locale];
  const [events, setEvents] = useState<LiveEvent[]>(() => SEED_EVENTS.slice(0, 4));
  const [selectedEventId, setSelectedEventId] = useState<string | null>(
    () => SEED_EVENTS[3]?.id ?? SEED_EVENTS[0]?.id ?? null,
  );
  const [isStreaming, setIsStreaming] = useState(false);
  const [isSimulatingAi, setIsSimulatingAi] = useState(false);
  const [error, setError] = useState('');
  const [neural4dDraft, setNeural4DDraft] = useState<ReturnType<typeof readNeural4DDraft>>(null);

  const localizedEvents = useMemo(
    () => events.map((event) => localizeEvent(event, locale)),
    [events, locale],
  );
  const probabilities = useMemo(
    () => computeScenarioProbabilities(localizedEvents),
    [localizedEvents],
  );
  const mathMetrics = useMemo(
    () =>
      computePiTrajectoryMetrics(
        localizedEvents,
        SEMIOTIC_MARKERS,
        probabilities,
        locale,
      ),
    [localizedEvents, probabilities, locale],
  );
  const forecasts = useMemo(
    () => generateNextForecasts(localizedEvents, probabilities, mathMetrics, locale),
    [localizedEvents, probabilities, mathMetrics, locale],
  );
  const graph = useMemo(
    () => buildTrajectoryGraph(localizedEvents, selectedEventId, forecasts, locale),
    [localizedEvents, selectedEventId, forecasts, locale],
  );
  const platformMatrix = useMemo(
    () => computePlatformImpactMatrix(localizedEvents, locale),
    [localizedEvents, locale],
  );
  const remainingSeedEvents = useMemo(
    () => SEED_EVENTS.filter((seed) => !events.some((event) => event.id === seed.id)),
    [events],
  );

  useEffect(() => {
    const url = new URL(window.location.href);
    if (url.searchParams.get('source') !== 'neural4d') return;
    const timer = window.setTimeout(() => {
      const imported = readNeural4DDraft(window.localStorage);
      if (imported) setNeural4DDraft(imported);
    }, 0);
    url.searchParams.delete('source');
    window.history.replaceState({}, '', url.pathname + url.search + url.hash);
    return () => window.clearTimeout(timer);
  }, []);

  useEffect(() => {
    if (!isStreaming) return;

    const timer = window.setInterval(() => {
      setEvents((current) => {
        const nextSeed = SEED_EVENTS.find(
          (seed) => !current.some((event) => event.id === seed.id),
        );
        if (!nextSeed) {
          setIsStreaming(false);
          return current;
        }
        setSelectedEventId(nextSeed.id);
        return [...current, nextSeed];
      });
    }, 3200);

    return () => window.clearInterval(timer);
  }, [isStreaming]);

  const handleStepForward = () => {
    const nextSeed = remainingSeedEvents[0];
    if (!nextSeed) return;
    setEvents((current) => [...current, nextSeed]);
    setSelectedEventId(nextSeed.id);
  };

  const handleResetTimeline = () => {
    const initialEvents = SEED_EVENTS.slice(0, 3);
    setIsStreaming(false);
    setEvents(initialEvents);
    setSelectedEventId(initialEvents[initialEvents.length - 1]?.id ?? null);
    setError('');
  };

  const handleSimulateAiEvent = async () => {
    setError('');
    setIsSimulatingAi(true);

    try {
      const response = await fetch('/api/analyze-event', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mode: 'simulate_next',
          locale,
          contextEvents: localizedEvents,
          mathMetrics,
        }),
      });
      const payload = (await response.json()) as {
        error?: string;
        note?: string;
        mode?: string;
        analysis?: Record<string, unknown>;
        analysisQuality?: LiveEvent['aiAnalysisQuality'];
      };

      if (!response.ok || !payload.analysis) {
        throw new Error(copy.forecastFailed);
      }
      if (payload.mode === 'deterministic_fallback') {
        setError(payload.note || copy.forecastFailed);
        return;
      }

      const analysis = payload.analysis;
      const rawCoordinates =
        analysis.coordinates && typeof analysis.coordinates === 'object'
          ? (analysis.coordinates as Record<string, unknown>)
          : {};
      const lastEvent = localizedEvents[localizedEvents.length - 1];

      const draft: EventDraftInput = {
        title: readText(analysis.title, copy.fallbackTitle),
        summary: readText(analysis.summary, copy.fallbackSummary),
        sector: 'finance',
        track: 'contagion',
        threatMechanism: 'algo_contagion',
        platformLayer: 'financial_hft',
        city: readText(rawCoordinates.city, copy.unverifiedLocation),
        lat: readNumber(rawCoordinates.lat, -90, 90, 35.6762),
        lng: readNumber(rawCoordinates.lng, -180, 180, 139.6503),
        sourceName: copy.modelSource,
        reliabilityGrade: 'D4',
        spofNode: readText(analysis.spofNode, copy.unverifiedProjection),
        parentEventId: lastEvent?.id ?? null,
        marketImpactBps: readNumber(analysis.marketImpactBps, 0, 5000, 0),
        latencySpikeMs: readNumber(analysis.latencySpikeMs, 0, 10000, 0),
        disinfoVelocity: readNumber(analysis.disinfoVelocity, 0, 100, 0),
      };

      const nextEvent = buildDeterministicEventAnalysis(
        draft,
        events.length + 1,
        (lastEvent?.elapsedMinutes ?? 0) + 18,
        locale,
      );
      const enriched: LiveEvent = {
        ...nextEvent,
        title: readText(analysis.title, nextEvent.title),
        summary: readText(analysis.summary, nextEvent.summary),
        technicalDetails: readText(analysis.technicalDetails, nextEvent.technicalDetails),
        sourceName: draft.sourceName,
        reliabilityGrade: 'D4',
        spofNode: draft.spofNode,
        coordinates: {
          ...nextEvent.coordinates,
          lat: draft.lat ?? nextEvent.coordinates.lat,
          lng: draft.lng ?? nextEvent.coordinates.lng,
          city: draft.city ?? nextEvent.coordinates.city,
        },
        aiAnalyzed: true,
        aiAnalysisQuality: payload.analysisQuality,
      };

      setEvents((current) => [...current, enriched]);
      setSelectedEventId(enriched.id);
    } catch {
      setError(copy.analysisFailed);
    } finally {
      setIsSimulatingAi(false);
    }
  };

  return (
    <>
      {error && (
        <p role="alert" className="mb-4 rounded-lg border border-rose-400/30 bg-rose-950/20 p-3 text-sm text-rose-200">
          {error}
        </p>
      )}
      {neural4dDraft && (
        <section className="mb-4 rounded-xl border border-cyan-300/25 bg-cyan-300/[0.04] p-4" aria-labelledby="neural4d-studio-draft-title">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-cyan-200">4D Observatory hand-off · Local draft</p>
              <h2 id="neural4d-studio-draft-title" className="mt-1 text-sm font-bold text-white">{locale === 'ar' ? 'مسودة المحرك الرباعي الأبعاد' : 'Neural 4D investigation draft'}</h2>
              <p className="mt-1 text-[10px] text-slate-400">{locale === 'ar' ? 'مستوردة محليًا على هذا الجهاز؛ لم تُنشأ كوكيل مسجّل أو عقد منشور.' : 'Imported locally on this device; no registered agent or deployed contract was created.'}</p>
            </div>
            <div className="flex gap-2">
              <button type="button" onClick={() => {
                const blob = new Blob([JSON.stringify(neural4dDraft, null, 2)], { type: 'application/json;charset=utf-8' });
                const objectUrl = URL.createObjectURL(blob);
                const anchor = document.createElement('a');
                anchor.href = objectUrl;
                anchor.download = 'foresight-neural4d-studio-draft.json';
                anchor.click();
                window.setTimeout(() => URL.revokeObjectURL(objectUrl), 1000);
              }} className="rounded-lg border border-white/15 px-3 py-2 text-[10px] text-slate-200">{locale === 'ar' ? 'تصدير JSON' : 'Export JSON'}</button>
              <button type="button" onClick={() => { clearNeural4DDraft(window.localStorage); setNeural4DDraft(null); }} className="rounded-lg border border-white/15 px-3 py-2 text-[10px] text-slate-300">{locale === 'ar' ? 'مسح المسودة' : 'Clear draft'}</button>
            </div>
          </div>
          <div className="mt-3 grid gap-2 sm:grid-cols-3">
            <div className="rounded-lg bg-black/20 p-3"><p className="text-[10px] text-slate-400">Rnext · {locale === 'ar' ? 'مؤشر إرشادي' : 'heuristic'}</p><p className="mt-1 font-bold text-rose-200">{neural4dDraft.riskIndex.toFixed(1)}%</p></div>
            <div className="rounded-lg bg-black/20 p-3"><p className="text-[10px] text-slate-400">Φπ</p><p className="mt-1 font-bold text-cyan-200">{neural4dDraft.phiPi.toFixed(3)}</p></div>
            <div className="rounded-lg bg-black/20 p-3"><p className="text-[10px] text-slate-400">Hermes SoloHost</p><p className="mt-1 font-bold text-emerald-200">{neural4dDraft.hermesPaired ? (locale === 'ar' ? 'نبضة موثقة حديثًا' : 'Recent signed heartbeat') : (locale === 'ar' ? 'غير مقترن' : 'Not paired')}</p><p className="mt-1 text-[10px] text-slate-400">{neural4dDraft.hermesLastSeenAt || (locale === 'ar' ? 'لا توجد نبضة' : 'No heartbeat')}</p></div>
          </div>
          <div className="mt-3 grid gap-2 md:grid-cols-2">
            <div className="rounded-lg bg-black/20 p-3"><p className="text-[10px] font-semibold text-cyan-100">{locale === 'ar' ? 'تصور الوكيل المقترح — ليس عنصرًا مسجلًا في الكتالوج' : 'Suggested agent archetype — not a registered catalogue item'}</p><p className="mt-1 text-xs text-slate-200">{neural4dDraft.recommendedAgent}</p></div>
            <div className="rounded-lg bg-black/20 p-3"><p className="text-[10px] font-semibold text-amber-100">{locale === 'ar' ? 'مفهوم Soroban — مسودة فقط' : 'Soroban concept — draft only'}</p><p className="mt-1 text-xs text-slate-200">{neural4dDraft.sorobanSpec}</p></div>
          </div>
          <p className="mt-3 text-[10px] leading-5 text-slate-400">{neural4dDraft.caveat} · {locale === 'ar' ? 'افحص المصادر والفرضيات يدويًا قبل اعتماد أي تصميم.' : 'Review sources and hypotheses manually before accepting any design.'}</p>
        </section>
      )}
      <VisualPathBuilder locale={locale} />
      <RiskAgentGeneratorView
        locale={locale}
        events={localizedEvents}
        graph={graph}
        probabilities={probabilities}
        mathMetrics={mathMetrics}
        forecasts={forecasts}
        platformMatrix={platformMatrix}
        selectedEventId={selectedEventId}
        onSelectEventOnMap={setSelectedEventId}
        isStreaming={isStreaming}
        onToggleStream={() => setIsStreaming((value) => !value)}
        onStepForward={handleStepForward}
        onResetTimeline={handleResetTimeline}
        onSimulateAiEvent={() => void handleSimulateAiEvent()}
        isSimulatingAi={isSimulatingAi}
        hasMoreSeedEvents={remainingSeedEvents.length > 0}
      />
    </>
  );
}
