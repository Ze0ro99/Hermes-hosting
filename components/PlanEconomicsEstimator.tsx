'use client';

import { useMemo, useState } from 'react';
import type { AppLocale } from '@/lib/types';
import { allocatePfoWorkBudget, calculatePlanEconomics, recommendPlanAgents } from '@/lib/plan-idea-economics.mjs';

const COPY = {
  en: {
    title: 'Plan economics and PFO budget',
    description: 'Estimate project cost, risk-adjusted revenue, and expected profit or loss while drafting this idea.',
    currency: 'Currency / unit label', setup: 'One-time build cost', monthlyCost: 'Monthly operating cost',
    monthlyRevenue: 'Expected monthly revenue', months: 'Planning horizon (months)',
    confidence: 'Revenue confidence (%)', pfo: 'Proposed PFO points budget',
    totalCost: 'Total estimated cost', riskRevenue: 'Risk-adjusted revenue', net: 'Expected net profit / loss',
    breakeven: 'Break-even monthly revenue', roi: 'Estimated ROI', agents: 'Suggested agent roles',
    note: 'Enter all monetary values in the same unit. This is a scenario estimate, not live market data or a promise of revenue.',
    pfoNote: 'PFO points are shown as a planning budget only. No wallet balance is read, no points are charged or reserved, and no build is launched.',
    copied: 'Assumptions are editable locally; this panel does not save or submit them.',
    pfoBreakdown: 'PFO points by delivery stage', discovery: 'Discovery and requirements', implementation: 'Implementation', security: 'Security and integration', validation: 'Testing and verification', handover: 'Documentation and handover',
  },
  ar: {
    title: 'تكلفة وربحية الخطة وميزانية PFO',
    description: 'قدّر التكلفة والإيراد المعدّل بالمخاطر والربح أو الخسارة المتوقعة أثناء كتابة الفكرة.',
    currency: 'رمز العملة / وحدة القياس', setup: 'تكلفة البناء لمرة واحدة', monthlyCost: 'التشغيل الشهري',
    monthlyRevenue: 'الإيراد الشهري المتوقع', months: 'مدة التخطيط (أشهر)',
    confidence: 'درجة الثقة بالإيراد (%)', pfo: 'ميزانية نقاط PFO المقترحة',
    totalCost: 'إجمالي التكلفة المقدرة', riskRevenue: 'الإيراد المعدّل بالمخاطر', net: 'صافي الربح / الخسارة المتوقع',
    breakeven: 'الإيراد الشهري اللازم للتعادل', roi: 'العائد التقديري', agents: 'أدوار الوكلاء المقترحة',
    note: 'أدخل القيم المالية كلها بالوحدة نفسها. هذا تقدير سيناريو وليس بيانات سوق مباشرة أو ضماناً للإيراد.',
    pfoNote: 'نقاط PFO هنا ميزانية تخطيطية فقط. لا تتم قراءة رصيد المحفظة أو خصم النقاط أو حجزها، ولا يبدأ أي بناء.',
    copied: 'يمكن تعديل الافتراضات محلياً؛ لا تحفظ هذه اللوحة البيانات ولا ترسلها.',
    pfoBreakdown: 'توزيع نقاط PFO على مراحل التنفيذ', discovery: 'التحليل والمتطلبات', implementation: 'التنفيذ', security: 'الأمن والتكامل', validation: 'الاختبار والتحقق', handover: 'التوثيق والتسليم',
  },
};

function format(value: number | null, unit: string, locale: string) {
  return value === null || !Number.isFinite(value)
    ? '—'
    : `${new Intl.NumberFormat(locale, { maximumFractionDigits: 2 }).format(value)} ${unit}`;
}

