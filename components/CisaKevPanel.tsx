'use client';

import { useCallback, useEffect, useState } from 'react';
import type { AppLocale } from '@/lib/types';
import { PORTAL_WIDGET_COPY, resolvePortalLocale } from '@/lib/portal-widget-i18n';

type Vulnerability = {
  cveID: string;
  vendorProject: string;
  product: string;
  vulnerabilityName: string;
  dateAdded: string;
  shortDescription: string;
  requiredAction: string;
  dueDate: string;
  knownRansomwareCampaignUse: 'Known' | 'Unknown' | null;
  forensicTriage: 'Yes' | 'No' | null;
  cwes: string[];
  nvdUrl: string;
};

type Payload = {
  status: 'ok';
  sourceUrl: string;
  catalogVersion: string;
  dateReleased: string;
  fetchedAtUtc: string;
  count: number;
  validatedCount: number;
  vulnerabilities: Vulnerability[];
  note: string;
};

const DATE_LOCALE: Record<AppLocale, string> = {
  en: 'en-US',
  ar: 'ar',
  fr: 'fr-FR',
  id: 'id-ID',
  vi: 'vi-VN',
};

export default function CisaKevPanel({ locale }: { locale: AppLocale }) {
  const language = resolvePortalLocale(locale);
  const copy = PORTAL_WIDGET_COPY[language].cyber;
  const [data, setData] = useState<Payload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const refresh = useCallback(async () => {
    setLoading(true);
    try {
      const response = await fetch('/api/cyber/kev', { cache: 'no-store' });
      const payload = await response.json().catch(() => null) as Payload | null;
      if (!response.ok || !payload || payload.status !== 'ok' || !Array.isArray(payload.vulnerabilities)) {
        throw new Error('CISA_KEV_UNAVAILABLE');
      }
      setData(payload);
      setError('');
    } catch {
      setError(copy.failed);
    } finally {
      setLoading(false);
    }
  }, [copy.failed]);

  useEffect(() => {
    const initialFetch = window.setTimeout(() => { void refresh(); }, 0);
    const interval = window.setInterval(() => { void refresh(); }, 15 * 60 * 1000);
    return () => {
      window.clearTimeout(initialFetch);
      window.clearInterval(interval);
    };
  }, [refresh]);

  const items = data?.vulnerabilities ?? [];

  return (
    <section
      id="cyber-defense"
      aria-label={copy.aria}
      dir={language === 'ar' ? 'rtl' : 'ltr'}
      className="mx-4 my-4 rounded-xl border border-rose-400/15 bg-[#120D16] p-4 md:mx-6"
    >
      <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-sm font-bold text-white">{copy.heading}</h2>
          <p className="mt-1 text-[11px] text-white/50">{copy.subtitle}</p>
        </div>
        <div className="flex items-center gap-2">
          <a href="https://www.cisa.gov/known-exploited-vulnerabilities-catalog" target="_blank" rel="noopener noreferrer" className="rounded border border-rose-300/20 px-3 py-1.5 text-xs text-rose-100 hover:bg-rose-500/10">
            {copy.catalog}
          </a>
          <button type="button" onClick={() => void refresh()} disabled={loading} className="rounded border border-white/15 px-3 py-1.5 text-xs text-white/80 disabled:opacity-50">
            {loading ? copy.refreshing : copy.refresh}
          </button>
        </div>
      </div>

      {error && <p role="status" className="mb-3 text-xs text-amber-200">{error}</p>}

      {data && (
        <>
          <div className="mb-3 flex flex-wrap gap-x-4 gap-y-1 text-[10px] text-white/50">
            <span>{copy.catalogVersion}: {data.catalogVersion}</span>
            <span>{copy.entries}: {data.count}</span>
            <span>{copy.validated}: {data.validatedCount}</span>
            <span>{copy.released}: {new Date(data.dateReleased).toLocaleDateString(DATE_LOCALE[language], { timeZone: 'UTC' })}</span>
          </div>
          <div className="grid gap-3 lg:grid-cols-2">
            {items.slice(0, 8).map((item) => (
              <article key={item.cveID} className="rounded-lg border border-white/10 bg-[#090A10] p-3">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <a href={item.nvdUrl} target="_blank" rel="noopener noreferrer" className="font-mono text-xs font-semibold text-rose-200 underline underline-offset-2">{item.cveID}</a>
                    <h3 className="mt-1 text-xs font-semibold text-white">{item.vulnerabilityName}</h3>
                    <p className="mt-1 text-[10px] text-white/55">{item.vendorProject} · {item.product}</p>
                  </div>
                  {item.knownRansomwareCampaignUse === 'Known' && (
                    <span className="rounded bg-rose-500/15 px-2 py-1 text-[10px] text-rose-100">
                      {copy.knownRansomware}
                    </span>
                  )}
                </div>
                <p className="mt-2 text-[11px] leading-5 text-white/75">{item.shortDescription}</p>
                <div className="mt-2 rounded-md border border-amber-300/10 bg-amber-950/15 p-2">
                  <p className="text-[10px] font-semibold text-amber-100">{copy.action}</p>
                  <p className="mt-1 text-[11px] leading-5 text-amber-50/80">{item.requiredAction}</p>
                </div>
                <div className="mt-2 flex flex-wrap gap-3 text-[10px] text-white/45">
                  <span>{copy.added}: {new Date(item.dateAdded).toLocaleDateString(DATE_LOCALE[language], { timeZone: 'UTC' })}</span>
                  <span>{copy.due}: {new Date(item.dueDate).toLocaleDateString(DATE_LOCALE[language], { timeZone: 'UTC' })}</span>
                  {item.cwes.length > 0 && <span>{item.cwes.join(', ')}</span>}
                </div>
              </article>
            ))}
            {items.length === 0 && <p className="text-xs text-white/50">{copy.empty}</p>}
          </div>
          <p className="mt-4 border-t border-white/10 pt-3 text-[10px] leading-relaxed text-white/45">
            {copy.originalText} {copy.caveat}
          </p>
          <p className="mt-2 text-[10px] text-white/35">
            {copy.lastFetched}: {new Date(data.fetchedAtUtc).toLocaleString(DATE_LOCALE[language], { timeZone: 'UTC' })} UTC
          </p>
        </>
      )}
    </section>
  );
}
