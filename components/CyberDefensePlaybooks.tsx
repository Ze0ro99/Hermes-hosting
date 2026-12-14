'use client';

import { useEffect, useState } from 'react';
import type { AppLocale } from '@/lib/types';
import { buildCyberDefenseIndicatorDraft, getCyberDefensePlaybooks } from '@/lib/cyber-defense-playbooks.mjs';

type KevIndicator = {
  cveID: string;
  vendorProject: string;
  product: string;
  vulnerabilityName: string;
  dateAdded: string;
  shortDescription: string;
  requiredAction: string;
  dueDate: string;
  knownRansomwareCampaignUse: 'Known' | 'Unknown' | null;
  nvdUrl: string;
};

type KevPayload = { status: 'ok'; fetchedAtUtc: string; vulnerabilities: KevIndicator[] };
type IndicatorDraft = NonNullable<ReturnType<typeof buildCyberDefenseIndicatorDraft>>;

const INDICATOR_COPY = {
  en: {
    title: 'Draft from live CISA KEV indicators',
    description: 'Select catalog entries to create a layered response draft with evidence links and owner-approved tasks. Catalog membership does not prove that your assets are affected.',
    loading: 'Loading CISA KEV indicators…',
    failed: 'CISA KEV indicators are unavailable. The base playbooks remain usable.',
    empty: 'No validated CISA KEV indicators are available in the current feed.',
    select: 'Select indicator',
    selected: 'selected',
    generate: 'Generate layered response draft',
    generated: 'Indicator-linked response draft',
    draftOnly: 'Draft only · no device isolation, patching, secret rotation, deployment, or other action is performed.',
    evidence: 'Source evidence',
    tasks: 'Draft tasks',
    scope: 'Confirm asset scope',
    remediation: 'Remediation plan',
    verification: 'Validation and monitoring',
    owner: 'Owner approval required',
    generatedAt: 'Catalog snapshot',
    copy: 'Copy draft and checklist',
    noDraft: 'Select one or more indicators and generate a draft.',
  },
  ar: {
    title: 'إنشاء مسودة من مؤشرات CISA KEV الحية',
    description: 'اختر عناصر من الكتالوج لإنشاء مسودة استجابة متعددة الطبقات مع روابط الأدلة ومهام تتطلب موافقة المالك. وجود الثغرة في الكتالوج لا يثبت تأثر أصولك بها.',
    loading: 'جارٍ تحميل مؤشرات CISA KEV…',
    failed: 'مؤشرات CISA KEV غير متاحة. تظل قوالب التشغيل الأساسية قابلة للاستخدام.',
    empty: 'لا تتوفر مؤشرات CISA KEV موثقة في التغذية الحالية.',
    select: 'اختيار المؤشر',
    selected: 'محدد',
    generate: 'إنشاء مسودة استجابة طبقية',
    generated: 'مسودة استجابة مرتبطة بالمؤشرات',
    draftOnly: 'مسودة فقط · لا يتم عزل الأجهزة أو تطبيق التصحيحات أو تدوير الأسرار أو النشر أو تنفيذ أي إجراء.',
    evidence: 'أدلة المصدر',
    tasks: 'مهام المسودة',
    scope: 'تأكيد نطاق الأصول',
    remediation: 'خطة المعالجة',
    verification: 'التحقق والمراقبة',
    owner: 'يتطلب موافقة المالك',
    generatedAt: 'لقطة الكتالوج',
    copy: 'نسخ المسودة وقائمة التحقق',
    noDraft: 'اختر مؤشرًا واحدًا أو أكثر ثم أنشئ المسودة.',
  },
} as const;