export default function PlanEconomicsEstimator({ locale }: { locale: AppLocale }) {
  const ar = locale === 'ar';
  const copy = ar ? COPY.ar : COPY.en;
  const [values, setValues] = useState({
    currency: 'USD',
    oneTimeCost: 0,
    monthlyOperatingCost: 0,
    expectedMonthlyRevenue: 0,
    horizonMonths: 12,
    confidencePct: 0,
    pfoBudgetPoints: 0,
  });
  const estimate = useMemo(() => calculatePlanEconomics(values), [values]);
  const agents = useMemo(() => recommendPlanAgents(estimate), [estimate]);
  const pfoWorkPlan = useMemo(() => allocatePfoWorkBudget(estimate.pfoBudgetPoints), [estimate.pfoBudgetPoints]);
  const localeTag = ar ? 'ar-JO' : 'en-US';
  const updateCurrency = (value: string) => {
    setValues((current) => ({ ...current, currency: value }));
  };
  const updateNumber = (key: 'oneTimeCost' | 'monthlyOperatingCost' | 'expectedMonthlyRevenue' | 'horizonMonths' | 'confidencePct' | 'pfoBudgetPoints', value: string) => {
    setValues((current) => ({ ...current, [key]: Number(value) }));
  };
  const fieldClass = 'mt-1 w-full rounded-lg border border-white/10 bg-black/25 px-3 py-2 text-sm text-white outline-none focus:border-cyan-300/50';

  return (
    <section className="mt-4 rounded-xl border border-emerald-300/20 bg-emerald-300/[0.035] p-3" dir={ar ? 'rtl' : 'ltr'}>
      <div>
        <h5 className="text-sm font-bold text-white">{copy.title}</h5>
        <p className="mt-1 text-xs leading-5 text-white/55">{copy.description}</p>
      </div>
      <div className="mt-3 grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        <label className="text-[11px] text-white/65">{copy.currency}<input value={values.currency} onChange={(event) => updateCurrency(event.target.value)} maxLength={12} className={fieldClass} /></label>
        <label className="text-[11px] text-white/65">{copy.setup}<input type="number" min="0" step="0.01" value={values.oneTimeCost} onChange={(event) => updateNumber('oneTimeCost', event.target.value)} className={fieldClass} /></label>
        <label className="text-[11px] text-white/65">{copy.monthlyCost}<input type="number" min="0" step="0.01" value={values.monthlyOperatingCost} onChange={(event) => updateNumber('monthlyOperatingCost', event.target.value)} className={fieldClass} /></label>
        <label className="text-[11px] text-white/65">{copy.monthlyRevenue}<input type="number" min="0" step="0.01" value={values.expectedMonthlyRevenue} onChange={(event) => updateNumber('expectedMonthlyRevenue', event.target.value)} className={fieldClass} /></label>
        <label className="text-[11px] text-white/65">{copy.months}<input type="number" min="1" max="120" step="1" value={values.horizonMonths} onChange={(event) => updateNumber('horizonMonths', event.target.value)} className={fieldClass} /></label>
        <label className="text-[11px] text-white/65">{copy.confidence}<input type="number" min="0" max="100" step="1" value={values.confidencePct} onChange={(event) => updateNumber('confidencePct', event.target.value)} className={fieldClass} /></label>
        <label className="text-[11px] text-white/65 sm:col-span-2 xl:col-span-1">{copy.pfo}<input type="number" min="0" step="1" value={values.pfoBudgetPoints} onChange={(event) => updateNumber('pfoBudgetPoints', event.target.value)} className={fieldClass} /></label>
      </div>
      <div className="mt-4 grid gap-2 sm:grid-cols-2 xl:grid-cols-5">
        {[
          { label: copy.totalCost, value: format(estimate.totalCost, estimate.currency, localeTag) },
          { label: copy.riskRevenue, value: format(estimate.riskAdjustedRevenue, estimate.currency, localeTag) },
          { label: copy.net, value: format(estimate.expectedNet, estimate.currency, localeTag) },
          { label: copy.breakeven, value: format(estimate.breakEvenMonthlyRevenue, estimate.currency, localeTag) },
          { label: copy.roi, value: estimate.roiPct === null ? '—' : `${new Intl.NumberFormat(localeTag, { maximumFractionDigits: 1 }).format(estimate.roiPct)}%` },
        ].map((item) => (
          <div key={item.label} className="rounded-lg border border-white/10 bg-black/20 p-3">
            <p className="text-[10px] text-white/50">{item.label}</p>
            <p className={`mt-1 text-sm font-bold tabular-nums ${estimate.expectedNet < 0 && item.label === copy.net ? 'text-rose-200' : 'text-white'}`}>{item.value}</p>
          </div>
        ))}
      </div>
      <div className="mt-4 rounded-lg border border-cyan-300/15 bg-cyan-300/[0.025] p-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h6 className="text-xs font-bold text-white">{copy.pfoBreakdown}</h6>
          <span className="text-[11px] font-semibold tabular-nums text-cyan-100">{new Intl.NumberFormat(localeTag, { maximumFractionDigits: 0 }).format(pfoWorkPlan.budgetPoints)} PFOs</span>
        </div>
        <div className="mt-2 grid gap-2 sm:grid-cols-2">
          {pfoWorkPlan.allocations.map((item) => {
            const label = copy[item.key as keyof typeof copy] as string;
            return <div key={item.key} className="flex items-center justify-between gap-3 rounded-md border border-white/10 bg-black/20 px-3 py-2">
              <span className="text-[11px] text-white/70">{label} · {item.sharePct}%</span>
              <strong className="text-xs tabular-nums text-white">{new Intl.NumberFormat(localeTag, { maximumFractionDigits: 0 }).format(item.pfoPoints)} PFOs</strong>
            </div>;
          })}
        </div>
        <p className="mt-2 text-[10px] leading-5 text-amber-100/70">{copy.pfoNote}</p>
      </div>
      <div className="mt-4">
        <h6 className="text-xs font-bold text-white">{copy.agents}</h6>
        <div className="mt-2 grid gap-2 sm:grid-cols-3">
          {agents.map((agent) => <article key={agent.title} className="rounded-lg border border-white/10 bg-black/20 p-2"><p className="text-xs font-semibold text-cyan-100">{agent.title}</p><p className="mt-1 text-[10px] leading-4 text-white/55">{agent.reason}</p></article>)}
        </div>
      </div>
      <p className="mt-3 text-[10px] leading-5 text-white/45">{copy.note}</p>
      <p className="mt-1 text-[10px] leading-5 text-amber-100/70">{copy.pfoNote}</p>
      <p className="mt-1 text-[10px] leading-5 text-white/35">{copy.copied}</p>
    </section>
  );
}
