'use client';

import React, { useEffect, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  Bot,
  CheckCircle2,
  LogIn,
  Plus,
  Play,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  Vote,
  WalletCards,
} from 'lucide-react';
import { AppLocale, GlobalSensedSignal } from '@/lib/types';
import { initializePiSdk } from '@/lib/pi-sdk-client';
import AgentActivityFlowGraph from '@/components/observatory/AgentActivityFlowGraph';

type PiAuthResponse = {
  accessToken: string;
  user?: { username?: string };
};
type Template = {
  template_key: string;
  name: string;
  description: string;
  category: string;
  capability_level: string;
  requires_external_credentials: boolean;
  mainnet_enabled: boolean;
  safety_notes: string;
};
type Agent = {
  id: string;
  template_key: string;
  name: string;
  mission: string;
  status: string;
  created_at: string;
};
type Finding = {
  title: string;
  detail: string;
  evidenceClass: string;
  sourceUrl: string | null;
  observedAt: string | null;
};
type RunResult = {
  status: 'ok' | 'partial' | 'unavailable' | 'failed';
  executionMode: 'simulation';
  summary: string;
  observedAt: string;
  coverage: {
    recordsReviewed: number;
    sources: Array<{ key: string; name: string; freshness: string; coverageNote?: string }>;
    missingSources: string[];
    freshness: Record<string, number>;
  };
  findings: Finding[];
  recommendations: string[];
  limits: string[];
  riskScore: number | null;
  forecast: unknown | null;
  externalActionsExecuted: number;
  transactionsSubmitted: number;
  entitlementsGranted: number;
};
type RunRecord = {
  id: string;
  agent_id: string;
  run_status: string;
  execution_mode: string;
  created_at: string;
  result: RunResult;
};
type Proposal = {
  id: string;
  kind: string;
  title: string;
  summary: string;
  risk_label: string;
  status: string;
  execution_state: string;
  votesFor: number;
  votesAgainst: number;
  myVote: 'for' | 'against' | null;
};
type SubscriptionPreview = {
  id: string;
  plan_key: string;
  pi_service_id: string | null;
  periods: number;
  billing_mode: 'preview';
  payment_started: false;
  entitlement_granted: false;
  created_at: string;
};
type HermesRewardsStatus = {
  devices?: Array<{ id: string; device_label: string; status: "active" | "revoked"; last_seen_at: string | null; created_at: string }>;
  policy: {
    enabled: boolean;
    pfoPerVerifiedComputeUnit: string | null;
    dailyReceiptLimitPerDevice: number;
    dailyComputeUnitLimitPerDevice: number;
    verifiedTasksForThreeMonths: number | null;
    subscriptionMonths: number;
    externalAttestationRequired: boolean;
  };
  progress: {
    receipts: number;
    verifiedCompletedTasks: number;
    pfoAwarded: string;
    remainingTasksForSubscription: number | null;
    activeSubscription: { startsAt: string; expiresAt: string } | null;
  };
};

const PLAN_OPTIONS = [
  { key: 'continuous_watch', ar: 'مراقبة مستمرة', en: 'Continuous monitoring' },
  { key: 'incident_response', ar: 'متابعة الحوادث', en: 'Incident watch' },
  { key: 'daily_brief', ar: 'موجز يومي', en: 'Daily intelligence brief' },
  { key: 'weekly_review', ar: 'مراجعة أسبوعية', en: 'Weekly review' },
];

function statusLabel(status: string, ar: boolean) {
  if (status === 'ok') return ar ? 'متصل' : 'Connected';
  if (status === 'partial') return ar ? 'تغطية جزئية' : 'Partial coverage';
  if (status === 'unavailable') return ar ? 'غير متاح' : 'Unavailable';
  if (status === 'failed') return ar ? 'تعذر التنفيذ' : 'Failed';
  return status;
}

function formatDate(value: string | null | undefined, ar: boolean) {
  if (!value) return ar ? 'غير معروف' : 'Unknown';
  const date = new Date(value);
  if (!Number.isFinite(date.getTime())) return ar ? 'غير معروف' : 'Unknown';
  return date.toLocaleString(ar ? 'ar' : 'en', { dateStyle: 'medium', timeStyle: 'short' });
}

