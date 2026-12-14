'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { Activity, AlertCircle, CheckCircle2, Clock3, RefreshCw, ShieldCheck } from 'lucide-react';
import type { AppLocale } from '@/lib/types';
import { PI_PROTOCOL_COPY, SERVICE_STATUS_COPY } from '@/lib/portal-i18n';
import { shouldRefreshServiceStatus } from '@/lib/service-status-polling.mjs';

type HealthPayload = {
  status?: string;
  checkedAt?: string;
  checkedAtUtc?: string;
  services?: Record<string, string>;
};

type ProtocolPayload = {
  ok?: boolean;
  latestLedger?: {
    protocolVersion?: number;
    sequence?: string | null;
  };
};

export default function ServiceStatusPanel({ locale }: { locale: AppLocale }) {
  const copy = SERVICE_STATUS_COPY[locale];
  const protocolCopy = PI_PROTOCOL_COPY[locale];
  const [payload, setPayload] = useState<HealthPayload | null>(null);
  const [protocol, setProtocol] = useState<ProtocolPayload | null>(null);
  const [protocolUnavailable, setProtocolUnavailable] = useState(false);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');
  const refreshingRef = useRef(false);

  const refresh = useCallback(async () => {
    if (!shouldRefreshServiceStatus(document.visibilityState, refreshingRef.current)) return;
    refreshingRef.current = true;
    setRefreshing(true);

    try {
      const [healthResult, protocolResult] = await Promise.allSettled([
        fetch('/api/health', { cache: 'no-store', headers: { Accept: 'application/json' } })
          .then(async (response) => {
            const next = await response.json().catch(() => null) as HealthPayload | null;
            if (!response.ok || !next || typeof next.services !== 'object' || next.services === null) {
              throw new Error('HEALTH_RESPONSE_UNAVAILABLE');
            }
            return next;
          }),
        fetch('/api/pi/network-readiness', { cache: 'no-store', headers: { Accept: 'application/json' } })
          .then(async (response) => {
            const next = await response.json().catch(() => null) as ProtocolPayload | null;
            if (!response.ok || !next?.ok || typeof next.latestLedger?.protocolVersion !== 'number') {
              throw new Error('PI_PROTOCOL_RESPONSE_UNAVAILABLE');
            }
            return next;
          }),
      ]);

      if (healthResult.status === 'fulfilled') {
        setPayload(healthResult.value);
        setError('');
      } else {
        setError(copy.refreshFailed);
      }

      if (protocolResult.status === 'fulfilled') {
        setProtocol(protocolResult.value);
        setProtocolUnavailable(false);
      } else {
        setProtocol(null);
        setProtocolUnavailable(true);
      }
    } finally {
      refreshingRef.current = false;
      setLoading(false);
      setRefreshing(false);
    }
  }, [copy.refreshFailed]);

  useEffect(() => {
    const refreshWhenVisible = () => {
      if (document.visibilityState === 'visible') void refresh();
    };

    refreshWhenVisible();
    const interval = window.setInterval(refreshWhenVisible, 60_000);
    document.addEventListener('visibilitychange', refreshWhenVisible);
    return () => {
      window.clearInterval(interval);
      document.removeEventListener('visibilitychange', refreshWhenVisible);
    };
  }, [refresh]);

  const services = payload?.services;
  const checkedAt = payload?.checkedAtUtc ?? payload?.checkedAt;

  return (
    <section
      aria-labelledby="service-status-heading"
      className="rounded-2xl border border-cyan-300/15 bg-[#0C111B] p-4 sm:p-6"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <Activity className="h-5 w-5 text-cyan-200" aria-hidden="true" />
          <h2 id="service-status-heading" className="text-base font-bold text-white">{copy.heading}</h2>
        </div>
        <button
          type="button"
          onClick={() => void refresh()}
          disabled={refreshing}
          className="inline-flex min-h-9 items-center gap-2 rounded-lg border border-cyan-300/25 bg-cyan-300/[0.07] px-3 py-2 text-xs font-semibold text-cyan-100 transition hover:bg-cyan-300/[0.13] disabled:cursor-wait disabled:opacity-50"
        >
          <RefreshCw className={refreshing ? 'h-3.5 w-3.5 animate-spin' : 'h-3.5 w-3.5'} aria-hidden="true" />
          {refreshing ? copy.refreshing : copy.refresh}
        </button>
      </div>

      {loading && !payload && (
        <p role="status" className="mt-5 text-sm text-slate-300">{copy.loading}</p>
      )}
      {error && (
        <p role="alert" className="mt-4 flex items-center gap-2 text-sm text-amber-200">
          <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />{error}
        </p>
      )}
      {!loading && !payload && !error && (
        <p role="status" className="mt-5 text-sm text-slate-300">{copy.unavailable}</p>
      )}

      {payload && services && (
        <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2 rounded-xl border border-white/10 bg-white/[0.025] p-3">
          <span className="inline-flex items-center gap-2 text-xs font-semibold text-white">
            {payload.status === 'operational_with_restricted_features'
              ? <CheckCircle2 className="h-4 w-4 text-emerald-300" aria-hidden="true" />
              : <ShieldCheck className="h-4 w-4 text-amber-200" aria-hidden="true" />}
            {payload.status === 'operational_with_restricted_features'
              ? copy.summaryOperational
              : copy.summarySetup}
          </span>
          {checkedAt && (
            <span className="inline-flex items-center gap-1.5 text-[10px] text-slate-400">
              <Clock3 className="h-3.5 w-3.5" aria-hidden="true" />
              {copy.checkedAt}: {new Date(checkedAt).toLocaleString(locale)}
            </span>
          )}
        </div>
      )}

      <details className="mt-4 rounded-xl border border-white/10 bg-white/[0.02] p-3">
        <summary id="pi-protocol-status-heading" className="cursor-pointer text-xs font-semibold text-slate-200">
          {protocolCopy.heading}
        </summary>
        {protocol?.latestLedger?.protocolVersion !== undefined ? (
          <div className="mt-3 flex flex-wrap gap-2">
            <span className="rounded-md border border-violet-300/20 bg-violet-300/[0.07] px-2 py-1 text-xs font-semibold text-violet-100">
              {protocolCopy.version(protocol.latestLedger.protocolVersion)}
            </span>
            {protocol.latestLedger.sequence && (
              <span className="rounded-md border border-white/10 bg-white/[0.03] px-2 py-1 text-xs text-slate-200">
                {protocolCopy.ledger(protocol.latestLedger.sequence)}
              </span>
            )}
          </div>
        ) : (
          <p role="status" className="mt-2 text-xs text-slate-400">
            {protocolUnavailable ? protocolCopy.unavailable : protocolCopy.loading}
          </p>
        )}
        <p className="mt-3 text-[11px] leading-6 text-slate-400">{protocolCopy.note}</p>
      </details>
      <p className="mt-4 text-xs leading-6 text-slate-400">{copy.note}</p>
    </section>
  );
}
