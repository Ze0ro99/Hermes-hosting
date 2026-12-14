'use client';

import { useEffect, useSyncExternalStore } from 'react';
import Link from 'next/link';
import {
  getServerLocaleSnapshot,
  getStoredLocaleSnapshot,
  subscribeToLocale,
} from '@/lib/i18n';
import { PRIVACY_PAGE_COPY } from '@/lib/privacy-i18n';

export default function PrivacyPolicyContent() {
  const locale = useSyncExternalStore(
    subscribeToLocale,
    getStoredLocaleSnapshot,
    getServerLocaleSnapshot,
  );
  const copy = PRIVACY_PAGE_COPY[locale];
  const isArabic = locale === 'ar';

  useEffect(() => {
    document.documentElement.lang = locale;
    document.documentElement.dir = isArabic ? 'rtl' : 'ltr';
  }, [locale, isArabic]);

  return (
    <main
      dir={isArabic ? 'rtl' : 'ltr'}
      className="min-h-screen bg-[#07070B] px-5 py-12 text-slate-100"
    >
      <article className="mx-auto max-w-3xl space-y-8">
        <header className="space-y-3">
          <Link href="/" className="text-sm text-cyan-300 hover:text-cyan-200">
            {copy.back}
          </Link>
          <p className="text-xs uppercase tracking-[0.2em] text-cyan-300">{copy.brand}</p>
          <h1 className="text-3xl font-bold tracking-tight">{copy.title}</h1>
          <p className="text-sm text-slate-400">{copy.lastUpdated}</p>
          <p className="leading-7 text-slate-300">{copy.introduction}</p>
        </header>

        {copy.sections.map((section) => (
          <section key={section.title} className="space-y-2">
            <h2 className="text-xl font-semibold">{section.title}</h2>
            {section.paragraphs?.map((paragraph) => (
              <p key={paragraph} className="leading-7 text-slate-300">{paragraph}</p>
            ))}
            {section.bullets && (
              <ul className="list-disc space-y-2 ps-6 leading-7 text-slate-300">
                {section.bullets.map((item) => <li key={item}>{item}</li>)}
              </ul>
            )}
          </section>
        ))}

        <footer className="border-t border-white/10 pt-5 text-sm text-slate-400">
          <Link href="/" className="text-cyan-300 hover:text-cyan-200">{copy.footer}</Link>
        </footer>
      </article>
    </main>
  );
}
