'use client';

import { useEffect, useState } from 'react';
import type { AppLocale } from '@/lib/types';

type MarketItem = {
  symbol: string;
  changePercent: number;
  closeTimeUtc: string;
};

type MarketPayload = {
  status?: 'connected' | 'unavailable';
  source?: string;
  updatedAtUtc?: string;
  markets?: MarketItem[];
};

const COPY = {
  en: {
    eyebrow: 'MARKET PULSE',
    title: 'Global market indicators',
    description: '24-hour spot-market movement (percentage only) for selected global digital assets; no currency-denominated quote is displayed.',
    updated: 'Market data updated',
    refreshing: 'Refreshing…',
    unavailable: 'Live market feed is temporarily unavailable.',
    retry: 'Retry',
    source: 'Source: external public market-movement feed',
    disclaimer: 'Directional indicators only; not calibrated forecasts or PI/PFO prices, PFOs balances, or platform revenue.',
    stale: 'Last available update',
  },
  ar: {
    eyebrow: 'مؤشرات الأسواق',
    title: 'نبض الأسواق العالمية',
    description: 'تغيرات سوق التداول الفوري خلال 24 ساعة (نسب مئوية فقط) لأصول رقمية مختارة، دون عرض أسعار مسعّرة بعملات أخرى.',
    updated: 'آخر تحديث لبيانات السوق',
    refreshing: 'جارٍ التحديث…',
    unavailable: 'مصدر مؤشرات السوق غير متاح مؤقتاً.',
    retry: 'إعادة المحاولة',
    source: 'المصدر: موجز عام لحركة الأسواق',
    disclaimer: 'مؤشرات اتجاهية فقط؛ وليست توقعات معايرة أو أسعاراً لـ PI/PFO أو أرصدة PFOs أو إيرادات للمنصة.',
    stale: 'آخر تحديث متاح',
  },
} as const;

export default function MarketIndicatorsPanel({ locale }: { locale: AppLocale }) {
  const copy = COPY[locale === 'ar' ? 'ar' : 'en'];
  const [payload, setPayload] = useState<MarketPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let active = true;
    let inFlight = false;

    const refresh = async () => {
      if (inFlight || document.visibilityState !== 'visible') return;
      inFlight = true;
      try {
        const response = await fetch('/api/market-indicators', {
          credentials: 'same-origin',
          cache: 'no-store',
          signal: AbortSignal.timeout(9000),
        });
        const data = await response.json().catch(() => ({})) as MarketPayload;
        if (!active) return;
        if (!response.ok || data.status !== 'connected' || !Array.isArray(data.markets)) {
          setFailed(true);
          return;
        }
        setPayload(data);
        setFailed(false);
      } catch {
        if (active) setFailed(true);
      } finally {
        if (active) setLoading(false);
        inFlight = false;
      }
    };

    void refresh();
    const timer = window.setInterval(() => void refresh(), 300_000);
    window.addEventListener('focus', refresh);
    return () => {
      active = false;
      window.clearInterval(timer);
      window.removeEventListener('focus', refresh);
    };
  }, []);

  const retry = async () => {
    setLoading(true);
    try {
      const response = await fetch('/api/market-indicators', {
        credentials: 'same-origin',
        cache: 'no-store',
        signal: AbortSignal.timeout(9000),
      });
      const data = await response.json().catch(() => ({})) as MarketPayload;
      if (!response.ok || data.status !== 'connected' || !Array.isArray(data.markets)) {
        setFailed(true);
        return;
      }
      setPayload(data);
      setFailed(false);
    } catch {
      setFailed(true);
    } finally {
      setLoading(false);
    }
  };

  const number = (value: number) =>
    new Intl.NumberFormat(locale === 'ar' ? 'ar' : 'en', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
      signDisplay: 'always',
    }).format(value);

  const updated = payload?.updatedAtUtc
    ? new Intl.DateTimeFormat(locale === 'ar' ? 'ar-JO' : 'en-GB', {
        dateStyle: 'medium',
        timeStyle: 'short',
        timeZone: 'UTC',
      }).format(new Date(payload.updatedAtUtc)) + ' UTC'
    : null;

  return (
    <section className="rounded-2xl border border-cyan-400/15 bg-slate-950/70 p-4 sm:p-5" aria-labelledby="market-indicators-title">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-[10px] font-bold tracking-[0.22em] text-cyan-300">{copy.eyebrow}</p>
          <h2 id="market-indicators-title" className="mt-1 text-lg font-bold text-white">{copy.title}</h2>
          <p className="mt-1 text-xs text-slate-400">{copy.description}</p>
        </div>
        <div className="text-end text-[10px] text-slate-500">
          {updated ? <span>{copy.updated}: {updated}</span> : loading ? copy.refreshing : copy.unavailable}
        </div>
      </div>

      {failed && (!payload?.markets?.length) ? (
        <div className="mt-4 flex items-center justify-between gap-3 rounded-xl border border-amber-400/20 bg-amber-400/5 p-3 text-xs text-amber-100">
          <span>{copy.unavailable}</span>
          <button type="button" onClick={retry} className="rounded-lg border border-amber-300/30 px-3 py-1.5 font-semibold hover:bg-amber-300/10">
            {copy.retry}
          </button>
        </div>
      ) : (
        <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-3 xl:grid-cols-7">
          {(payload?.markets ?? []).map((item) => {
            const positive = item.changePercent >= 0;
            const barWidth = Math.max(3, Math.min(100, Math.abs(item.changePercent) * 3));
            return (
              <div key={item.symbol} className="rounded-xl border border-white/10 bg-white/[0.025] p-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold tracking-wide text-slate-100">{item.symbol}</span>
                  <span className={positive ? 'text-[10px] font-bold text-emerald-300' : 'text-[10px] font-bold text-rose-300'}>
                    {positive ? '▲' : '▼'}
                  </span>
                </div>
                <div className={'mt-2 text-lg font-bold tabular-nums ' + (positive ? 'text-emerald-300' : 'text-rose-300')}>
                  {number(item.changePercent)}%
                </div>
                <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-white/10">
                  <div
                    className={'h-full rounded-full ' + (positive ? 'bg-emerald-400' : 'bg-rose-400')}
                    style={{ width: barWidth + '%' }}
                  />
                </div>
                <div className="mt-2 text-[9px] text-slate-500">{locale === 'ar' ? 'آخر 24 ساعة' : 'Last 24 hours'}</div>
              </div>
            );
          })}
        </div>
      )}

      <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-white/10 pt-3 text-[10px] text-slate-500">
        <span>{copy.source}</span>
        <span>{copy.disclaimer}</span>
      </div>
    </section>
  );
}
