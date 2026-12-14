'use client';

import { useEffect, useRef } from 'react';
import { BookOpen, CheckCircle2, X } from 'lucide-react';
import type { AppLocale } from '@/lib/types';
import { PORTAL_GUIDE_COPY, PORTAL_GUIDE_UI } from '@/lib/portal-guide-i18n';

interface PortalGuideModalProps {
  portalId: string;
  locale: AppLocale;
  open: boolean;
  onClose: () => void;
}

export default function PortalGuideModal({ portalId, locale, open, onClose }: PortalGuideModalProps) {
  const guide = PORTAL_GUIDE_COPY[portalId]?.[locale] ?? PORTAL_GUIDE_COPY[portalId]?.en;
  const ui = PORTAL_GUIDE_UI[locale] ?? PORTAL_GUIDE_UI.en;
  const dialogRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    if (!open) return;
    const previousOverflow = document.body.style.overflow;
    const previouslyFocused = document.activeElement instanceof HTMLElement
      ? document.activeElement
      : null;
    document.body.style.overflow = 'hidden';

    const focusableSelector = 'a[href], button:not([disabled]), select:not([disabled]), input:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';
    const getFocusable = () => Array.from(
      dialogRef.current?.querySelectorAll<HTMLElement>(focusableSelector) ?? [],
    ).filter((element) => element.offsetParent !== null);

    getFocusable()[0]?.focus();

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose();
        return;
      }
      if (event.key !== 'Tab') return;

      const items = getFocusable();
      if (items.length === 0) {
        event.preventDefault();
        dialogRef.current?.focus();
        return;
      }

      const first = items[0];
      const last = items[items.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener('keydown', handleKeyDown);
      previouslyFocused?.focus();
    };
  }, [open, onClose]);

  if (!open || !guide) return null;

  return (
    <div className="fixed inset-0 z-[90] flex items-center justify-center bg-black/75 px-3 py-5 backdrop-blur-sm sm:px-6">
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="portal-guide-title"
        aria-describedby="portal-guide-intro"
        ref={dialogRef}
        tabIndex={-1}
        dir={locale === 'ar' ? 'rtl' : 'ltr'}
        className="relative flex max-h-[90vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border border-cyan-300/25 bg-[#0B1020] shadow-[0_24px_100px_rgba(0,0,0,0.65)]"
      >
        <div className="flex items-start justify-between gap-4 border-b border-white/10 px-5 py-4 sm:px-7">
          <div className="min-w-0">
            <p className="mb-2 flex items-center gap-2 text-[10px] font-bold tracking-[0.18em] text-cyan-200/80">
              <BookOpen className="h-4 w-4" aria-hidden="true" />
              {ui.eyebrow}
            </p>
            <h2 id="portal-guide-title" className="text-xl font-bold text-white sm:text-2xl">{guide.title}</h2>
            <p id="portal-guide-intro" className="mt-2 max-w-2xl text-sm leading-7 text-slate-300">{guide.intro}</p>
          </div>
          <button type="button" onClick={onClose} aria-label={ui.dismiss} className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-white/10 text-slate-300 hover:border-cyan-200/50 hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-300">
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <div className="min-h-0 flex-1 space-y-5 overflow-y-auto px-5 py-5 sm:px-7">
          <div>
            <h3 className="mb-3 text-xs font-bold uppercase tracking-[0.14em] text-cyan-100">{ui.servicesHeading}</h3>
            <div className="grid gap-2 sm:grid-cols-2">
              {guide.services.map((service, index) => (
                <div key={index} className="flex items-start gap-3 rounded-xl border border-white/10 bg-white/[0.035] p-3">
                  <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-cyan-300/10 text-[11px] font-bold text-cyan-100">{index + 1}</span>
                  <p className="text-sm leading-6 text-slate-200">{service}</p>
                </div>
              ))}
            </div>
          </div>

          <div>
            <h3 className="mb-3 text-xs font-bold uppercase tracking-[0.14em] text-cyan-100">{ui.stepsHeading}</h3>
            <ol className="space-y-2">
              {guide.steps.map((step, index) => (
                <li key={index} className="flex items-start gap-3 text-sm leading-6 text-slate-300">
                  <CheckCircle2 className="mt-1 h-4 w-4 shrink-0 text-emerald-300" aria-hidden="true" />
                  <span>{step}</span>
                </li>
              ))}
            </ol>
          </div>

          <aside className="rounded-xl border border-amber-300/20 bg-amber-300/[0.055] p-4">
            <h3 className="mb-1 text-xs font-bold uppercase tracking-[0.12em] text-amber-100">{ui.limitsHeading}</h3>
            <p className="text-sm leading-7 text-amber-50/90">{guide.note}</p>
          </aside>
        </div>

        <div className="flex justify-end border-t border-white/10 bg-[#080D19] px-5 py-4 sm:px-7">
          <button type="button" onClick={onClose} className="inline-flex min-h-10 items-center justify-center rounded-lg bg-cyan-300 px-5 py-2 text-sm font-bold text-slate-950 transition hover:bg-cyan-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-200">
            {ui.dismiss}
          </button>
        </div>
      </section>
    </div>
  );
}
