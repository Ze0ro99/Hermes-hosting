'use client';

import { useEffect, useSyncExternalStore } from 'react';
import { usePathname } from 'next/navigation';
import { Languages } from 'lucide-react';
import {
  getServerLocaleSnapshot,
  getStoredLocaleSnapshot,
  initializeLocaleFromDevice,
  LOCALE_OPTIONS,
  setStoredLocale,
  subscribeToLocale,
} from '@/lib/i18n';
import type { AppLocale } from '@/lib/types';

const LANGUAGE_LABEL: Record<AppLocale, string> = {
  en: 'Choose application language',
  ar: 'اختيار لغة التطبيق',
  fr: 'Choisir la langue de l’application',
  id: 'Pilih bahasa aplikasi',
  vi: 'Chọn ngôn ngữ ứng dụng',
};

export default function LanguagePreferenceControl() {
  const pathname = usePathname();
  const locale = useSyncExternalStore(
    subscribeToLocale,
    getStoredLocaleSnapshot,
    getServerLocaleSnapshot,
  );
  const isArabic = locale === 'ar';

  useEffect(() => {
    initializeLocaleFromDevice();
  }, []);

  useEffect(() => {
    document.documentElement.lang = locale;
    document.documentElement.dir = isArabic ? 'rtl' : 'ltr';
  }, [locale, isArabic]);

  // The home navigation and portal header own their respective language controls.
  if (pathname === '/' || pathname.startsWith('/portals/')) return null;

  return (
    <div
      className="fixed bottom-4 right-4 z-[60] inline-flex items-center gap-2 rounded-xl border border-[#5141A5] bg-[#0B0B14]/95 px-3 py-2 shadow-xl backdrop-blur"
      dir="ltr"
    >
      <Languages className="h-4 w-4 shrink-0 text-[#C084FC]" aria-hidden="true" />
      <label htmlFor="global-app-locale" className="sr-only">
        {LANGUAGE_LABEL[locale]}
      </label>
      <select
        id="global-app-locale"
        value={locale}
        onChange={(event) => setStoredLocale(event.target.value as AppLocale)}
        aria-label={LANGUAGE_LABEL[locale]}
        className="max-w-40 cursor-pointer bg-transparent text-xs font-semibold text-white outline-none"
      >
        {LOCALE_OPTIONS.map((option) => (
          <option key={option.code} value={option.code} className="bg-[#0B0B14] text-white">
            {option.nativeLabel}
          </option>
        ))}
      </select>
    </div>
  );
}
