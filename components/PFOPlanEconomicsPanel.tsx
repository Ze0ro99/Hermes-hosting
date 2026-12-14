'use client';

import { useMemo, useState } from 'react';
import type { AppLocale } from '@/lib/types';
import { estimatePlanEconomics } from '@/lib/plan-economics.mjs';

type Inputs = {
  initialInvestment: string;
  monthlyFixedCost: string;
  unitPrice: string;
  variableCostPerUnit: string;
  expectedMonthlyUnits: string;
};

const COPY = {
  en: {
    title: 'PFO plan economics',
    subtitle: 'Model the cost, profit/loss, break-even, and payback of a plan using internal PFO points. Every value is a user-entered assumption.',
    initial: 'Initial investment (PFO)',
    fixed: 'Monthly fixed cost (PFO)',
    price: 'Price per unit / service (PFO)',
    variable: 'Variable cost per unit (PFO)',
    units: 'Expected monthly units',
    revenue: 'Expected monthly revenue',
    net: 'Monthly net profit / loss',
    margin: 'Monthly net margin',
    breakEven: 'Operating break-even units',
    recovery: 'Break-even including investment recovery',
    scenarios: 'Volume scenarios',
    payback: 'Investment payback',
    month: 'months',
    roleTitle: 'Suggested specialist agents',
    roles: [
      ['Research and evidence agent', 'Validate the customer problem, demand assumptions, evidence quality, and acceptance criteria.'],
      ['Finance and unit-economics agent', 'Challenge fixed and variable costs, break-even, margin, and downside scenarios.'],
      ['Builder and test agent', 'Turn the reviewed plan into bounded tasks, milestones, and acceptance tests.'],
      ['Security and release reviewer', 'Check access scope, secrets, privacy, rollout, and rollback.'],
    ],
    none: 'Unavailable',
    invalid: 'Review your inputs. Values must be finite, non-negative, and within the supported range; unit price must cover variable unit cost.',
    note: 'PFO is an internal application point, not Pi or fiat. This calculator does not read wallets, reserve or deduct points, create a rental/order, or promise returns. No live market price is used.',
  },
  ar: {
    title: 'اقتصاديات خطة PFO',
    subtitle: 'احسب تكلفة الخطة والربح أو الخسارة ونقطة التعادل واسترداد الاستثمار بوحدات PFO الداخلية. جميع الأرقام افتراضات يدخلها المستخدم.',
    initial: 'الاستثمار التأسيسي (PFO)',
    fixed: 'التكلفة الثابتة الشهرية (PFO)',
    price: 'سعر الوحدة / الخدمة (PFO)',
    variable: 'التكلفة المتغيرة لكل وحدة (PFO)',
    units: 'عدد الوحدات الشهرية المتوقع',
    revenue: 'الإيراد الشهري المتوقع',
    net: 'صافي الربح / الخسارة شهرياً',
    margin: 'هامش صافي الشهر',
    breakEven: 'وحدات التعادل التشغيلي',
    recovery: 'التعادل مع استرداد الاستثمار',
    scenarios: 'سيناريوهات حجم المبيعات',
    payback: 'مدة استرداد الاستثمار',
    month: 'شهر',
    roleTitle: 'الوكلاء المتخصصون المقترحون',
    roles: [
      ['وكيل البحث والأدلة', 'التحقق من حاجة العميل وافتراضات الطلب وجودة الأدلة ومعايير القبول.'],
      ['وكيل المالية واقتصاديات الوحدة', 'مراجعة التكاليف الثابتة والمتغيرة والتعادل والهامش والسيناريوهات السلبية.'],
      ['وكيل البناء والاختبار', 'تحويل الخطة التي تمت مراجعتها إلى مهام ومراحل واختبارات قبول محددة.'],
      ['مراجع الأمن والإصدار', 'مراجعة نطاق الوصول والأسرار والخصوصية والنشر والتراجع.'],
    ],
    none: 'غير متاح',
    invalid: 'راجع المدخلات. يجب أن تكون أرقاماً محدودة وغير سالبة، وأن يغطي سعر الوحدة تكلفتها المتغيرة.',
    note: 'PFO نقطة داخلية للتطبيق وليست Pi أو نقداً. لا تقرأ هذه الحاسبة المحافظ ولا تحجز أو تخصم نقاطاً ولا تنشئ تأجيراً أو طلباً ولا تضمن عائداً. لا تستخدم أسعار سوق مباشرة.',
  },
} as const;