export default function CloudAgentView({
  locale,
  activeSignals,
  onSelectEncryptedNodeOnMap,
}: {
  locale: AppLocale;
  activeSignals: GlobalSensedSignal[];
  onSelectEncryptedNodeOnMap: (nodeId: string) => void;
}) {
  const ar = locale === 'ar';
  const [sdkReady, setSdkReady] = useState(false);
  const [sdkError, setSdkError] = useState<string | null>(null);
  const [accessToken, setAccessToken] = useState<string | null>(null);
  const [username, setUsername] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [templates, setTemplates] = useState<Template[]>([]);
  const [agents, setAgents] = useState<Agent[]>([]);
  const [recentRuns, setRecentRuns] = useState<RunRecord[]>([]);
  const [proposals, setProposals] = useState<Proposal[]>([]);
  const [subscriptionPreviews, setSubscriptionPreviews] = useState<SubscriptionPreview[]>([]);
  const [hermesRewards, setHermesRewards] = useState<HermesRewardsStatus | null>(null);
  const [hermesPairingCode, setHermesPairingCode] = useState<{ code: string; expiresAt: string } | null>(null);
  const [latestResult, setLatestResult] = useState<RunResult | null>(null);

  const [templateKey, setTemplateKey] = useState('cyber-threat-watch');
  const [agentName, setAgentName] = useState('');
  const [mission, setMission] = useState('');
  const [selectedAgentId, setSelectedAgentId] = useState('');
  const [proposalKind, setProposalKind] = useState('agent');
  const [proposalTitle, setProposalTitle] = useState('');
  const [proposalSummary, setProposalSummary] = useState('');
  const [planKey, setPlanKey] = useState('daily_brief');
  const [serviceId, setServiceId] = useState('');
  const [periods, setPeriods] = useState(1);

  const copy = {
    title: ar ? 'مركز الوكلاء والعمليات الذكية' : 'Agent Operations Workbench',
    subtitle: ar
      ? 'أنشئ وكلاء من خمسة قوالب Mainnet معتمدة، وشغّل تحليلات قراءة فقط بطلبك، واحفظ النتائج المرتبطة بالأدلة للمراجعة.'
      : 'Create agents from five approved Mainnet templates, run user-triggered read-only analyses, and save evidence-linked results for review.',
    login: ar ? 'تسجيل الدخول عبر Pi' : 'Sign in with Pi',
    connected: ar ? 'متصل بهوية Pi' : 'Pi identity connected',
    sdkWait: ar ? 'جارٍ تهيئة Pi Browser…' : 'Preparing Pi Browser…',
    sdkMissing: ar ? 'افتح التطبيق داخل Pi Browser على تطبيق Mainnet المسجل.' : 'Open this app in Pi Browser under the registered Mainnet app.',
    signInFirst: ar ? 'سجّل الدخول لفتح مساحة العمل الخاصة بك.' : 'Sign in to open your private workspace.',
    templates: ar ? 'قوالب الوكلاء' : 'Agent templates',
    newAgent: ar ? 'إنشاء وكيل جديد' : 'Create an agent',
    agentName: ar ? 'اسم الوكيل' : 'Agent name',
    mission: ar ? 'مهمة الوكيل' : 'Agent mission',
    create: ar ? 'إنشاء الوكيل' : 'Create agent',
    myAgents: ar ? 'وكلائي' : 'My agents',
    run: ar ? 'تحليل تجريبي' : 'Run analysis',
    runLabel: ar ? 'تشغيل قراءة وتحليل محفوظ' : 'Run saved read-only analysis',
    results: ar ? 'نتيجة الجولة' : 'Run result',
    recommendations: ar ? 'التوصيات' : 'Recommendations',
    findings: ar ? 'الملاحظات المنسوبة للمصادر' : 'Source-attributed findings',
    coverage: ar ? 'التغطية والمصادر' : 'Coverage and sources',
    noAgents: ar ? 'لم تنشئ وكلاء بعد.' : 'You have not created any agents yet.',
    noResult: ar ? 'شغّل أحد وكلائك لعرض النتيجة هنا.' : 'Run an agent to see its result here.',
    proposals: ar ? 'مقترحات المجتمع والحوكمة' : 'Community proposals and governance',
    proposalTitle: ar ? 'عنوان المقترح' : 'Proposal title',
    proposalSummary: ar ? 'ملخص الفكرة والفائدة والمخاطر' : 'Idea, benefit, and risk summary',
    proposalType: ar ? 'نوع المقترح' : 'Proposal type',
    submitProposal: ar ? 'إرسال للمراجعة والتصويت' : 'Submit for review and voting',
    voteFor: ar ? 'أؤيد' : 'Support',
    voteAgainst: ar ? 'لا أؤيد' : 'Do not support',
    alreadyVoted: ar ? 'تم تسجيل تصويتك' : 'Your vote is recorded',
    subscriptions: ar ? 'معاينة خطط الاشتراك المستمر' : 'Recurring subscription plan previews',
    plan: ar ? 'نوع المتابعة' : 'Monitoring plan',
    serviceId: ar ? 'Pi Service ID (اختياري)' : 'Pi Service ID (optional)',
    periods: ar ? 'عدد الفترات للمعاينة' : 'Preview periods',
    previewSave: ar ? 'حفظ المعاينة' : 'Save preview',
    previews: ar ? 'المعاينات المحفوظة' : 'Saved previews',
    noCharge: ar ? 'معاينة فقط: لا توجد مطالبة للمحفظة أو دفعة أو تجديد أو تفعيل استحقاق.' : 'Preview only: no wallet prompt, charge, renewal, or entitlement is started.',
    safety: ar ? 'ضوابط التشغيل' : 'Execution safeguards',
    noAttack: ar ? 'الأمن السيبراني دفاعي ومصرّح به فقط: حفظ الأدلة، التحقق، العزل للأنظمة المملوكة أو المفوضة، التصحيح والاستعادة. لا يوجد اختراق مضاد أو فخ هجومي أو مطاردة للمهاجم.' : 'Cybersecurity is defensive and authorized only: preserve evidence, verify, contain owned/authorized systems, patch, and recover. No hack-back, offensive trap, or attacker pursuit.',
    noAuto: ar ? 'كل الجولات محاكاة وقراءة فقط. لا تغييرات خارجية ولا توقيع ولا تحويلات ولا تنفيذ عقود.' : 'All runs are read-only simulations. No external changes, signing, transfers, or contract execution.',
    marketUnavailable: ar ? 'تحليلات الأسواق تحتاج موصل أسعار تاريخية معتمد؛ لن نعرض أسعارًا أو توقعات مختلقة.' : 'Market analysis requires a trusted historical price feed; no prices or forecasts are fabricated.',
    noCode: ar ? 'تعرض هذه الشاشة النتائج والخدمات فقط؛ تفاصيل التنفيذ البرمجية مخفية عن المستخدم.' : 'This view presents outcomes and services only; implementation code is hidden from users.',
    signalCount: ar ? 'الإشارات العالمية المتاحة في الخريطة' : 'Global signals currently on the map',
  };

  useEffect(() => {
    let cancelled = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const initialise = async () => {
      if (!window.Pi) {
        timer = setTimeout(initialise, 350);
        return;
      }
      try {
        await initializePiSdk();
        if (!cancelled) setSdkReady(true);
      } catch {
        if (!cancelled) setSdkError(locale === 'ar' ? 'افتح التطبيق داخل Pi Browser على تطبيق Mainnet المسجل.' : 'Open this app in Pi Browser under the registered Mainnet app.');
      }
    };
    void initialise();
    return () => {
      cancelled = true;
      if (timer) clearTimeout(timer);
    };
  }, [locale]);

  const callWorkbench = async (token: string, action: string, payload: Record<string, unknown> = {}) => {
    const response = await fetch('/api/agents/workbench', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: 'Bearer ' + token,
      },
      body: JSON.stringify({ action, locale: ar ? 'ar' : 'en', ...payload }),
      cache: 'no-store',
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok || data.ok !== true) {
      throw new Error(typeof data.error === 'string' ? data.error : (ar ? 'تعذر إكمال العملية.' : 'The request could not be completed.'));
    }
    return data;
  };

  const applySnapshot = (data: {
    templates?: Template[];
    agents?: Agent[];
    recentRuns?: RunRecord[];
    proposals?: Proposal[];
    subscriptionPreviews?: SubscriptionPreview[];
  }) => {
    const availableTemplates = (data.templates || []).filter((item) =>
      item.mainnet_enabled === true
      && ['prototype', 'demo'].includes(item.capability_level)
      && item.requires_external_credentials === false
    );
    setTemplates(availableTemplates);
    setAgents(data.agents || []);
    setRecentRuns(data.recentRuns || []);
    setProposals(data.proposals || []);
    setSubscriptionPreviews(data.subscriptionPreviews || []);
    setLatestResult(data.recentRuns?.[0]?.result || null);
    setTemplateKey((current) => availableTemplates.some((item) => item.template_key === current)
      ? current
      : availableTemplates[0]?.template_key ?? '');
    if (!selectedAgentId && data.agents?.[0]) setSelectedAgentId(data.agents[0].id);
  };

  const refreshHermesRewards = async (token: string) => {
    try {
      const status = await callWorkbench(token, 'hermes_rewards_status');
      setHermesRewards(status as HermesRewardsStatus);
    } catch {
      setHermesRewards(null);
    }
  };
  const createHermesPairingCode = async () => {
    if (!accessToken) return;
    setBusy('hermes-pair'); setError(null); setNotice(null); setHermesPairingCode(null);
    try {
      const result = await callWorkbench(accessToken, 'hermes_pairing_code_create');
      if (typeof result.pairingCode !== 'string' || typeof result.expiresAt !== 'string') throw new Error(ar ? 'رمز الاقتران غير صالح.' : 'Invalid pairing response.');
      setHermesPairingCode({ code: result.pairingCode, expiresAt: result.expiresAt });
      await refreshHermesRewards(accessToken);
      setNotice(ar ? 'أدخل الرمز مرة واحدة في إعدادات SoloHost خلال 30 دقيقة.' : 'Enter the one-time code in SoloHost within 30 minutes.');
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : (ar ? 'تعذر إنشاء رمز الاقتران.' : 'Could not create pairing code.'));
    } finally { setBusy(null); }
  };
  const revokeHermesDevice = async (deviceId: string) => {
    if (!accessToken) return;
    setBusy('hermes-revoke:' + deviceId); setError(null);
    try {
      await callWorkbench(accessToken, 'hermes_device_revoke', { deviceId });
      setHermesPairingCode(null); await refreshHermesRewards(accessToken);
      setNotice(ar ? 'أُلغي ربط الجهاز ولن تُقبل نبضاته اللاحقة.' : 'Device revoked; future heartbeats will be rejected.');
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : (ar ? 'تعذر إلغاء الجهاز.' : 'Could not revoke device.'));
    } finally { setBusy(null); }
  };

  const signIn = async () => {
    setError(null);
    setNotice(null);
    if (!sdkReady || !window.Pi) {
      setError(sdkError || copy.sdkWait);
      return;
    }
    setBusy('auth');
    try {
      const auth = await window.Pi.authenticate(['username'], () => undefined);
      if (!auth?.accessToken) throw new Error(ar ? 'لم يُرجع Pi رمز جلسة صالحًا.' : 'Pi did not return a valid session token.');
      setAccessToken(auth.accessToken);
      setUsername(auth.user?.username || null);
      const [snapshot] = await Promise.all([
        callWorkbench(auth.accessToken, 'bootstrap'),
        refreshHermesRewards(auth.accessToken),
      ]);
      applySnapshot(snapshot);
      setNotice(ar ? 'تم التحقق من هويتك وفتح مساحة العمل.' : 'Your Pi identity was verified and your workbench is ready.');
    } catch (reason) {
      setAccessToken(null);
      setUsername(null);
      setError(reason instanceof Error ? reason.message : (ar ? 'تعذر تسجيل الدخول.' : 'Pi sign-in failed.'));
    } finally {
      setBusy(null);
    }
  };

  const refresh = async () => {
    if (!accessToken) return;
    setBusy('refresh');
    setError(null);
    try {
      const [snapshot] = await Promise.all([
        callWorkbench(accessToken, 'bootstrap'),
        refreshHermesRewards(accessToken),
      ]);
      applySnapshot(snapshot);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : (ar ? 'تعذر تحديث البيانات.' : 'Could not refresh the workbench.'));
    } finally {
      setBusy(null);
    }
  };

  const createAgent = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!accessToken) return;
    setBusy('create-agent');
    setError(null);
    setNotice(null);
    try {
      const response = await callWorkbench(accessToken, 'create_agent', {
        templateKey,
        name: agentName,
        mission,
      });
      setAgents((current) => [response.agent as Agent, ...current]);
      setSelectedAgentId(response.agent.id);
      setAgentName('');
      setMission('');
      setNotice(ar ? 'تم إنشاء الوكيل وحفظه في حسابك.' : 'Your agent was created and saved to your account.');
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : (ar ? 'تعذر إنشاء الوكيل.' : 'Could not create the agent.'));
    } finally {
      setBusy(null);
    }
  };

  const runAgent = async (agent: Agent) => {
    if (!accessToken) return;
    setBusy('run:' + agent.id);
    setError(null);
    setNotice(null);
    try {
      const response = await callWorkbench(accessToken, 'run_agent', { agentId: agent.id });
      setLatestResult(response.result as RunResult);
      setRecentRuns((current) => [{ ...response.run, result: response.result }, ...current].slice(0, 10));
      setSelectedAgentId(agent.id);
      setNotice(ar ? 'اكتملت الجولة التجريبية وحُفظت نتيجتها.' : 'The test analysis finished and its result was saved.');
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : (ar ? 'تعذر تشغيل التحليل.' : 'The analysis could not run.'));
    } finally {
      setBusy(null);
    }
  };

  const createProposal = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!accessToken) return;
    setBusy('proposal');
    setError(null);
    setNotice(null);
    try {
      const response = await callWorkbench(accessToken, 'create_proposal', {
        title: proposalTitle,
        summary: proposalSummary,
        kind: proposalKind,
        agentId: selectedAgentId || undefined,
        riskLabel: 'unassessed',
      });
      setProposals((current) => [response.proposal as Proposal, ...current]);
      setProposalTitle('');
      setProposalSummary('');
      setNotice(ar ? 'أُرسل المقترح إلى قائمة المراجعة. لن يُنفّذ تلقائيًا.' : 'The proposal was added for review. It will not execute automatically.');
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : (ar ? 'تعذر حفظ المقترح.' : 'Could not save the proposal.'));
    } finally {
      setBusy(null);
    }
  };

  const vote = async (proposal: Proposal, direction: 'for' | 'against') => {
    if (!accessToken || proposal.myVote) return;
    setBusy('vote:' + proposal.id);
    setError(null);
    try {
      const result = await callWorkbench(accessToken, 'vote', { proposalId: proposal.id, vote: direction });
      setProposals((current) => current.map((item) => item.id === proposal.id
        ? { ...item, votesFor: result.votesFor, votesAgainst: result.votesAgainst, myVote: direction }
        : item));
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : (ar ? 'تعذر تسجيل التصويت.' : 'Could not record your vote.'));
    } finally {
      setBusy(null);
    }
  };

  const saveSubscriptionPreview = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!accessToken) return;
    setBusy('subscription');
    setError(null);
    setNotice(null);
    try {
      const response = await callWorkbench(accessToken, 'subscription_preview', {
        planKey,
        serviceId,
        periods,
      });
      setSubscriptionPreviews((current) => [response.preview as SubscriptionPreview, ...current]);
      setNotice(ar ? 'حُفظت معاينة الخطة فقط؛ لم تبدأ أي دفعة.' : 'The plan preview was saved only; no payment was started.');
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : (ar ? 'تعذر حفظ المعاينة.' : 'Could not save the preview.'));
    } finally {
      setBusy(null);
    }
  };



  const selectedTemplate = templates.find((item) => item.template_key === templateKey);
  const selectedAgent = agents.find((item) => item.id === selectedAgentId);
  void onSelectEncryptedNodeOnMap;

  return (
    <div className="space-y-5 text-sm">
      <section className="rounded-xl border border-violet-400/20 bg-gradient-to-br from-[#15122a] to-[#0b0b14] p-4 sm:p-5">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex min-w-0 items-start gap-3">
            <div className="rounded-xl bg-violet-500/15 p-3 text-violet-200">
              <Bot className="h-6 w-6" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <h2 className="text-lg font-bold text-white">{copy.title}</h2>
              <p className="mt-1 max-w-3xl text-xs leading-6 text-slate-300">{copy.subtitle}</p>
              <p className="mt-2 text-[11px] text-slate-400">{copy.signalCount}: {activeSignals.length}</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            {accessToken ? (
              <>
                <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/10 px-3 py-1.5 text-xs text-emerald-300">
                  <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                  {copy.connected}{username ? ' · ' + username : ''}
                </span>
                <button type="button" onClick={() => void refresh()} disabled={Boolean(busy)} className="rounded-lg border border-white/10 p-2 text-slate-200 hover:bg-white/5 disabled:opacity-40" aria-label={ar ? 'تحديث' : 'Refresh'}>
                  <RefreshCw className={'h-4 w-4 ' + (busy === 'refresh' ? 'animate-spin' : '')} aria-hidden="true" />
                </button>
              </>
            ) : (
              <button type="button" onClick={() => void signIn()} disabled={!sdkReady || Boolean(busy)} className="inline-flex items-center gap-2 rounded-lg bg-violet-600 px-4 py-2.5 text-xs font-semibold text-white hover:bg-violet-500 disabled:cursor-not-allowed disabled:opacity-50">
                <LogIn className="h-4 w-4" aria-hidden="true" />
                {busy === 'auth' ? copy.sdkWait : copy.login}
              </button>
            )}
          </div>
        </div>
        {!sdkReady && !accessToken && <p className="mt-3 text-xs text-amber-200">{sdkError || copy.sdkWait}</p>}
        {!accessToken && <p className="mt-3 text-xs text-slate-400">{copy.signInFirst}</p>}
        {error && <div role="alert" className="mt-3 flex items-start gap-2 rounded-lg border border-rose-400/20 bg-rose-950/30 p-3 text-xs text-rose-200"><AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />{error}</div>}
        {notice && <div role="status" className="mt-3 flex items-start gap-2 rounded-lg border border-emerald-400/20 bg-emerald-950/20 p-3 text-xs text-emerald-200"><CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />{notice}</div>}
      </section>

      <section className="rounded-xl border border-cyan-300/20 bg-[#10111b] p-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h3 className="font-bold text-white">{ar ? 'مكافآت Hermes بالحوسبة الموثقة' : 'Hermes verified-compute rewards'}</h3>
            <p className="mt-1 text-[11px] leading-5 text-slate-400">
              {ar
                ? 'تُحتسب النقاط تدريجياً بحسب وحدات الحوسبة التي يثبتها مدقق مستقل. توقيع الجهاز وحده لا يكفي لصرف المكافآت.'
                : 'Points accrue proportionally to compute units confirmed by an independent attestor. A device signature alone is not sufficient.'}
            </p>
          </div>
          {accessToken && hermesRewards && (
            <span className={'rounded-full px-2.5 py-1 text-[10px] font-semibold ' + (hermesRewards.policy.enabled ? 'bg-emerald-500/10 text-emerald-300' : 'bg-amber-500/10 text-amber-200')}>
              {hermesRewards.policy.enabled ? (ar ? 'مفعّل' : 'Enabled') : (ar ? 'متوقف بانتظار الاعتماد' : 'Disabled pending approval')}
            </span>
          )}
        </div>
        {!accessToken ? (
          <p className="mt-3 text-xs text-slate-500">{ar ? 'سجّل الدخول بهوية Pi لعرض تقدم Hermes.' : 'Sign in with Pi to view your Hermes progress.'}</p>
        ) : !hermesRewards ? (
          <p className="mt-3 text-xs text-amber-200/80">{ar ? 'بيانات مكافآت Hermes غير متاحة حالياً؛ لم يتم منح أي نقاط من هذه اللوحة.' : 'Hermes reward status is unavailable; this panel has not awarded any points.'}</p>
        ) : (
          <>
            <div className="mt-4 grid grid-cols-2 gap-3 md:grid-cols-4">
              <div className="rounded-lg border border-white/10 bg-black/20 p-3">
                <p className="text-[10px] text-slate-400">{ar ? 'إيصالات مسجلة' : 'Receipts recorded'}</p>
                <p className="mt-1 text-xl font-bold tabular-nums text-white">{hermesRewards.progress.receipts}</p>
              </div>
              <div className="rounded-lg border border-white/10 bg-black/20 p-3">
                <p className="text-[10px] text-slate-400">{ar ? 'مهام مكتملة ومثبتة' : 'Verified completed tasks'}</p>
                <p className="mt-1 text-xl font-bold tabular-nums text-white">{hermesRewards.progress.verifiedCompletedTasks}</p>
              </div>
              <div className="rounded-lg border border-white/10 bg-black/20 p-3">
                <p className="text-[10px] text-slate-400">{ar ? 'نقاط PFOs المكتسبة' : 'PFOs awarded'}</p>
                <p className="mt-1 text-xl font-bold tabular-nums text-white">{hermesRewards.progress.pfoAwarded}</p>
              </div>
              <div className="rounded-lg border border-white/10 bg-black/20 p-3">
                <p className="text-[10px] text-slate-400">{ar ? 'مكافأة الاشتراك' : 'Subscription reward'}</p>
                <p className="mt-1 text-xl font-bold tabular-nums text-white">{hermesRewards.progress.activeSubscription ? (ar ? 'نشط' : 'Active') : '—'}</p>
              </div>
            </div>
            <div className="mt-3 rounded-lg border border-white/10 bg-black/20 p-3 text-[11px] leading-5 text-slate-300">
              <p>{ar ? 'المعدل المقترح:' : 'Proposed rate:'} <strong className="text-white">{hermesRewards.policy.pfoPerVerifiedComputeUnit ?? '—'} PFOs</strong> {ar ? 'لكل وحدة حوسبة موثقة' : 'per independently verified compute unit'}</p>
              <p>{ar ? 'الحد اليومي لكل جهاز:' : 'Per-device daily caps:'} <strong className="text-white">{hermesRewards.policy.dailyReceiptLimitPerDevice}</strong> {ar ? 'إيصالاً و' : 'receipts and'} <strong className="text-white">{hermesRewards.policy.dailyComputeUnitLimitPerDevice}</strong> {ar ? 'وحدة حوسبة' : 'compute units'}</p>
              <p>{ar ? 'الاشتراك المجاني:' : 'Free subscription:'} <strong className="text-white">{hermesRewards.policy.verifiedTasksForThreeMonths ?? '—'}</strong> {ar ? 'مهمة موثقة للحصول على' : 'verified tasks for'} <strong className="text-white">{hermesRewards.policy.subscriptionMonths}</strong> {ar ? 'أشهر' : 'months'}</p>
              {hermesRewards.progress.remainingTasksForSubscription !== null && (
                <p>{ar ? 'المتبقي للاشتراك:' : 'Tasks remaining:'} <strong className="text-white">{hermesRewards.progress.remainingTasksForSubscription}</strong></p>
              )}
              {hermesRewards.progress.activeSubscription && (
                <p className="mt-1 text-emerald-200">{ar ? 'ينتهي الاشتراك في:' : 'Subscription expires:'} {formatDate(hermesRewards.progress.activeSubscription.expiresAt, ar)}</p>
              )}
              <p className="mt-2 text-amber-200/80">
                {ar
                  ? 'لا يتم احتساب المهام الجزئية إلا بقدر وحدات الحوسبة التي يعتمدها مصدر إثبات مستقل. لا توجد حالياً مكافآت مصروفة أو جهاز مُسجل.'
                  : 'Partial work is credited only for compute units confirmed by an independent attestor. No rewards have been issued and no device is currently registered.'}
              </p>
            </div>
          </>
        )}
        {accessToken && <div className="mt-4 border-t border-white/10 pt-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div><h4 className="text-xs font-semibold text-white">{ar ? 'أجهزة Hermes المقترنة' : 'Paired Hermes devices'}</h4>
              <p className="mt-1 text-[11px] leading-5 text-slate-400">{ar ? 'الاقتران يثبت امتلاك مفتاح الجهاز. النبضات تقيس الاتصال فقط ولا تمنح PFO أو اشتراكاً.' : 'Pairing proves possession of a device key. Heartbeats report liveness only; they grant no PFOs or subscription.'}</p>
              <p className="mt-2 max-w-2xl text-[11px] leading-5 text-cyan-100/80">{ar ? 'اتصال Hermes بـ MCP العام يعمل دون اقتران. اربط الجهاز فقط لإظهار نبضه في مساحة العمل الخاصة: أنشئ رمزاً صالحاً لمرة واحدة (30 دقيقة)، ثم أدخل الرمز ومفتاح Supabase العام فقط في إعدادات حزمة Hermes داخل SoloHost وأعد تشغيلها. امسح الرمز بعد نجاح الاقتران.' : 'Hermes can use the public MCP tools without pairing. Pair only to show this device heartbeat in your private workbench: create a single-use code (valid for 30 minutes), enter it with the Supabase publishable key only in the Hermes SoloHost settings, restart the app, and clear the code after pairing.'}</p></div>
            <button type="button" onClick={() => void createHermesPairingCode()} disabled={Boolean(busy) || ((hermesRewards?.devices || []).filter(d => d.status === 'active').length >= 3)} className="rounded-lg bg-cyan-700 px-3 py-2 text-[11px] font-semibold text-white disabled:opacity-40">{busy === 'hermes-pair' ? (ar ? 'جارٍ الإنشاء…' : 'Creating…') : (ar ? 'إنشاء رمز اقتران' : 'Create pairing code')}</button>
          </div>
          {hermesPairingCode && <div className="mt-3 rounded-lg border border-cyan-300/20 bg-cyan-950/20 p-3"><p className="text-[11px] text-cyan-100">{ar ? 'رمز لمرة واحدة — لا تشاركه' : 'One-time code — do not share'}</p>
            <input aria-label={ar ? 'رمز اقتران Hermes' : 'Hermes pairing code'} readOnly value={hermesPairingCode.code} className="mt-2 w-full rounded-md border border-white/10 bg-black/30 px-3 py-2 font-mono text-sm text-white" />
            <p className="mt-2 text-[10px] text-slate-400">{ar ? 'ينتهي في' : 'Expires'}: {formatDate(hermesPairingCode.expiresAt, ar)} · {ar ? 'احذف الرمز من SoloHost بعد الاقتران.' : 'Clear the code from SoloHost after pairing.'}</p></div>}
          <div className="mt-3 space-y-2">
            {(hermesRewards?.devices || []).map(device => <div key={device.id} className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-white/10 bg-black/20 p-3">
              <div><p className="text-xs font-medium text-white">{device.device_label}</p><p className="mt-1 text-[10px] text-slate-400">{device.status} · {ar ? 'آخر نبضة' : 'Last heartbeat'}: {formatDate(device.last_seen_at, ar)}</p></div>
              {device.status === 'active' && <button type="button" onClick={() => void revokeHermesDevice(device.id)} disabled={Boolean(busy)} className="rounded-md border border-rose-400/30 px-3 py-1.5 text-[10px] font-semibold text-rose-200 disabled:opacity-40">{busy === 'hermes-revoke:' + device.id ? (ar ? 'جارٍ الإلغاء…' : 'Revoking…') : (ar ? 'إلغاء الربط' : 'Revoke')}</button>}
            </div>)}
            {hermesRewards && (hermesRewards.devices || []).length === 0 && <p className="rounded-lg border border-dashed border-white/10 p-4 text-center text-[11px] text-slate-500">{ar ? 'لا يوجد جهاز Hermes مقترن.' : 'No Hermes device is paired.'}</p>}
            {!hermesRewards && <p className="rounded-lg border border-dashed border-amber-300/20 p-4 text-center text-[11px] text-amber-200/80">{ar ? 'تعذر التحقق من حالة اقتران Hermes. حدّث مساحة العمل قبل اعتبار الجهاز غير مقترن.' : 'Hermes pairing status could not be checked. Refresh the workbench before treating the device as unpaired.'}</p>}
          </div>
        </div>}
      </section>

      <section className="grid grid-cols-1 gap-3 md:grid-cols-3">
        <div className="rounded-xl border border-white/10 bg-[#10111b] p-3">
          <div className="flex items-center gap-2 text-violet-200"><Bot className="h-4 w-4" aria-hidden="true" /><span className="text-xs font-semibold">{copy.myAgents}</span></div>
          <div className="mt-2 text-2xl font-bold tabular-nums text-white">{agents.length}<span className="ml-1 text-xs font-normal text-slate-500">/20</span></div>
        </div>
        <div className="rounded-xl border border-white/10 bg-[#10111b] p-3">
          <div className="flex items-center gap-2 text-sky-200"><Activity className="h-4 w-4" aria-hidden="true" /><span className="text-xs font-semibold">{copy.results}</span></div>
          <div className="mt-2 text-2xl font-bold tabular-nums text-white">{recentRuns.length}</div>
        </div>
        <div className="rounded-xl border border-white/10 bg-[#10111b] p-3">
          <div className="flex items-center gap-2 text-emerald-200"><Vote className="h-4 w-4" aria-hidden="true" /><span className="text-xs font-semibold">{copy.proposals}</span></div>
          <div className="mt-2 text-2xl font-bold tabular-nums text-white">{proposals.length}</div>
        </div>
      </section>

      <AgentActivityFlowGraph runs={recentRuns} agents={agents} locale={locale} />

      <section className="grid grid-cols-1 gap-4 xl:grid-cols-2">
        <div className="rounded-xl border border-white/10 bg-[#10111b] p-4">
          <div className="mb-3 flex items-center gap-2">
            <Sparkles className="h-4 w-4 text-violet-300" aria-hidden="true" />
            <h3 className="font-bold text-white">{copy.newAgent}</h3>
          </div>
          <form onSubmit={createAgent} className="space-y-3">
            <div>
              <label htmlFor="agent-template" className="mb-1 block text-xs text-slate-300">{copy.templates}</label>
              <select id="agent-template" value={templateKey} onChange={(event) => setTemplateKey(event.target.value)} className="w-full rounded-lg border border-white/10 bg-[#090a12] px-3 py-2.5 text-xs text-white" disabled={!accessToken}>
                {templates.map((item) => <option key={item.template_key} value={item.template_key}>{item.name}</option>)}
              </select>
              {selectedTemplate && <p className="mt-1 text-[11px] leading-5 text-slate-400">{selectedTemplate.description} {selectedTemplate.requires_external_credentials ? (ar ? 'يتطلب موصل بيانات خارجيًا.' : 'Requires an external data connector.') : ''}</p>}
            </div>
            <div>
              <label htmlFor="agent-name" className="mb-1 block text-xs text-slate-300">{copy.agentName}</label>
              <input id="agent-name" value={agentName} onChange={(event) => setAgentName(event.target.value)} minLength={2} maxLength={80} required placeholder={ar ? 'مثال: مراقب المخاطر الرقمية' : 'e.g. Digital Risk Watch'} className="w-full rounded-lg border border-white/10 bg-[#090a12] px-3 py-2.5 text-xs text-white placeholder:text-slate-600" disabled={!accessToken} />
            </div>
            <div>
              <label htmlFor="agent-mission" className="mb-1 block text-xs text-slate-300">{copy.mission}</label>
              <textarea id="agent-mission" value={mission} onChange={(event) => setMission(event.target.value)} minLength={5} maxLength={1200} required rows={3} placeholder={ar ? 'حدد الهدف والنطاق وما الذي يجب مراقبته...' : 'Describe the goal, scope, and what should be monitored...'} className="w-full resize-y rounded-lg border border-white/10 bg-[#090a12] px-3 py-2.5 text-xs leading-5 text-white placeholder:text-slate-600" disabled={!accessToken} />
            </div>
            {selectedTemplate && <p className="text-[11px] leading-5 text-amber-200/80">{selectedTemplate.safety_notes}</p>}
            <button type="submit" disabled={!accessToken || busy === 'create-agent' || agents.length >= 20} className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-violet-600 px-3 py-2.5 text-xs font-semibold text-white hover:bg-violet-500 disabled:opacity-40">
              <Plus className="h-4 w-4" aria-hidden="true" />{busy === 'create-agent' ? (ar ? 'جارٍ الحفظ…' : 'Saving…') : copy.create}
            </button>
          </form>
        </div>

        <div className="rounded-xl border border-white/10 bg-[#10111b] p-4">
          <div className="mb-3 flex items-center gap-2">
            <Bot className="h-4 w-4 text-sky-300" aria-hidden="true" />
            <h3 className="font-bold text-white">{copy.myAgents}</h3>
          </div>
          <div className="space-y-2">
            {agents.length === 0 && <p className="rounded-lg border border-dashed border-white/10 p-5 text-center text-xs text-slate-500">{copy.noAgents}</p>}
            {agents.map((agent) => (
              <div key={agent.id} className={'rounded-lg border p-3 ' + (selectedAgentId === agent.id ? 'border-violet-400/40 bg-violet-500/5' : 'border-white/10 bg-[#0b0c14]')}>
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="font-semibold text-white">{agent.name}</p>
                    <p className="mt-1 text-[11px] leading-5 text-slate-400">{agent.mission}</p>
                  </div>
                  <span className="rounded-full bg-slate-700/40 px-2 py-1 text-[10px] text-slate-300">{agent.status}</span>
                </div>
                <div className="mt-3 flex items-center justify-between gap-2">
                  <button type="button" onClick={() => setSelectedAgentId(agent.id)} className="text-[11px] text-violet-200 hover:text-white">{ar ? 'اختيار الوكيل' : 'Select agent'}</button>
                  <button type="button" onClick={() => void runAgent(agent)} disabled={!accessToken || Boolean(busy)} className="inline-flex items-center gap-1.5 rounded-md bg-sky-600/90 px-3 py-2 text-[11px] font-semibold text-white hover:bg-sky-500 disabled:opacity-40">
                    <Play className="h-3.5 w-3.5" aria-hidden="true" />{busy === 'run:' + agent.id ? (ar ? 'جارٍ التحليل…' : 'Analyzing…') : copy.run}
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="rounded-xl border border-white/10 bg-[#10111b] p-4">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2"><Activity className="h-4 w-4 text-sky-300" aria-hidden="true" /><h3 className="font-bold text-white">{copy.results}</h3></div>
          {selectedAgent && <span className="text-[11px] text-slate-400">{selectedAgent.name}</span>}
        </div>
        {!latestResult && <p className="rounded-lg border border-dashed border-white/10 p-5 text-center text-xs text-slate-500">{copy.noResult}</p>}
        {latestResult && (
          <div className="space-y-4">
            <div className="rounded-lg border border-white/10 bg-[#0a0b13] p-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-[11px] text-slate-400">{formatDate(latestResult.observedAt, ar)}</span>
                <span className={'rounded-full px-2.5 py-1 text-[11px] font-semibold ' + (latestResult.status === 'ok' ? 'bg-emerald-500/10 text-emerald-300' : latestResult.status === 'partial' ? 'bg-amber-500/10 text-amber-200' : 'bg-slate-500/15 text-slate-300')}>{statusLabel(latestResult.status, ar)}</span>
              </div>
              <p className="mt-2 text-sm leading-7 text-white">{latestResult.summary}</p>
              <div className="mt-3 flex flex-wrap gap-2 text-[10px] text-slate-400">
                <span className="rounded bg-white/5 px-2 py-1">{ar ? 'سجلات تمت مراجعتها' : 'Records reviewed'}: {latestResult.coverage?.recordsReviewed ?? 0}</span>
                <span className="rounded bg-white/5 px-2 py-1">{ar ? 'التنفيذ' : 'Execution'}: {ar ? 'محاكاة فقط' : 'Simulation only'}</span>
                <span className="rounded bg-white/5 px-2 py-1">{ar ? 'إجراءات خارجية' : 'External actions'}: 0</span>
              </div>
            </div>
            <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
              <div className="rounded-lg border border-white/10 p-3">
                <h4 className="mb-2 text-xs font-semibold text-white">{copy.recommendations}</h4>
                <ul className="space-y-2 text-xs leading-6 text-slate-300">{(latestResult.recommendations || []).map((item, index) => <li key={index} className="flex gap-2"><span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-violet-300" />{item}</li>)}</ul>
              </div>
              <div className="rounded-lg border border-white/10 p-3">
                <h4 className="mb-2 text-xs font-semibold text-white">{copy.coverage}</h4>
                <div className="space-y-2">
                  {(latestResult.coverage?.sources || []).map((source) => (
                    <div key={source.key} className="flex items-start justify-between gap-2 text-[11px]">
                      <div><p className="text-slate-200">{source.name}</p><p className="mt-0.5 text-slate-500">{source.coverageNote}</p></div>
                      <span className="shrink-0 rounded bg-white/5 px-2 py-1 text-slate-300">{source.freshness}</span>
                    </div>
                  ))}
                  {(!latestResult.coverage?.sources || latestResult.coverage.sources.length === 0) && <p className="text-xs text-slate-500">{ar ? 'لا توجد مصادر نشطة متاحة لهذه الوظيفة.' : 'No active sources are available for this function.'}</p>}
                </div>
              </div>
            </div>
            <div>
              <h4 className="mb-2 text-xs font-semibold text-white">{copy.findings}</h4>
              <div className="grid grid-cols-1 gap-2 md:grid-cols-2">
                {(latestResult.findings || []).map((finding, index) => (
                  <article key={index} className="rounded-lg border border-white/10 bg-[#0a0b13] p-3">
                    <p className="font-semibold text-slate-100">{finding.title}</p>
                    <p className="mt-1 text-[11px] leading-5 text-slate-400">{finding.detail}</p>
                    <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
                      <span className="rounded bg-white/5 px-2 py-1 text-[10px] text-amber-200">{finding.evidenceClass}</span>
                      {finding.sourceUrl && <a href={finding.sourceUrl} target="_blank" rel="noopener noreferrer" className="text-[10px] text-sky-300 underline underline-offset-2">{ar ? 'فتح المصدر' : 'Open source'}</a>}
                    </div>
                  </article>
                ))}
                {(!latestResult.findings || latestResult.findings.length === 0) && <p className="rounded-lg border border-dashed border-white/10 p-4 text-xs text-slate-500">{ar ? 'لا توجد ملاحظات مسندة إلى مصادر لهذه الجولة.' : 'No source-attributed findings were available for this run.'}</p>}
              </div>
            </div>
            <div className="rounded-lg border border-amber-400/15 bg-amber-950/10 p-3 text-[11px] leading-5 text-amber-100/80">{(latestResult.limits || []).join(' ')}</div>
          </div>
        )}
      </section>

      <section className="grid grid-cols-1 gap-4 xl:grid-cols-2">
        <div className="rounded-xl border border-white/10 bg-[#10111b] p-4">
          <div className="mb-3 flex items-center gap-2"><Vote className="h-4 w-4 text-emerald-300" aria-hidden="true" /><h3 className="font-bold text-white">{copy.proposals}</h3></div>
          <form onSubmit={createProposal} className="mb-4 space-y-2 rounded-lg border border-white/10 bg-[#0a0b13] p-3">
            <select value={proposalKind} onChange={(event) => setProposalKind(event.target.value)} className="w-full rounded-lg border border-white/10 bg-[#11121b] px-3 py-2 text-xs text-white" disabled={!accessToken}>
              <option value="agent">{ar ? 'وكيل ذكاء اصطناعي' : 'AI agent'}</option>
              <option value="smart_contract">{ar ? 'تصميم عقد ذكي' : 'Smart contract design'}</option>
              <option value="subscription">{ar ? 'خطة اشتراك' : 'Subscription plan'}</option>
            </select>
            <input value={proposalTitle} onChange={(event) => setProposalTitle(event.target.value)} required minLength={3} maxLength={120} placeholder={copy.proposalTitle} className="w-full rounded-lg border border-white/10 bg-[#11121b] px-3 py-2 text-xs text-white placeholder:text-slate-600" disabled={!accessToken} />
            <textarea value={proposalSummary} onChange={(event) => setProposalSummary(event.target.value)} required minLength={10} maxLength={2000} rows={3} placeholder={copy.proposalSummary} className="w-full rounded-lg border border-white/10 bg-[#11121b] px-3 py-2 text-xs leading-5 text-white placeholder:text-slate-600" disabled={!accessToken} />
            <button type="submit" disabled={!accessToken || busy === 'proposal'} className="w-full rounded-lg border border-emerald-400/30 bg-emerald-500/10 px-3 py-2 text-xs font-semibold text-emerald-200 hover:bg-emerald-500/20 disabled:opacity-40">{busy === 'proposal' ? (ar ? 'جارٍ الإرسال…' : 'Submitting…') : copy.submitProposal}</button>
          </form>
          <div className="space-y-2">
            {proposals.map((proposal) => (
              <article key={proposal.id} className="rounded-lg border border-white/10 bg-[#0a0b13] p-3">
                <div className="flex flex-wrap items-start justify-between gap-2"><p className="font-semibold text-white">{proposal.title}</p><span className="rounded bg-white/5 px-2 py-1 text-[10px] text-slate-300">{proposal.status}</span></div>
                <p className="mt-1 text-[11px] leading-5 text-slate-400">{proposal.summary}</p>
                <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-[10px] text-slate-400">
                  <span>{ar ? 'مع' : 'For'} {proposal.votesFor} · {ar ? 'ضد' : 'Against'} {proposal.votesAgainst}</span>
                  <span>{proposal.execution_state === 'not_executed' ? (ar ? 'لم يُنفّذ' : 'Not executed') : proposal.execution_state}</span>
                </div>
                <div className="mt-2 flex gap-2">
                  <button type="button" onClick={() => void vote(proposal, 'for')} disabled={!accessToken || Boolean(proposal.myVote) || Boolean(busy)} className="rounded-md border border-emerald-400/20 px-3 py-1.5 text-[11px] text-emerald-200 hover:bg-emerald-500/10 disabled:opacity-40">{proposal.myVote === 'for' ? copy.alreadyVoted : copy.voteFor}</button>
                  <button type="button" onClick={() => void vote(proposal, 'against')} disabled={!accessToken || Boolean(proposal.myVote) || Boolean(busy)} className="rounded-md border border-rose-400/20 px-3 py-1.5 text-[11px] text-rose-200 hover:bg-rose-500/10 disabled:opacity-40">{proposal.myVote === 'against' ? copy.alreadyVoted : copy.voteAgainst}</button>
                </div>
              </article>
            ))}
            {proposals.length === 0 && <p className="text-xs text-slate-500">{ar ? 'لا توجد مقترحات محفوظة بعد.' : 'No saved proposals yet.'}</p>}
          </div>
        </div>

        <div className="rounded-xl border border-white/10 bg-[#10111b] p-4">
          <div className="mb-3 flex items-center gap-2"><WalletCards className="h-4 w-4 text-amber-200" aria-hidden="true" /><h3 className="font-bold text-white">{copy.subscriptions}</h3></div>
          <form onSubmit={saveSubscriptionPreview} className="space-y-3 rounded-lg border border-white/10 bg-[#0a0b13] p-3">
            <div>
              <label className="mb-1 block text-xs text-slate-300">{copy.plan}</label>
              <select value={planKey} onChange={(event) => setPlanKey(event.target.value)} className="w-full rounded-lg border border-white/10 bg-[#11121b] px-3 py-2 text-xs text-white" disabled={!accessToken}>
                {PLAN_OPTIONS.map((item) => <option key={item.key} value={item.key}>{ar ? item.ar : item.en}</option>)}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs text-slate-300">{copy.serviceId}</label>
              <input value={serviceId} onChange={(event) => setServiceId(event.target.value)} maxLength={160} placeholder="service_id" className="w-full rounded-lg border border-white/10 bg-[#11121b] px-3 py-2 text-xs text-white placeholder:text-slate-600" disabled={!accessToken} />
            </div>
            <div>
              <label className="mb-1 block text-xs text-slate-300">{copy.periods}</label>
              <input type="number" min={1} max={180} value={periods} onChange={(event) => setPeriods(Math.min(180, Math.max(1, Number(event.target.value) || 1)))} className="w-full rounded-lg border border-white/10 bg-[#11121b] px-3 py-2 text-xs text-white" disabled={!accessToken} />
            </div>
            <p className="text-[11px] leading-5 text-amber-100/80">{copy.noCharge}</p>
            <button type="submit" disabled={!accessToken || busy === 'subscription'} className="w-full rounded-lg border border-amber-300/20 bg-amber-400/10 px-3 py-2 text-xs font-semibold text-amber-100 hover:bg-amber-400/15 disabled:opacity-40">{busy === 'subscription' ? (ar ? 'جارٍ الحفظ…' : 'Saving…') : copy.previewSave}</button>
          </form>
          <div className="mt-4">
            <h4 className="mb-2 text-xs font-semibold text-white">{copy.previews}</h4>
            <div className="space-y-2">
              {subscriptionPreviews.map((preview) => (
                <div key={preview.id} className="flex items-start justify-between gap-2 rounded-lg border border-white/10 bg-[#0a0b13] p-3 text-[11px]">
                  <div><p className="font-semibold text-slate-200">{PLAN_OPTIONS.find((plan) => plan.key === preview.plan_key)?.[ar ? 'ar' : 'en'] || preview.plan_key}</p><p className="mt-1 text-slate-500">{preview.pi_service_id || (ar ? 'لا يوجد Service ID' : 'No Service ID')} · {preview.periods}</p></div>
                  <span className="rounded bg-amber-500/10 px-2 py-1 text-amber-200">{ar ? 'معاينة' : 'Preview'}</span>
                </div>
              ))}
              {subscriptionPreviews.length === 0 && <p className="text-xs text-slate-500">{ar ? 'لا توجد معاينات محفوظة.' : 'No saved previews yet.'}</p>}
            </div>
          </div>
        </div>
      </section>

      <section className="rounded-xl border border-amber-300/20 bg-amber-950/10 p-4">
        <h3 className="font-bold text-amber-100">{ar ? 'اشتراكات ومدفوعات Pi معطّلة في إصدار Mainnet' : 'Pi subscriptions and payments are disabled in this Mainnet release'}</h3>
        <p className="mt-2 text-[11px] leading-5 text-amber-50/75">
          {ar
            ? 'هذا الإصدار يقتصر على التحقق من هوية Pi وعمليات القراءة والتحليل. لا يطلب نطاق payments، ولا ينشئ اشتراكات أو يوقّع معاملات أو يخصم Pi أو يمنح استحقاقات مدفوعة.'
            : 'This release is limited to Pi identity verification and read-only analysis. It never requests the payments scope, creates subscriptions, signs transactions, charges Pi, or grants paid entitlements.'}
        </p>
      </section>

      <section className="rounded-xl border border-emerald-400/15 bg-emerald-950/10 p-4">
        <div className="mb-2 flex items-center gap-2"><ShieldCheck className="h-4 w-4 text-emerald-300" aria-hidden="true" /><h3 className="text-xs font-bold text-emerald-100">{copy.safety}</h3></div>
        <ul className="space-y-2 text-[11px] leading-5 text-emerald-50/80">
          <li>{copy.noAuto}</li>
          <li>{copy.noAttack}</li>
          <li>{copy.marketUnavailable}</li>
          <li>{copy.noCode}</li>
        </ul>
        <div className="mt-3 flex flex-wrap gap-2 text-[10px] text-slate-400">
          <span className="rounded bg-white/5 px-2 py-1">{ar ? 'لا توقيع' : 'No signing'}</span>
          <span className="rounded bg-white/5 px-2 py-1">{ar ? 'لا تحويلات' : 'No transfers'}</span>
          <span className="rounded bg-white/5 px-2 py-1">{ar ? 'لا Mainnet' : 'No Mainnet'}</span>
          <span className="rounded bg-white/5 px-2 py-1">{ar ? 'تصويت غير ملزم' : 'Non-binding voting'}</span>
        </div>
      </section>
    </div>
  );
}