export default function CyberDefensePlaybooks({ locale }: { locale: AppLocale }) {
  const copy = getCyberDefensePlaybooks(locale);
  const [completed, setCompleted] = useState<Record<string, boolean>>({});
  const [message, setMessage] = useState('');
  const [kevItems, setKevItems] = useState<KevIndicator[]>([]);
  const [kevFetchedAt, setKevFetchedAt] = useState<string | null>(null);
  const [kevLoading, setKevLoading] = useState(true);
  const [kevFailed, setKevFailed] = useState(false);
  const [selectedKev, setSelectedKev] = useState<string[]>([]);
  const [indicatorDraft, setIndicatorDraft] = useState<IndicatorDraft | null>(null);
  const [indicatorCompleted, setIndicatorCompleted] = useState<Record<string, boolean>>({});
  const indicatorCopy = INDICATOR_COPY[locale === 'ar' ? 'ar' : 'en'];
  const total = copy.stages.reduce((sum, stage) => sum + stage.tasks.length, 0);
  const done = Object.values(completed).filter(Boolean).length;

  useEffect(() => {
    const controller = new AbortController();
    let active = true;
    fetch('/api/cyber/kev', { cache: 'no-store', signal: controller.signal })
      .then(async (response) => {
        const payload = await response.json().catch(() => null) as KevPayload | null;
        if (!response.ok || !payload || payload.status !== 'ok' || !Array.isArray(payload.vulnerabilities)) {
          throw new Error('CISA_KEV_UNAVAILABLE');
        }
        if (active) {
          setKevItems(payload.vulnerabilities.slice(0, 16));
          setKevFetchedAt(typeof payload.fetchedAtUtc === 'string' ? payload.fetchedAtUtc : null);
          setKevFailed(false);
        }
      })
      .catch(() => { if (active) setKevFailed(true); })
      .finally(() => { if (active) setKevLoading(false); });
    return () => { active = false; controller.abort(); };
  }, []);

  const toggle = (key: string) => {
    setCompleted((current) => ({ ...current, [key]: !current[key] }));
    setMessage('');
  };

  const toggleIndicator = (cveID: string) => {
    setSelectedKev((current) => current.includes(cveID)
      ? current.filter((item) => item !== cveID)
      : current.length < 5 ? [...current, cveID] : current);
    setMessage('');
  };

  const generateIndicatorDraft = () => {
    const next = buildCyberDefenseIndicatorDraft(kevItems, selectedKev, kevFetchedAt);
    if (!next) return;
    setIndicatorDraft(next as IndicatorDraft);
    setIndicatorCompleted({});
    setMessage('');
  };

  const toggleIndicatorTask = (key: string) => {
    setIndicatorCompleted((current) => ({ ...current, [key]: !current[key] }));
  };

  const copyChecklist = async () => {
    const baseContent = copy.stages.map((stage) => [
      stage.title,
      stage.objective,
      ...stage.tasks.map((task, index) => `${completed[`${stage.id}-${index}`] ? '[x]' : '[ ]'} ${task}`),
      `Exit: ${stage.exit}`,
    ].join('\n')).join('\n\n');
    const draftContent = indicatorDraft ? [
      indicatorDraft.title,
      indicatorDraft.notice,
      'Evidence:',
      ...indicatorDraft.evidence.map((item) => `${item.cveID} · ${item.vendorProject} · ${item.product} · due ${item.dueDate ?? 'not stated'} · ${item.sourceUrl ?? 'source link unavailable'}`),
      'Tasks:',
      ...indicatorDraft.tasks.map((task) => `${indicatorCompleted[task.id] ? '[x]' : '[ ]'} [${task.stageId}] ${task.cveID}: ${task.title} — ${task.instruction}`),
    ].join('\n') : '';
    const content = [baseContent, draftContent].filter(Boolean).join('\n\n');
    try {
      await navigator.clipboard.writeText(content);
      setMessage(copy.copied);
    } catch {
      setMessage(copy.copyFailed);
    }
  };

  return (
    <section aria-labelledby="cyber-defense-playbooks-title" dir={locale === 'ar' ? 'rtl' : 'ltr'} className="mx-4 my-4 rounded-2xl border border-cyan-300/20 bg-[#0B1220] p-4 shadow-xl md:mx-6 md:p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 id="cyber-defense-playbooks-title" className="text-lg font-bold text-white">{copy.title}</h2>
          <p className="mt-1 max-w-3xl text-sm leading-6 text-white/60">{copy.description}</p>
        </div>
        <button type="button" onClick={() => void copyChecklist()} className="rounded-lg border border-cyan-300/30 bg-cyan-300/10 px-3 py-2 text-xs font-semibold text-cyan-100 hover:bg-cyan-300/15">
          {copy.copy}
        </button>
      </div>

      <div className="mt-4 rounded-xl border border-amber-300/20 bg-amber-300/[0.06] p-3">
        <p className="text-xs leading-5 text-amber-100/90">{copy.safety}</p>
      </div>

      <div className="mt-4 rounded-xl border border-rose-300/15 bg-rose-300/[0.025] p-3">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h3 className="text-xs font-bold text-white">{indicatorCopy.title}</h3>
            <p className="mt-1 max-w-3xl text-[11px] leading-5 text-white/55">{indicatorCopy.description}</p>
          </div>
          <button type="button" onClick={generateIndicatorDraft} disabled={kevLoading || selectedKev.length === 0} className="rounded-lg border border-rose-300/25 bg-rose-300/10 px-3 py-2 text-[11px] font-semibold text-rose-100 disabled:opacity-40">
            {indicatorCopy.generate}
          </button>
        </div>
        {kevLoading && <p className="mt-2 text-[11px] text-slate-400">{indicatorCopy.loading}</p>}
        {kevFailed && <p role="status" className="mt-2 text-[11px] text-amber-200">{indicatorCopy.failed}</p>}
        {!kevLoading && !kevFailed && kevItems.length === 0 && <p className="mt-2 text-[11px] text-slate-400">{indicatorCopy.empty}</p>}
        {kevItems.length > 0 && <div className="mt-3 grid gap-2 md:grid-cols-2">
          {kevItems.slice(0, 8).map((item) => <label key={item.cveID} className="flex cursor-pointer items-start gap-2 rounded-md border border-white/10 bg-black/20 p-2">
            <input type="checkbox" checked={selectedKev.includes(item.cveID)} onChange={() => toggleIndicator(item.cveID)} disabled={!selectedKev.includes(item.cveID) && selectedKev.length >= 5} className="mt-1 h-3.5 w-3.5 shrink-0 accent-rose-300" />
            <span className="min-w-0">
              <span className="block text-[11px] font-semibold text-rose-100">{item.cveID}</span>
              <span className="mt-0.5 block truncate text-[10px] text-white/70">{item.vendorProject} · {item.product}</span>
              <span className="mt-0.5 block text-[10px] leading-4 text-white/45">{item.vulnerabilityName}</span>
              <span className="mt-1 block text-[10px] text-slate-500">{item.knownRansomwareCampaignUse === 'Known' ? 'Known ransomware use' : 'Ransomware use not confirmed'} · {item.dueDate}</span>
            </span>
          </label>)}
        </div>}
        {indicatorDraft && <div className="mt-3 rounded-lg border border-cyan-300/15 bg-cyan-300/[0.025] p-3">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div><h4 className="text-xs font-bold text-cyan-100">{indicatorCopy.generated}</h4><p className="mt-1 text-[11px] text-white/65">{indicatorDraft.evidence.length} CVE · {indicatorDraft.fetchedAtUtc ? indicatorCopy.generatedAt + ': ' + new Date(indicatorDraft.fetchedAtUtc).toLocaleString(locale) : indicatorCopy.generatedAt + ': unknown'}</p></div>
            <span className="rounded border border-amber-300/20 px-2 py-1 text-[10px] text-amber-100">{indicatorDraft.status}</span>
          </div>
          <p className="mt-2 text-[10px] leading-5 text-amber-100/70">{indicatorCopy.draftOnly}</p>
          <div className="mt-3 space-y-2">
            {indicatorDraft.evidence.map((item) => <div key={item.cveID} className="rounded-md border border-white/10 bg-black/20 p-2">
              <div className="flex flex-wrap items-center justify-between gap-2"><strong className="font-mono text-[10px] text-rose-100">{item.cveID}</strong>{item.sourceUrl && <a href={item.sourceUrl} target="_blank" rel="noopener noreferrer" className="text-[10px] text-cyan-100 underline">{indicatorCopy.evidence}</a>}</div>
              <p className="mt-1 text-[10px] text-white/70">{item.vendorProject} · {item.product} · due {item.dueDate ?? 'not stated'}</p>
              <p className="mt-1 text-[10px] leading-4 text-white/50">{item.requiredAction || item.shortDescription}</p>
            </div>)}
          </div>
          <h5 className="mt-3 text-[11px] font-semibold text-white">{indicatorCopy.tasks}</h5>
          <div className="mt-2 space-y-2">
            {indicatorDraft.tasks.map((task) => <label key={task.id} className="flex items-start gap-2 rounded-md border border-white/10 bg-black/20 p-2">
              <input type="checkbox" checked={Boolean(indicatorCompleted[task.id])} onChange={() => toggleIndicatorTask(task.id)} className="mt-1 h-3.5 w-3.5 shrink-0 accent-cyan-300" />
              <span className="min-w-0"><span className="block text-[10px] font-semibold text-white">{task.cveID} · {task.title}</span><span className="mt-1 block text-[10px] leading-4 text-white/60">{task.instruction}</span><span className="mt-1 block text-[9px] text-amber-100/70">{indicatorCopy.owner} · {task.stageId}</span></span>
            </label>)}
          </div>
          <p className="mt-2 text-[10px] text-slate-500">{indicatorDraft.notice}</p>
        </div>}
        {!indicatorDraft && !kevLoading && <p className="mt-2 text-[10px] text-slate-500">{indicatorCopy.noDraft}</p>}
      </div>

      <div className="mt-4 flex items-center justify-between gap-3 text-xs text-white/65">
        <span>{copy.progress}</span>
        <span className="font-semibold tabular-nums text-cyan-100">{done}/{total}</span>
      </div>
      <div className="mt-2 h-2 overflow-hidden rounded-full bg-white/10">
        <div className="h-full rounded-full bg-cyan-300 transition-all" style={{ width: total ? `${Math.min(100, (done / total) * 100)}%` : '0%' }} />
      </div>

      <div className="mt-4 grid gap-3 xl:grid-cols-2">
        {copy.stages.map((stage) => (
          <article key={stage.id} className="rounded-xl border border-white/10 bg-black/20 p-4">
            <h3 className="text-sm font-bold text-white">{stage.title}</h3>
            <p className="mt-2 text-xs leading-5 text-cyan-100/80">{stage.objective}</p>
            <p className="mt-2 text-[11px] leading-5 text-white/45">{stage.when}</p>
            <ul className="mt-3 space-y-2">
              {stage.tasks.map((task, index) => {
                const key = `${stage.id}-${index}`;
                return (
                  <li key={key}>
                    <label className="flex cursor-pointer items-start gap-2 text-xs leading-5 text-white/75">
                      <input type="checkbox" checked={Boolean(completed[key])} onChange={() => toggle(key)} className="mt-1 h-3.5 w-3.5 shrink-0 accent-cyan-300" />
                      <span className={completed[key] ? 'text-white/40 line-through' : ''}>{task}</span>
                    </label>
                  </li>
                );
              })}
            </ul>
            <div className="mt-3 rounded-lg border border-emerald-300/10 bg-emerald-300/[0.04] p-2">
              <p className="text-[10px] font-semibold text-emerald-100">{locale === 'ar' ? 'شرط إغلاق المرحلة' : 'Stage exit criteria'}</p>
              <p className="mt-1 text-[11px] leading-5 text-white/60">{stage.exit}</p>
            </div>
          </article>
        ))}
      </div>
      {message && <p role="status" className="mt-3 text-xs text-cyan-100/80">{message}</p>}
    </section>
  );
}
