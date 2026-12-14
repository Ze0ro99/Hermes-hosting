'use client';

import React from 'react';
import { Plus, Globe2, Languages, CircleHelp, Crown } from 'lucide-react';
import type { AppLocale } from '@/lib/types';
import { LOCALE_OPTIONS, UI_COPY } from '@/lib/i18n';
import DataExportMenu from './DataExportMenu';

interface TopNavProps {
  locale: AppLocale;
  onChangeLocale: (locale: AppLocale) => void;
  onResetSelection: () => void;
  onOpenAddEvent: () => void;
  onOpenOnboarding: () => void;
  onOpenSubscription: () => void;
  exportSnapshot: Record<string, unknown>;
}

export default function TopNav({
  locale,
  onChangeLocale,
  onResetSelection,
  onOpenAddEvent,
  onOpenOnboarding,
  onOpenSubscription,
  exportSnapshot,
}: TopNavProps) {
  const copy = UI_COPY[locale];

  return (
    <header className="sticky top-0 z-30 h-14 border-b border-[#2B2856] bg-[#0B0B14]/95 backdrop-blur-md">
      <div className="mx-auto flex h-full max-w-[1600px] items-center justify-between gap-2 px-3 sm:gap-3 sm:px-6">
        <button
          type="button"
          onClick={onResetSelection}
          className="inline-flex min-w-0 items-center gap-1 whitespace-nowrap text-start text-[12px] font-bold tracking-tight text-white transition-colors hover:text-[#C084FC] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#9333EA] sm:gap-2 sm:text-lg"
        >
          <Globe2 className="h-4 w-4 shrink-0 text-[#E11D48] sm:h-5 sm:w-5" aria-hidden="true" />
          <span className="truncate">{copy.brandTitle}</span>
        </button>

        <div className="flex shrink-0 items-center gap-1.5 sm:gap-3">
          <div className="inline-flex min-h-9 items-center gap-1 rounded-md border border-[#312E81] bg-[#0C0D16] px-1.5 py-1 transition-colors hover:border-[#9333EA]">
            <Languages className="h-3.5 w-3.5 shrink-0 text-[#C084FC]" aria-hidden="true" />
            <label htmlFor="app-locale-select" className="sr-only">
              {copy.languageLabel}
            </label>
            <select
              id="app-locale-select"
              value={locale}
              onChange={(event) => onChangeLocale(event.target.value as AppLocale)}
              aria-label={copy.languageLabel}
              className="cursor-pointer bg-transparent font-latin-math text-[11px] font-semibold text-[#C7D2FE] focus:outline-none"
            >
              {LOCALE_OPTIONS.map((option) => (
                <option key={option.code} value={option.code} className="bg-[#0B0B14] text-white">
                  {option.nativeLabel}
                </option>
              ))}
            </select>
          </div>

          <button
            type="button"
            onClick={onOpenSubscription}
            aria-label={locale === 'ar' ? 'فتح الاشتراك المميز' : 'Open Premium membership'}
            title={locale === 'ar' ? 'الاشتراك المميز' : 'Premium membership'}
            className="inline-flex min-h-9 shrink-0 items-center gap-1 rounded-md border border-violet-300/30 bg-violet-300/[0.08] px-2 py-1.5 text-[11px] font-semibold text-violet-100 transition hover:border-violet-200/60 hover:bg-violet-300/[0.14] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violet-300"
          >
            <Crown className="h-3.5 w-3.5" aria-hidden="true" />
            <span className="hidden sm:inline">{locale === 'ar' ? 'الاشتراك' : 'Premium'}</span>
          </button>

          <button
            type="button"
            onClick={onOpenOnboarding}
            title={locale === 'ar' ? 'جولة تعريفية' : locale === 'fr' ? 'Visite guidée' : locale === 'id' ? 'Tur panduan' : locale === 'vi' ? 'Hướng dẫn' : 'Product tour'}
            aria-label={locale === 'ar' ? 'إعادة الجولة التعريفية' : locale === 'fr' ? 'Relancer la visite guidée' : locale === 'id' ? 'Buka tur panduan' : locale === 'vi' ? 'Mở lại hướng dẫn' : 'Replay product tour'}
            className="inline-flex min-h-9 items-center gap-1 rounded-md border border-cyan-300/20 bg-cyan-300/[0.06] px-2 py-1.5 text-[11px] font-semibold text-cyan-100 transition hover:border-cyan-200/50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-300"
          >
            <CircleHelp className="h-3.5 w-3.5" aria-hidden="true" />
            <span className="hidden sm:inline">{locale === 'ar' ? 'الجولة' : locale === 'fr' ? 'Visite' : locale === 'id' ? 'Tur' : locale === 'vi' ? 'Hướng dẫn' : 'Tour'}</span>
          </button>

          <DataExportMenu locale={locale} snapshot={exportSnapshot} />

          <button
            type="button"
            onClick={onOpenAddEvent}
            className="inline-flex min-h-9 shrink-0 items-center gap-1 rounded-md bg-[#DC2626] px-2.5 py-1.5 text-[11px] font-semibold text-white transition-colors hover:bg-[#B91C1C] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#E11D48] sm:gap-1.5 sm:px-3.5 sm:text-sm"
          >
            <Plus className="h-3.5 w-3.5 sm:h-4 sm:w-4" aria-hidden="true" />
            <span>{copy.addEventBtnShort}</span>
            <span className="hidden sm:inline">{copy.addEventBtnTail}</span>
          </button>
        </div>
      </div>
    </header>
  );
}
