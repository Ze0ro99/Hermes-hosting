'use client';

import type { ReactNode } from 'react';
import type { AppLocale } from '@/lib/types';

export type TelemetryNodeStatus = 'live' | 'cached' | 'registered' | 'unavailable' | 'unknown';

type Props = {
  locale: AppLocale;
  title: string;
  value: string | number;
  status: TelemetryNodeStatus;
  note?: string;
  accent?: 'pi' | 'gold' | 'neutral';
  active?: boolean;
  icon?: ReactNode;
  onClick?: () => void;
};

const STATUS_COPY = {
  ar: { live: 'بيانات متاحة', cached: 'بيانات مخزنة · ليست مباشرة', registered: 'مصدر مسجل', unavailable: 'غير متاح حالياً', unknown: 'لا توجد بيانات مؤكدة' },
  en: { live: 'Data available', cached: 'Cached data · not live', registered: 'Source registered', unavailable: 'Currently unavailable', unknown: 'No verified data' },
};

export default function TelemetryNode({
  locale,
  title,
  value,
  status,
  note,
  accent = 'neutral',
  active = false,
  icon,
  onClick,
}: Props) {
  const copy = locale === 'ar' ? STATUS_COPY.ar : STATUS_COPY.en;
  const palette = accent === 'pi'
    ? 'border-violet-400/35 bg-violet-400/[0.09] text-violet-100'
    : accent === 'gold'
      ? 'border-amber-400/35 bg-amber-300/[0.08] text-amber-100'
      : 'border-white/12 bg-white/[0.035] text-slate-100';
  const statusTone = status === 'live'
    ? 'text-emerald-300'
    : status === 'cached'
      ? 'text-amber-200'
    : status === 'registered'
      ? 'text-amber-200'
      : status === 'unavailable'
        ? 'text-rose-300'
        : 'text-slate-400';

  const content = (
    <>
      <div className="flex items-start justify-between gap-2">
        <span className="min-w-0 truncate text-[12px] font-semibold">{title}</span>
        {icon && <span className="shrink-0 opacity-80">{icon}</span>}
      </div>
      <div className="mt-2 text-xl font-bold tabular-nums tracking-tight">{value}</div>
      <p className={'mt-1 text-[10px] font-medium ' + statusTone}>{copy[status]}</p>
      {note && <p className="mt-1 line-clamp-2 text-[10px] leading-4 text-slate-400">{note}</p>}
    </>
  );

  if (onClick) {
    return (
      <button
        type="button"
        onClick={onClick}
        aria-pressed={active}
        className={'h-full w-full rounded-xl border p-3 text-left shadow-lg shadow-black/10 transition hover:-translate-y-0.5 hover:border-white/30 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violet-300 ' + palette + (active ? ' ring-2 ring-violet-300/70' : '')}
      >
        {content}
      </button>
    );
  }

  return <article className={'h-full rounded-xl border p-3 shadow-lg shadow-black/10 ' + palette}>{content}</article>;
}
