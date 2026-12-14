'use client';

import { useCallback, useEffect, useState } from 'react';
import type { AppLocale } from '@/lib/types';
import { PORTAL_WIDGET_COPY, resolvePortalLocale } from '@/lib/portal-widget-i18n';

type Article = {
  id: string;
  categoryLabel: string;
  title: string;
  url: string;
  observedAt: string;
  publishedAt?: string | null;
  summary?: string | null;
  source?: string;
  sourceDomain: string;
};
type Payload = {
  fetchedAtUtc: string;
  latestObservedAtUtc?: string | null;
  observationAgeSeconds?: number | null;
  observationFreshness?: 'fresh' | 'aging' | 'stale' | 'unavailable';
  articles: Article[];
  note: string;
  source?: string;
  fallbackProvider?: string | null;
  status?: string;
  persistence?: string;
  sourceError?: string | null;
};

const CATEGORIES = [
  'Disasters & Emergencies',
  'Conflict & Security',
  'Politics & Diplomacy',
  'Economy & Markets',
  'Health & Outbreaks',
  'Cybersecurity',
  'Science & Technology',
  'Energy & Infrastructure',
  'Other News',
] as const;

const DATE_LOCALE: Record<AppLocale, string> = {
  en: 'en-US',
  ar: 'ar',
  fr: 'fr-FR',
  id: 'id-ID',
  vi: 'vi-VN',
};

const FRESHNESS_COPY: Record<AppLocale, {
  latest: string;
  fresh: string;
  aging: string;
  stale: string;
  unavailable: string;
}> = {
  en: {
    latest: 'Latest article observation',
    fresh: 'Recent source observations',
    aging: 'Observation data is aging',
    stale: 'Observation data is stale',
    unavailable: 'Observation age unavailable',
  },
  ar: {
    latest: 'أحدث وقت لرصد مقال',
    fresh: 'بيانات الرصد حديثة',
    aging: 'بيانات الرصد بدأت تتقادم',
    stale: 'بيانات الرصد قديمة',
    unavailable: 'عمر بيانات الرصد غير متاح',
  },
  fr: {
    latest: 'Dernière observation d’un article',
    fresh: 'Observations récentes',
    aging: 'Les observations commencent à dater',
    stale: 'Les observations sont anciennes',
    unavailable: 'Âge des observations indisponible',
  },
  id: {
    latest: 'Pengamatan artikel terbaru',
    fresh: 'Data pengamatan terbaru',
    aging: 'Data pengamatan mulai usang',
    stale: 'Data pengamatan sudah usang',
    unavailable: 'Usia data pengamatan tidak tersedia',
  },
  vi: {
    latest: 'Lần ghi nhận bài viết mới nhất',
    fresh: 'Dữ liệu ghi nhận mới',
    aging: 'Dữ liệu ghi nhận đang cũ đi',
    stale: 'Dữ liệu ghi nhận đã cũ',
    unavailable: 'Không có thông tin tuổi dữ liệu',
  },
};