export default function PFOPlanEconomicsPanel({ locale }: { locale: AppLocale }) {
  const ar = locale === 'ar';
  const copy = ar ? COPY.ar : COPY.en;
  const [inputs, setInputs] = useState<Inputs>({
    initialInvestment: '0',
    monthlyFixedCost: '0',
    unitPrice: '0',
    variableCostPerUnit: '0',
    expectedMonthlyUnits: '0',
  });
  const economics = useMemo(() => estimatePlanEconomics({
    currency: 'PFO',
    initialInvestment: Number(inputs.initialInvestment),
    monthlyFixedCost: Number(inputs.monthlyFixedCost),
    unitPrice: Number(inputs.unitPrice),
    variableCostPerUnit: Number(inputs.variableCostPerUnit),
    expectedMonthlyUnits: Number(inputs.expectedMonthlyUnits),
  }), [inputs]);
  const format = (value: number | null) => value === null
    ? copy.none
    : new Intl.NumberFormat(ar ? 'ar' : 'en-US', { maximumFractionDigits: 2 }).format(value);

  const fields: Array<{ key: keyof Inputs; label: string }> = [
    { key: 'initialInvestment', label: copy.initial },
    { key: 'monthlyFixedCost', label: copy.fixed },
    { key: 'unitPrice', label: copy.price },
    { key: 'variableCostPerUnit', label: copy.variable },
    { key: 'expectedMonthlyUnits', label: copy.units },
  ];

  return (
    <section id="pfo-plan-economics" dir={ar ? 'rtl' : 'ltr'} className="mx-4 my-4 rounded-xl border border-violet-300/20 bg-[#0C101C] p-4 md:mx-6 md:p-5">
      <div className="mb-4">
        <h2 className="text-base font-semibold text-white">{copy.title}</h2>
        <p className="mt-1 max-w-4xl text-xs leading-6 text-slate-400">{copy.subtitle}</p>
      </div>

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
        {fields.map((field) => (
          <label key={field.key} className="block text-xs text-slate-300">
            <span className="mb-1.5 block">{field.label}</span>
            <input
              type="number"
              inputMode="decimal"
              min="0"
              max="1000000000"
              step="any"
              value={inputs[field.key]}
              onChange={(event) => setInputs((current) => ({ ...current, [field.key]: event.target.value }))}
              className="w-full rounded-lg border border-white/15 bg-black/30 px-3 py-2.5 text-sm text-white outline-none focus:border-violet-300/60"
            />
          </label>
        ))}
      </div>

      {economics.ok ? (
        <>
          <div className="mt-4 grid gap-2 sm:grid-cols-2 xl:grid-cols-4" aria-live="polite">
            {[
              [copy.revenue, economics.base.revenue],
              [copy.net, economics.base.monthlyNet],
              [copy.margin, economics.base.marginPercent],
              [copy.breakEven, economics.breakEvenMonthlyUnits],
              [copy.recovery, economics.breakEvenWithInvestmentRecoveryUnits],
            ].map(([label, value]) => (
              <div key={String(label)} className="rounded-lg border border-white/10 bg-white/[0.035] p-3">
                <p className="text-[10px] text-white/50">{String(label)}</p>
                <p className="mt-1 text-sm font-bold tabular-nums text-white">
                  {value === null ? copy.none : format(value as number)}
                  {String(label) === copy.margin ? '%' : ' PFO'}
                </p>
              </div>
            ))}
          </div>
          <div className="mt-4 border-t border-white/10 pt-3">
            <h3 className="text-xs font-semibold text-white">{copy.scenarios}</h3>
            <div className="mt-2 grid gap-2 sm:grid-cols-3">
              {economics.scenarios.map((scenario) => (
                <article key={scenario.factor} className="rounded-lg border border-white/10 bg-black/20 p-3">
                  <p className="text-[10px] text-slate-400">{Math.round(scenario.factor * 100)}% · {format(scenario.units)} {ar ? 'وحدة' : 'units'}</p>
                  <p className={'mt-1 text-sm font-semibold ' + (scenario.monthlyNet < 0 ? 'text-rose-300' : 'text-emerald-300')}>
                    {format(scenario.monthlyNet)} PFO / {ar ? 'شهر' : 'month'}
                  </p>
                  <p className="mt-1 text-[10px] text-slate-500">
                    {copy.payback}: {scenario.paybackMonths === null ? copy.none : format(scenario.paybackMonths) + ' ' + copy.month}
                  </p>
                </article>
              ))}
            </div>
          </div>
        </>
      ) : (
        <p role="alert" className="mt-3 text-xs text-amber-200">{economics.error || copy.invalid}</p>
      )}

      <p className="mt-4 rounded-lg border border-amber-300/15 bg-amber-300/[0.04] p-3 text-[11px] leading-5 text-amber-100/80">{copy.note}</p>
      <div className="mt-4 border-t border-white/10 pt-4">
        <h3 className="text-sm font-semibold text-white">{copy.roleTitle}</h3>
        <div className="mt-2 grid gap-2 sm:grid-cols-2">
          {copy.roles.map(([title, description]) => (
            <article key={title} className="rounded-lg border border-white/10 bg-black/20 p-3">
              <h4 className="text-xs font-semibold text-violet-100">{title}</h4>
              <p className="mt-1 text-[11px] leading-5 text-slate-400">{description}</p>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}
