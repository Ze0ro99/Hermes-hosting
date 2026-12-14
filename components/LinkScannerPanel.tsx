'use client';

import { useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import { AlertTriangle, CheckCircle2, ExternalLink, Globe, LoaderCircle, LockKeyhole, ScanSearch, ShieldCheck } from 'lucide-react';
import { initializePiSdk } from '@/lib/pi-sdk-client';
import type { AppLocale } from '@/lib/types';
import { getLinkScannerCopy } from '@/lib/link-scanner-i18n';
import { estimatePlanEconomics } from '@/lib/plan-economics.mjs';
import PlanEconomicsEstimator from '@/components/PlanEconomicsEstimator';

type PiAuth = { accessToken: string; user?: { username?: string; uid?: string } };
type InspectorPi = NonNullable<Window['Pi']> & {
  authenticate: (scopes: string[], onIncompletePaymentFound?: (payment: unknown) => void) => Promise<PiAuth>;
};
type InspectionReport = {
  status: 'reachable' | 'http_error';
  inspectedAtUtc: string;
  requestedHost: string;
  finalUrl: string;
  httpStatus: number;
  contentType: string;
  redirects: Array<{ statusCode: number; host: string }>;
  transport: { https: boolean };
  securityHeaders: {
    strictTransportSecurity: boolean;
    contentSecurityPolicy: boolean;
    xContentTypeOptions: boolean;
    frameProtection: boolean;
  };
  appSignals: {
    title: string | null;
    description: string | null;
    hasViewport: boolean;
    hasPiSdk: boolean;
    hasPiInit: boolean;
    hasPiAuthenticate: boolean;
    hasPrivacyPolicy: boolean;
  };
  recommendations: string[];
  limitations: string[];
};
type IntegrationBlueprint = {
  title: string;
  priority: 'high' | 'medium' | 'exploratory';
  why: string;
  steps: string[];
};
type AiRoadmap = {
  executiveSummary: string;
  priorityFixes: Array<{ title: string; reason: string; priority: string; steps: string[] }>;
  productIdeas: Array<{ name: string; problem: string; benefit: string; priority: string; complexity: string; features: string[] }>;
  architectureNotes: string[];
  caveats: string[];
};

function buildIntegrationBlueprints(report: InspectionReport, copy: ReturnType<typeof getLinkScannerCopy>): IntegrationBlueprint[] {
  const securityGaps = [
    !report.transport.https ? copy.gapHttps : null,
    !report.securityHeaders.strictTransportSecurity ? copy.gapHsts : null,
    !report.securityHeaders.contentSecurityPolicy ? copy.gapCsp : null,
    !report.securityHeaders.frameProtection ? copy.gapFrame : null,
  ].filter((value): value is string => Boolean(value));
  const product = copy.blueprintProduct;
  const productWhy = product.why.replace('{appName}', report.appSignals.title || report.requestedHost);
  const security = copy.blueprintSecurity;

  return [
    { ...product, why: productWhy, priority: 'medium' },
    {
      ...security,
      why: security.why,
      steps: securityGaps.length ? securityGaps : security.steps,
      priority: securityGaps.length ? 'high' : 'medium',
    },
    { ...copy.blueprintAgents, priority: 'medium' },
    { ...copy.blueprintSoroban, priority: 'exploratory' },
    { ...copy.blueprintPayments, priority: 'exploratory' },
    { ...copy.blueprintEngagement, priority: 'exploratory' },
  ];
}

function StatusLine({ ok, label }: { ok: boolean; label: string }) {
  return (
    <div className="flex items-start gap-2 text-sm">
      {ok
        ? <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" aria-hidden="true" />
        : <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-300" aria-hidden="true" />}
      <span className={ok ? 'text-white/80' : 'text-white/70'}>{label}</span>
    </div>
  );
}

export default function LinkScannerPanel({ locale }: { locale: AppLocale }) {
  const copy = getLinkScannerCopy(locale);
  const sandboxMode = process.env.NEXT_PUBLIC_PI_SANDBOX_MODE !== 'false';
  const [sdkReady, setSdkReady] = useState(false);
  const [sdkError, setSdkError] = useState('');
  const [accessToken, setAccessToken] = useState('');
  const [username, setUsername] = useState('');
  const [url, setUrl] = useState('');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [report, setReport] = useState<InspectionReport | null>(null);
  const [roadmap, setRoadmap] = useState<AiRoadmap | null>(null);
  const [ideasBusy, setIdeasBusy] = useState(false);
  const [ideasError, setIdeasError] = useState('');
  const [economicsCurrency, setEconomicsCurrency] = useState<'USD' | 'PFO'>('USD');
  const [initialInvestment, setInitialInvestment] = useState('1000');
  const [monthlyFixedCost, setMonthlyFixedCost] = useState('150');
  const [unitPrice, setUnitPrice] = useState('10');
  const [variableCostPerUnit, setVariableCostPerUnit] = useState('3');
  const [expectedMonthlyUnits, setExpectedMonthlyUnits] = useState('100');
  const economics = estimatePlanEconomics({
    currency: economicsCurrency,
    initialInvestment: Number(initialInvestment),
    monthlyFixedCost: Number(monthlyFixedCost),
    unitPrice: Number(unitPrice),
    variableCostPerUnit: Number(variableCostPerUnit),
    expectedMonthlyUnits: Number(expectedMonthlyUnits),
  });

  useEffect(() => {
    let active = true;
    let attempts = 0;
    const timer = window.setInterval(() => {
      attempts += 1;
      if (!window.Pi) {
        if (attempts >= 40) {
          window.clearInterval(timer);
          if (active) setSdkError(copy.browserRequired);
        }
        return;
      }
      window.clearInterval(timer);
      void initializePiSdk()
        .then(() => { if (active) setSdkReady(true); })
        .catch(() => { if (active) setSdkError(copy.sdkInitFailed); });
    }, 250);
    return () => {
      active = false;
      window.clearInterval(timer);
    };
  }, [copy.browserRequired, copy.sdkInitFailed, sandboxMode]);

  const signIn = async () => {
    const pi = window.Pi as InspectorPi | undefined;
    if (!pi || !sdkReady) {
      setMessage(copy.piBrowserFirst);
      return;
    }
    setBusy(true);
    setMessage('');
    try {
      const auth = await pi.authenticate(['username']);
      const verified = await fetch('/api/pi/verify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + auth.accessToken },
        body: JSON.stringify({ action: 'auth_me' }),
      });
      const identity = await verified.json();
      if (!verified.ok || identity.verified !== true) throw new Error(copy.loginFailed);
      setAccessToken(auth.accessToken);
      setUsername(identity.user?.username || auth.user?.username || 'Pioneer');
      setMessage(copy.verified + ' ' + (identity.user?.username || auth.user?.username || 'Pioneer'));
    } catch {
      setMessage(copy.loginFailed);
    } finally {
      setBusy(false);
    }
  };

  const inspect = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!accessToken || !url.trim()) return;
    setBusy(true);
    setMessage('');
    setReport(null);
    setRoadmap(null);
    setIdeasError('');
    try {
      const response = await fetch('/api/links/analyze', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + accessToken },
        body: JSON.stringify({ url: url.trim() }),
      });
      const payload = await response.json().catch(() => ({}));
      if (!response.ok || payload.ok !== true) {
        const retryAfter = response.headers.get('retry-after');
        const serverError = typeof payload.error === 'string' ? payload.error.trim().slice(0, 240) : '';
        setMessage(serverError || copy.inspectFailed + (retryAfter ? copy.retryAfter + retryAfter + ' seconds.' : ''));
        return;
      }
      setReport(payload.report as InspectionReport);
    } catch {
      setMessage(copy.inspectFailed);
    } finally {
      setBusy(false);
    }
  };

  const generateRoadmap = async () => {
    if (!report || !accessToken || ideasBusy) return;
    setIdeasBusy(true);
    setIdeasError('');
    setRoadmap(null);
    try {
      const response = await fetch('/api/links/ideas', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + accessToken },
        body: JSON.stringify({
          locale,
          report: {
            requestedHost: report.requestedHost,
            status: report.status,
            httpStatus: report.httpStatus,
            transport: report.transport,
            securityHeaders: report.securityHeaders,
            appSignals: report.appSignals,
            recommendations: report.recommendations,
          },
        }),
      });
      const payload = await response.json().catch(() => ({}));
      if (!response.ok || payload.ok !== true) {
        const serverError = typeof payload.error === 'string' ? payload.error.trim().slice(0, 240) : '';
        throw new Error(serverError || copy.roadmapFailed);
      }
      setRoadmap(payload.suggestions as AiRoadmap);
    } catch (cause) {
      setIdeasError(cause instanceof Error ? cause.message : copy.roadmapFailed);
    } finally {
      setIdeasBusy(false);
    }
  };

  return (
    <section
      id="link-analyzer"
      aria-labelledby="link-scanner-heading"
      dir={locale === 'ar' ? 'rtl' : 'ltr'}
      className="mx-4 my-4 rounded-2xl border border-cyan-400/20 bg-[#0B1220] p-4 shadow-xl md:mx-6 md:p-6"
    >
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="flex items-start gap-3">
          <div className="rounded-xl border border-cyan-300/20 bg-cyan-300/10 p-3 text-cyan-200">
            <ScanSearch className="h-6 w-6" aria-hidden="true" />
          </div>
          <div>
            <h2 id="link-scanner-heading" className="text-lg font-bold text-white">{copy.inspectTitle}</h2>
            <p className="mt-1 max-w-3xl text-sm leading-6 text-white/60">{copy.description}</p>
          </div>
        </div>
        <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-400/20 bg-emerald-400/10 px-3 py-1 text-xs text-emerald-200">
          <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />{copy.passiveCheck}
        </span>
      </div>

      <div className="mt-5 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-white/10 bg-white/[0.03] p-3">
        <div className="flex items-center gap-2 text-sm text-white/75">
          <LockKeyhole className="h-4 w-4 text-cyan-200" aria-hidden="true" />
          {accessToken ? copy.verified + ' ' + username : copy.signInRequired}
        </div>
        {!accessToken && (
          <button
            type="button"
            onClick={() => void signIn()}
            disabled={!sdkReady || busy}
            className="rounded-lg bg-cyan-300 px-4 py-2 text-sm font-bold text-slate-950 transition hover:bg-cyan-200 disabled:cursor-not-allowed disabled:opacity-40"
          >
            {busy ? copy.verifying : copy.signIn}
          </button>
        )}
        {accessToken && <span className="text-xs font-semibold text-emerald-200">{copy.signedIn}</span>}
      </div>

      {sdkError && <p className="mt-3 text-xs text-amber-200/80">{sdkError}</p>}
      <form onSubmit={inspect} className="mt-4 flex flex-col gap-2 sm:flex-row">
        <label htmlFor="application-url" className="sr-only">{copy.applicationUrl}</label>
        <div className="relative min-w-0 flex-1">
          <Globe className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-white/35" aria-hidden="true" />
          <input
            id="application-url"
            type="url"
            inputMode="url"
            autoComplete="url"
            maxLength={2048}
            required
            value={url}
            onChange={(event) => setUrl(event.target.value)}
            placeholder="https://your-app.example"
            className="w-full rounded-lg border border-white/15 bg-black/30 py-3 pl-10 pr-3 text-sm text-white outline-none placeholder:text-white/30 focus:border-cyan-300/70"
          />
        </div>
        <button
          type="submit"
          disabled={!accessToken || busy || !url.trim()}
          className="inline-flex items-center justify-center gap-2 rounded-lg bg-indigo-500 px-5 py-3 text-sm font-semibold text-white transition hover:bg-indigo-400 disabled:cursor-not-allowed disabled:opacity-40"
        >
          {busy ? <LoaderCircle className="h-4 w-4 animate-spin" aria-hidden="true" /> : <ScanSearch className="h-4 w-4" aria-hidden="true" />}
          {busy ? copy.inspecting : copy.inspect}
        </button>
      </form>

      {message && <p role="status" className="mt-3 text-sm text-cyan-100/80">{message}</p>}

      {report && (
        <div className="mt-5 rounded-xl border border-white/10 bg-black/20 p-4">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 pb-3">
            <div className="min-w-0">
              <p className="text-xs uppercase tracking-wide text-white/45">{copy.result}</p>
              <h3 className="mt-1 truncate font-semibold text-white">{report.appSignals.title || report.requestedHost}</h3>
              {report.appSignals.description && <p className="mt-1 text-xs text-white/55">{report.appSignals.description}</p>}
              <p className="mt-1 truncate text-xs text-white/45">{report.finalUrl}</p>
            </div>
            <span className={'rounded-full px-3 py-1 text-xs font-semibold ' + (report.status === 'reachable' ? 'bg-emerald-400/10 text-emerald-200' : 'bg-amber-400/10 text-amber-200')}>
              HTTP {report.httpStatus} · {report.status === 'reachable' ? copy.reachable : copy.httpError}
            </span>
          </div>

          <div className="grid gap-5 pt-4 lg:grid-cols-2">
            <div className="space-y-2">
              <h4 className="mb-2 text-sm font-bold text-white">{copy.transport}</h4>
              <StatusLine ok={report.transport.https} label={copy.https} />
              <StatusLine ok={report.securityHeaders.strictTransportSecurity} label="Strict-Transport-Security" />
              <StatusLine ok={report.securityHeaders.contentSecurityPolicy} label="Content-Security-Policy" />
              <StatusLine ok={report.securityHeaders.xContentTypeOptions} label="X-Content-Type-Options: nosniff" />
              <StatusLine ok={report.securityHeaders.frameProtection} label={copy.frameProtection} />
              <StatusLine ok={report.appSignals.hasViewport} label={copy.viewport} />
            </div>
            <div className="space-y-2">
              <h4 className="mb-2 text-sm font-bold text-white">{copy.piIndicators}</h4>
              <StatusLine ok={report.appSignals.hasPiSdk} label="Pi SDK script reference" />
              <StatusLine ok={report.appSignals.hasPiInit} label="Pi.init() reference" />
              <StatusLine ok={report.appSignals.hasPiAuthenticate} label="Pi.authenticate() reference" />
              <StatusLine ok={report.appSignals.hasPrivacyPolicy} label={copy.privacyPolicy} />
            </div>
          </div>

          {report.redirects.length > 0 && (
            <p className="mt-4 text-xs text-white/45">{copy.redirects} {report.redirects.map((item) => item.host).join(' → ')}</p>
          )}
          {report.recommendations.length > 0 && (
            <div className="mt-5 border-t border-white/10 pt-4">
              <h4 className="text-sm font-bold text-white">{copy.recommendations}</h4>
              <ul className="mt-2 list-disc space-y-1 pl-5 text-sm leading-6 text-white/65">
                {report.recommendations.map((item) => <li key={item}>{item}</li>)}
              </ul>
            </div>
          )}

          <div className="mt-5 border-t border-white/10 pt-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h4 className="text-sm font-bold text-white">{locale === 'ar' ? 'تقدير اقتصاديات الخطة' : 'Plan cost / profit / loss estimator'}</h4>
                <p className="mt-1 text-xs text-white/45">{locale === 'ar' ? 'عدّل افتراضاتك للحصول على نقطة التعادل والسيناريوهات. لا توجد أسعار سوقية مباشرة أو عوائد مضمونة.' : 'Edit your assumptions to estimate break-even and scenarios. No live market prices or guaranteed returns.'}</p>
              </div>
              <select aria-label={locale === 'ar' ? 'عملة التقدير' : 'Estimate currency'} value={economicsCurrency} onChange={(event) => setEconomicsCurrency(event.target.value as 'USD' | 'PFO')} className="rounded-lg border border-white/15 bg-[#101827] px-3 py-2 text-xs text-white">
                <option value="USD">USD</option><option value="PFO">PFO</option>
              </select>
            </div>
            <div className="mt-3 grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
              {[
                [locale === 'ar' ? 'استثمار تأسيسي' : 'Initial investment', initialInvestment, setInitialInvestment],
                [locale === 'ar' ? 'تكاليف ثابتة شهرية' : 'Monthly fixed costs', monthlyFixedCost, setMonthlyFixedCost],
                [locale === 'ar' ? 'سعر الوحدة / الخدمة' : 'Unit / service price', unitPrice, setUnitPrice],
                [locale === 'ar' ? 'تكلفة متغيرة للوحدة' : 'Variable cost per unit', variableCostPerUnit, setVariableCostPerUnit],
                [locale === 'ar' ? 'وحدات / مبيعات شهرية متوقعة' : 'Expected monthly units / sales', expectedMonthlyUnits, setExpectedMonthlyUnits],
              ].map(([label, value, setter]) => (
                <label key={String(label)} className="block text-xs text-white/65">
                  {String(label)}
                  <input type="number" min="0" max="1000000000" step="any" value={String(value)} onChange={(event) => (setter as (value: string) => void)(event.target.value)} className="mt-1 w-full rounded-lg border border-white/15 bg-black/20 px-3 py-2 text-sm text-white" />
                </label>
              ))}
            </div>
            {economics.ok ? (
              <div className="mt-4 rounded-lg border border-emerald-300/15 bg-emerald-300/[0.035] p-3">
                <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
                  {[
                    [locale === 'ar' ? 'الإيراد الشهري المتوقع' : 'Expected monthly revenue', economics.base.revenue],
                    [locale === 'ar' ? 'صافي الشهر قبل الاستثمار' : 'Monthly net before investment', economics.base.monthlyNet],
                    [locale === 'ar' ? 'هامش صافي الشهر' : 'Monthly net margin', economics.base.marginPercent === null ? null : economics.base.marginPercent.toFixed(1) + '%'],
                    [locale === 'ar' ? 'تعادل تشغيلي / شهر' : 'Operating break-even units / month', economics.breakEvenMonthlyUnits],
                  ].map(([label, value]) => <div key={String(label)}><p className="text-[10px] text-white/45">{String(label)}</p><p className="mt-1 text-sm font-semibold text-white">{value === null ? '—' : String(value) + (typeof value === 'number' && !String(label).includes('margin') && !String(label).includes('هامش') ? ' ' + economics.currency : '')}</p></div>)}
                </div>
                <h5 className="mt-4 text-xs font-bold text-white">{locale === 'ar' ? 'سيناريوهات حجم المبيعات (50% / 100% / 150%)' : 'Sales-volume scenarios (50% / 100% / 150%)'}</h5>
                <div className="mt-2 grid gap-2 sm:grid-cols-3">
                  {economics.scenarios.map((scenario) => <div key={scenario.factor} className="rounded-md border border-white/10 p-2 text-xs"><p className="text-white/45">{Math.round(scenario.factor * 100)}% · {scenario.units} {locale === 'ar' ? 'وحدة' : 'units'}</p><p className="mt-1 font-semibold text-white">{scenario.monthlyNet.toFixed(2)} {economics.currency} / {locale === 'ar' ? 'شهر' : 'month'}</p><p className="mt-1 text-white/55">{locale === 'ar' ? 'استرداد الاستثمار' : 'Payback'}: {scenario.paybackMonths === null ? '—' : scenario.paybackMonths.toFixed(1) + ' ' + (locale === 'ar' ? 'شهر' : 'months')}</p></div>)}
                </div>
                <p className="mt-3 text-[10px] leading-5 text-amber-100/60">{locale === 'ar' ? 'الحسابات مبنية حصراً على الأرقام التي أدخلتها؛ لا تمثل توقعاً للسوق أو ضماناً للربح.' : economics.disclaimer}</p>
              </div>
            ) : <p role="alert" className="mt-3 text-xs text-amber-200">{economics.error}</p>}
          </div>

          <div className="mt-5 border-t border-white/10 pt-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h4 className="text-sm font-bold text-white">{copy.aiRoadmap}</h4>
                <p className="mt-1 text-xs text-white/45">{copy.aiDisclaimer}</p>
              </div>
              <button
                type="button"
                onClick={() => void generateRoadmap()}
                disabled={!accessToken || ideasBusy}
                className="rounded-lg border border-violet-300/30 bg-violet-300/10 px-3 py-2 text-xs font-semibold text-violet-100 disabled:opacity-40"
              >
                {ideasBusy ? copy.generating : copy.generateRoadmap}
              </button>
            </div>
            {ideasError && <p role="alert" className="mt-3 text-xs text-amber-200">{ideasError}</p>}
            {roadmap && (
              <div className="mt-3 space-y-4 rounded-lg border border-violet-300/20 bg-violet-300/[0.04] p-3">
                <p className="text-sm leading-6 text-white/80">{roadmap.executiveSummary}</p>
                <div className="grid gap-3 lg:grid-cols-2">
                  <div>
                    <h5 className="mb-2 text-xs font-bold text-white">{copy.priorityFixes}</h5>
                    {roadmap.priorityFixes.map((item, index) => (
                      <article key={item.title + index} className="mb-2 rounded-md border border-white/10 p-2">
                        <div className="flex items-center justify-between gap-2">
                          <strong className="text-xs text-white">{item.title}</strong>
                          <span className="text-[10px] text-amber-200">{item.priority}</span>
                        </div>
                        <p className="mt-1 text-[11px] leading-5 text-white/60">{item.reason}</p>
                        <ol className="mt-1 list-decimal pl-4 text-[11px] leading-5 text-white/65">
                          {item.steps.map((step, i) => <li key={i}>{step}</li>)}
                        </ol>
                      </article>
                    ))}
                  </div>
                  <div>
                    <h5 className="mb-2 text-xs font-bold text-white">{copy.productIdeas}</h5>
                    {roadmap.productIdeas.map((item, index) => (
                      <article key={item.name + index} className="mb-2 rounded-md border border-white/10 p-2">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <strong className="text-xs text-white">{item.name}</strong>
                          <span className="text-[10px] text-cyan-200">{item.priority} · {item.complexity}</span>
                        </div>
                        <p className="mt-1 text-[11px] leading-5 text-white/60">{item.problem}</p>
                        <p className="mt-1 text-[11px] leading-5 text-emerald-100/70">{item.benefit}</p>
                        <ul className="mt-1 list-disc pl-4 text-[11px] leading-5 text-white/65">
                          {item.features.map((feature, i) => <li key={i}>{feature}</li>)}
                        </ul>
                      </article>
                    ))}
                  </div>
                </div>
                {roadmap.caveats.length > 0 && (
                  <ul className="list-disc pl-4 text-[11px] leading-5 text-amber-100/70">
                    {roadmap.caveats.map((item, i) => <li key={i}>{item}</li>)}
                  </ul>
                )}
              </div>
            )}
            {roadmap && <PlanEconomicsEstimator locale={locale} />}
          </div>

          <div className="mt-5 border-t border-white/10 pt-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h4 className="text-sm font-bold text-white">{copy.recommendations}</h4>
              <span className="rounded-full border border-white/10 px-2 py-1 text-[10px] text-white/45">{copy.suggestionsOnly}</span>
            </div>
            <p className="mt-1 text-xs leading-5 text-white/45">{copy.blueprintDisclaimer}</p>
            <div className="mt-3 grid gap-3 xl:grid-cols-2">
              {buildIntegrationBlueprints(report, copy).map((blueprint, index) => (
                <article key={blueprint.title} className="rounded-lg border border-white/10 bg-white/[0.025] p-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h5 className="text-sm font-semibold text-white">{index + 1}. {blueprint.title}</h5>
                    <span className={'rounded-full px-2 py-0.5 text-[10px] ' + (blueprint.priority === 'high' ? 'bg-amber-400/10 text-amber-200' : blueprint.priority === 'medium' ? 'bg-cyan-400/10 text-cyan-200' : 'bg-violet-400/10 text-violet-200')}>
                      {blueprint.priority === 'high' ? copy.highPriority : blueprint.priority === 'medium' ? copy.review : copy.exploratory}
                    </span>
                  </div>
                  <p className="mt-2 text-xs leading-5 text-white/55">{blueprint.why}</p>
                  <ol className="mt-2 list-decimal space-y-1 pl-4 text-xs leading-5 text-white/70">
                    {blueprint.steps.map((step) => <li key={step}>{step}</li>)}
                  </ol>
                </article>
              ))}
            </div>
          </div>

          <p className="mt-4 text-xs leading-5 text-white/40">{copy.reportCaveat}</p>
          <a href={report.finalUrl} target="_blank" rel="noopener noreferrer" className="mt-3 inline-flex items-center gap-1 text-xs text-cyan-200 underline underline-offset-4">
            <ExternalLink className="h-3 w-3" aria-hidden="true" />{copy.openTarget}
          </a>
        </div>
      )}
    </section>
  );
}