export default function LiveNewsPanel({ locale }: { locale: AppLocale }) {
  const language = resolvePortalLocale(locale);
  const copy = PORTAL_WIDGET_COPY[language].news;
  const freshnessCopy = FRESHNESS_COPY[language];
  const [data, setData] = useState<Payload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const refresh = useCallback(async () => {
    setLoading(true);
    try {
      const response = await fetch('/api/news', { cache: 'no-store' });
      if (!response.ok) throw new Error('NEWS_FEED_UNAVAILABLE');
      const payload = (await response.json()) as Payload;
      if (!Array.isArray(payload.articles) || typeof payload.fetchedAtUtc !== 'string') {
        throw new Error('INVALID_NEWS_RESPONSE');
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
    const interval = window.setInterval(() => { void refresh(); }, 120000);
    return () => {
      window.clearTimeout(initialFetch);
      window.clearInterval(interval);
    };
  }, [refresh]);

  const groups = CATEGORIES
    .map((category) => ({
      key: category,
      label: copy.categories[category] ?? category,
      items: (data?.articles ?? []).filter((article) => article.categoryLabel === category),
    }))
    .filter((group) => group.items.length > 0);

  const formatDate = (value: string) => new Date(value).toLocaleString(DATE_LOCALE[language], {
    timeZone: 'UTC',
    hour: '2-digit',
    minute: '2-digit',
    month: 'short',
    day: 'numeric',
  });

  const freshnessLabel = freshnessCopy[data?.observationFreshness ?? 'unavailable'];

  return (
    <section
      id="global-news"
      aria-label={copy.aria}
      dir={language === 'ar' ? 'rtl' : 'ltr'}
      className="mx-4 my-4 rounded-xl border border-cyan-400/15 bg-[#0C111B] p-4 md:mx-6"
    >
      <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-sm font-bold text-white">{copy.heading}</h2>
          <p className="mt-1 text-[11px] text-white/50">
            {data?.fallbackProvider
              ? copy.fallback
              : `${data?.source ?? copy.index} · ${copy.autoRefresh}`}
          </p>
        </div>
        <button
          type="button"
          onClick={() => void refresh()}
          disabled={loading}
          className="rounded border border-cyan-300/20 px-3 py-1.5 text-xs text-cyan-100 disabled:opacity-50"
        >
          {loading ? copy.refreshing : copy.refresh}
        </button>
      </div>

      {error && <p role="status" className="mb-2 text-xs text-amber-200">{error}</p>}
      {data?.sourceError && (
        <p role="status" className="mb-2 text-xs text-amber-200">
          {data.fallbackProvider ? copy.sourceFallback : copy.sourceStatus}
        </p>
      )}
      {data?.status === 'unavailable' && data.articles.length === 0 && (
        <p role="status" className="mb-3 text-xs text-amber-200">{copy.unavailable} {copy.noSynthetic}</p>
      )}

      {data && (
        <>
          <p className="mb-1 text-[10px] text-white/45">
            {copy.articles}: {data.articles.length} · {new Date(data.fetchedAtUtc).toLocaleTimeString(DATE_LOCALE[language], {
              timeZone: 'UTC',
              timeZoneName: 'short',
            })} · UTC · {copy.partial} · {copy.storage}: {data.persistence ?? '—'}
          </p>
          <p className="mb-3 text-[10px] text-white/45">
            {freshnessCopy.latest}: {data.latestObservedAtUtc ? `${formatDate(data.latestObservedAtUtc)} UTC` : '—'} · {freshnessLabel}
          </p>
          {groups.length === 0 ? (
            <p className="text-xs text-white/50">{copy.noArticles}</p>
          ) : (
            <div className="grid gap-4 md:grid-cols-2">
              {groups.map((group) => (
                <div key={group.key}>
                  <h3 className="mb-2 border-b border-white/10 pb-1 text-xs font-semibold text-cyan-100">
                    {group.label}
                  </h3>
                  <ul className="space-y-2">
                    {group.items.slice(0, 5).map((article) => (
                      <li key={article.id} className="text-xs">
                        <a
                          href={article.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="leading-relaxed text-white/85 hover:text-cyan-200 hover:underline"
                        >
                          {article.title}
                        </a>
                        {article.summary && <p className="mt-1 text-[11px] leading-relaxed text-white/55">{article.summary}</p>}
                        <div className="mt-0.5 flex flex-wrap gap-x-2 gap-y-1 text-[10px] text-white/40">
                          <span>{article.source ?? article.sourceDomain}</span>
                          <span>{article.sourceDomain}</span>
                          {article.publishedAt
                            ? <time dateTime={article.publishedAt}>{copy.published} {formatDate(article.publishedAt)} UTC</time>
                            : <span>{copy.noPublisherDate}</span>}
                          <time dateTime={article.observedAt}>{copy.observed} {formatDate(article.observedAt)} UTC</time>
                        </div>
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          )}
          <p className="mt-4 border-t border-white/10 pt-3 text-[10px] leading-relaxed text-white/40">
            {copy.sourceLanguage} {copy.coverageNote}
          </p>
        </>
      )}
    </section>
  );
}
