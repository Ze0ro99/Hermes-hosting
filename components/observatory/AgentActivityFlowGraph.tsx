'use client';

import type { AppLocale } from '@/lib/types';
import { normalizeAgentActivityRuns } from '@/lib/agent-activity-flow.mjs';

type Props = {
  runs: Array<{
    id: string;
    agent_id: string;
    run_status: string;
    execution_mode: string;
    created_at: string;
    result?: {
      status?: string;
      summary?: string;
      findings?: unknown[];
      riskScore?: number | null;
    };
  }>;
  agents: Array<{ id: string; name: string }>;
  locale: AppLocale;
};

function formatTime(value: string, locale: AppLocale) {
  const date = new Date(value);
  if (!Number.isFinite(date.getTime())) return locale === 'ar' ? 'وقت غير متاح' : 'Time unavailable';
  return date.toLocaleString(locale, { dateStyle: 'medium', timeStyle: 'short' });
}

function statusTone(status: string) {
  if (['ok', 'completed', 'success'].includes(status.toLowerCase())) return 'border-emerald-400/30 bg-emerald-400/10 text-emerald-200';
  if (['failed', 'error'].includes(status.toLowerCase())) return 'border-rose-400/30 bg-rose-400/10 text-rose-200';
  if (['partial', 'warning'].includes(status.toLowerCase())) return 'border-amber-400/30 bg-amber-400/10 text-amber-100';
  return 'border-slate-500/30 bg-slate-500/10 text-slate-300';
}

export default function AgentActivityFlowGraph({ runs, agents, locale }: Props) {
  const ar = locale === 'ar';
  const activity = normalizeAgentActivityRuns(runs, agents, 8);

  return (
    <section
      aria-labelledby="agent-activity-flow-title"
      dir={ar ? 'rtl' : 'ltr'}
      className="overflow-hidden rounded-2xl border border-violet-300/20 bg-[#080d18] shadow-xl shadow-black/20"
    >
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 px-4 py-4 md:px-5">
        <div>
          <div className="flex items-center gap-2 text-violet-200">
            <span className="h-2 w-2 rounded-full bg-violet-300" aria-hidden="true" />
            <h3 id="agent-activity-flow-title" className="text-sm font-bold text-white">
              {ar ? 'تدفّق نشاط الوكلاء والتحليلات' : 'Agent and analysis activity flow'}
            </h3>
          </div>
          <p className="mt-1 text-[11px] text-slate-400">
            {ar
              ? 'خط زمني مستقل للجولات المحفوظة في مساحة العمل، وليس بثًا حيًا أو تنفيذًا آليًا.'
              : 'A separate timeline of saved workbench runs, not a live stream or autonomous execution.'}
          </p>
        </div>
        <span className="rounded-full border border-violet-300/20 bg-violet-300/5 px-2.5 py-1 text-[10px] text-violet-100">
          {activity.length} {ar ? 'جولات محفوظة' : 'saved runs'}
        </span>
      </header>

      {activity.length === 0 ? (
        <p className="px-4 py-8 text-center text-xs text-slate-500">
          {ar ? 'سيظهر تدفّق الوكلاء بعد حفظ أول جولة تحليل.' : 'Agent activity will appear after the first analysis run is saved.'}
        </p>
      ) : (
        <ol className="relative space-y-3 px-4 py-5 md:px-5">
          <span
            aria-hidden="true"
            className="absolute bottom-8 top-8 border-s border-dashed border-violet-300/30"
            style={{ insetInlineStart: '2.05rem' }}
          />
          {activity.map((item, index) => (
            <li key={item.id} className="relative ps-10">
              <span
                aria-hidden="true"
                className={
                  'absolute top-4 h-3 w-3 rounded-full border-2 border-[#080d18] ' +
                  (index === 0 ? 'bg-violet-200 shadow-[0_0_14px_rgba(196,181,253,0.9)]' : 'bg-slate-500')
                }
                style={{ insetInlineStart: '1.55rem' }}
              />
              <article className="rounded-xl border border-white/10 bg-[#0c1423] p-3 md:p-4">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-white">{item.agentName}</p>
                    <p className="mt-1 text-[10px] text-slate-500">{formatTime(item.createdAt, locale)}</p>
                  </div>
                  <span className={'rounded-full border px-2 py-1 text-[10px] ' + statusTone(item.runStatus)}>
                    {item.runStatus}
                  </span>
                </div>
                {item.summary && <p className="mt-3 text-xs leading-6 text-slate-300">{item.summary}</p>}
                <div className="mt-3 flex flex-wrap gap-2 text-[10px] text-slate-400">
                  <span className="rounded-md border border-white/10 bg-white/[0.03] px-2 py-1">
                    {ar ? 'الوضع' : 'Mode'}: {item.executionMode === 'simulation' ? (ar ? 'محاكاة' : 'Simulation') : item.executionMode}
                  </span>
                  <span className="rounded-md border border-white/10 bg-white/[0.03] px-2 py-1">
                    {ar ? 'ملاحظات' : 'Findings'}: {item.findingsCount}
                  </span>
                  {item.riskScore !== null && (
                    <span className="rounded-md border border-white/10 bg-white/[0.03] px-2 py-1">
                      {ar ? 'مؤشر المخاطر' : 'Risk score'}: {item.riskScore}
                    </span>
                  )}
                </div>
              </article>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}
