'use client';

import { useCallback, useEffect, useMemo, useState, useSyncExternalStore } from 'react';
import { CheckCircle2, Copy, Gift, RefreshCw, ShieldCheck, Users } from 'lucide-react';
import GatewayNavigation from '@/components/GatewayNavigation';
import ReleaseNotice72h from '@/components/ReleaseNotice72h';
import { getServerLocaleSnapshot, getStoredLocaleSnapshot, subscribeToLocale } from '@/lib/i18n';

type Reward = {
  milestone: number;
  qualifiedReferrals: number;
  rewardDays: number;
  grantedAt: string;
  subscriptionExpiresAt: string;
};
type Dashboard = {
  authenticated?: boolean;
  enrolled?: boolean;
  referralCode?: string;
  qualifiedReferrals?: number;
  progressInCurrentMilestone?: number;
  remainingToNextReward?: number;
  milestonesGranted?: number;
  freeDaysAwarded?: number;
  rewards?: Reward[];
  error?: string;
};

const COPY = {
  en: {
    title: 'Referral rewards', subtitle: 'Invite five new verified Pi users and earn 30 days of Premium access.',
    refresh: 'Refresh', loading: 'Loading referral status…', share: 'Your personal invite link',
    copy: 'Copy invite link', copied: 'Copied', code: 'Referral code', qualified: 'Qualified referrals',
    reward: 'Next free month', progress: 'Progress toward the next reward',
    remaining: 'more verified users needed', earned: 'Free days earned', months: 'Months awarded',
    history: 'Reward history', empty: 'No referral rewards yet. Your first reward is granted when five eligible users join through your link.',
    signIn: 'Sign in with Pi using the floating sign-in control, then reopen this page.',
    unavailable: 'Referral data is temporarily unavailable. Please refresh.',
    rulesTitle: 'How the campaign works', rule1: 'A referral qualifies when a distinct Pi UID not already present in the app\'s pre-launch records completes verified sign-in through your invite link.',
    rule2: 'Every five qualified UIDs grant the inviter 30 consecutive days of Premium. Each additional group of five earns another 30 days.',
    rule3: 'Self-referrals, repeat UIDs, and accounts already enrolled before the campaign are not counted. The first referral code used is final.',
    rule4: 'This is an app-access reward only. It is not Pi, PFO, a token, a wallet credit, or a cash payout.',
    awarded: 'Granted', expires: 'Premium expiry after award', days: '30 days',
  },
  ar: {
    title: 'مكافآت الإحالة', subtitle: 'ادعُ خمسة مستخدمين جدد موثقي الهوية على Pi واحصل على 30 يومًا من العضوية المميزة.',
    refresh: 'تحديث', loading: 'جارٍ تحميل حالة الإحالات…', share: 'رابط الدعوة الخاص بك',
    copy: 'نسخ رابط الدعوة', copied: 'تم النسخ', code: 'رمز الإحالة', qualified: 'الإحالات المؤهلة',
    reward: 'المكافأة التالية', progress: 'التقدم نحو الشهر المجاني',
    remaining: 'مستخدمون موثقون متبقون', earned: 'الأيام المجانية المكتسبة', months: 'الأشهر الممنوحة',
    history: 'سجل المكافآت', empty: 'لا توجد مكافآت بعد. تُمنح المكافأة الأولى عند انضمام خمسة مستخدمين مؤهلين عبر رابطك.',
    signIn: 'سجّل الدخول باستخدام Pi من زر تسجيل الدخول العائم، ثم أعد فتح هذه الصفحة.',
    unavailable: 'بيانات الإحالة غير متاحة مؤقتًا. حدّث الصفحة.',
    rulesTitle: 'آلية الحملة', rule1: 'تُحتسب الإحالة عندما يُكمل معرّف Pi مختلف وغير موجود في سجلات التطبيق السابقة تسجيل دخول موثق عبر رابط دعوتك.',
    rule2: 'كل خمسة معرّفات مؤهلة تمنح صاحب الدعوة 30 يومًا متتاليًا من العضوية المميزة. وكل مجموعة إضافية من خمسة تمنح 30 يومًا أخرى.',
    rule3: 'لا تُحتسب إحالة الذات أو المعرّفات المكررة أو الحسابات المسجلة قبل بدء الحملة. أول رمز إحالة يُستخدم هو المعتمد.',
    rule4: 'هذه مكافأة وصول إلى التطبيق فقط؛ وليست Pi أو PFO أو رمزًا رقميًا أو رصيد محفظة أو دفعة نقدية.',
    awarded: 'تاريخ المنح', expires: 'انتهاء العضوية بعد المنح', days: '30 يومًا',
  },
};

function date(value: string, locale: string) {
  const parsed = new Date(value);
  return Number.isFinite(parsed.getTime())
    ? parsed.toLocaleDateString(locale, { year: 'numeric', month: 'short', day: 'numeric' })
    : '—';
}

export default function ReferralRewardsPage() {
  const locale = useSyncExternalStore(subscribeToLocale, getStoredLocaleSnapshot, getServerLocaleSnapshot);
  const ar = locale === 'ar';
  const c = ar ? COPY.ar : COPY.en;
  const dateLocale = ar ? 'ar-JO' : 'en-GB';
  const [data, setData] = useState<Dashboard | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [copied, setCopied] = useState(false);

  const refresh = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const response = await fetch('/api/pi/referrals', { cache: 'no-store', credentials: 'same-origin' });
      const payload = await response.json() as Dashboard;
      if (!response.ok) throw new Error(response.status === 401 ? 'signed_out' : 'unavailable');
      setData(payload);
    } catch (cause) {
      setError(cause instanceof Error && cause.message === 'signed_out' ? 'signed_out' : c.unavailable);
      setData(null);
    } finally {
      setLoading(false);
    }
  }, [c.unavailable]);

  useEffect(() => {
    const kickoff = window.setTimeout(() => { void refresh(); }, 0);
    return () => window.clearTimeout(kickoff);
  }, [refresh]);

  const inviteUrl = useMemo(() => {
    if (!data?.referralCode || typeof window === 'undefined') return '';
    return `${window.location.origin}/?ref=${encodeURIComponent(data.referralCode)}`;
  }, [data?.referralCode]);

  async function copyInvite() {
    if (!inviteUrl) return;
    try {
      await navigator.clipboard.writeText(inviteUrl);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      setError(c.unavailable);
    }
  }

  const count = Number(data?.qualifiedReferrals ?? 0);
  const progress = Math.max(0, Math.min(5, Number(data?.progressInCurrentMilestone ?? count % 5)));
  const remaining = Number(data?.remainingToNextReward ?? (5 - progress));

  return (
    <main className="min-h-screen bg-[#07070B] text-white">
      <GatewayNavigation locale={locale} />
      <ReleaseNotice72h locale={locale} />
      <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6 lg:px-8" dir={ar ? 'rtl' : 'ltr'}>
        <header className="mb-7 flex flex-col gap-4 border-b border-white/10 pb-6 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <div className="mb-2 flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.2em] text-cyan-200">
              <Gift className="h-4 w-4" /> Foresight Paths · Pi Mainnet
            </div>
            <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">{c.title}</h1>
            <p className="mt-2 max-w-3xl text-sm leading-6 text-slate-300">{c.subtitle}</p>
          </div>
          <button onClick={() => void refresh()} disabled={loading}
            className="inline-flex min-h-10 items-center gap-2 self-start rounded-xl border border-cyan-300/40 bg-cyan-300/10 px-4 text-sm font-semibold text-cyan-100 disabled:opacity-50">
            <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} /> {loading ? c.loading : c.refresh}
          </button>
        </header>

        {error === 'signed_out' ? (
          <section className="rounded-2xl border border-amber-300/25 bg-amber-300/[0.05] p-6 text-sm text-amber-100">{c.signIn}</section>
        ) : error ? (
          <section role="alert" className="rounded-2xl border border-rose-300/25 bg-rose-300/[0.05] p-6 text-sm text-rose-100">{c.unavailable}</section>
        ) : loading && !data ? (
          <section className="rounded-2xl border border-white/10 bg-white/[0.04] p-6 text-sm text-slate-300">{c.loading}</section>
        ) : data ? (
          <>
            <section className="grid gap-3 sm:grid-cols-3">
              <div className="rounded-2xl border border-white/10 bg-white/[0.04] p-5">
                <div className="flex items-center gap-2 text-xs text-slate-400"><Users className="h-4 w-4 text-cyan-200" /> {c.qualified}</div>
                <div className="mt-3 text-3xl font-semibold tabular-nums">{count}</div>
              </div>
              <div className="rounded-2xl border border-white/10 bg-white/[0.04] p-5">
                <div className="flex items-center gap-2 text-xs text-slate-400"><Gift className="h-4 w-4 text-cyan-200" /> {c.earned}</div>
                <div className="mt-3 text-3xl font-semibold tabular-nums">{Number(data.freeDaysAwarded ?? 0)}</div>
              </div>
              <div className="rounded-2xl border border-white/10 bg-white/[0.04] p-5">
                <div className="flex items-center gap-2 text-xs text-slate-400"><CheckCircle2 className="h-4 w-4 text-cyan-200" /> {c.months}</div>
                <div className="mt-3 text-3xl font-semibold tabular-nums">{Number(data.milestonesGranted ?? 0)}</div>
              </div>
            </section>

            <section className="mt-5 rounded-2xl border border-cyan-300/20 bg-cyan-300/[0.045] p-5 sm:p-6">
              <h2 className="text-lg font-semibold">{c.share}</h2>
              <p className="mt-2 break-all rounded-xl border border-white/10 bg-black/20 p-3 font-mono text-xs text-cyan-100">{inviteUrl}</p>
              <div className="mt-3 flex flex-wrap items-center gap-3">
                <button onClick={() => void copyInvite()} className="inline-flex min-h-10 items-center gap-2 rounded-xl bg-cyan-300 px-4 text-sm font-semibold text-slate-950 hover:bg-cyan-200">
                  <Copy className="h-4 w-4" /> {copied ? c.copied : c.copy}
                </button>
                <span className="text-xs text-slate-400">{c.code}: <strong className="font-mono tracking-widest text-white">{data.referralCode}</strong></span>
              </div>
            </section>

            <section className="mt-5 rounded-2xl border border-white/10 bg-white/[0.04] p-5 sm:p-6">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h2 className="text-lg font-semibold">{c.reward}</h2>
                <span className="text-sm font-semibold text-cyan-100">{c.days}</span>
              </div>
              <div className="mt-2 text-sm text-slate-400">{c.progress}: {progress}/5 · {remaining} {c.remaining}</div>
              <div className="mt-4 h-3 overflow-hidden rounded-full bg-white/10">
                <div className="h-full rounded-full bg-cyan-300 transition-all" style={{ width: `${progress * 20}%` }} />
              </div>
            </section>

            <section className="mt-5 rounded-2xl border border-white/10 bg-white/[0.04] p-5 sm:p-6">
              <h2 className="mb-4 text-lg font-semibold">{c.history}</h2>
              {data.rewards?.length ? (
                <div className="space-y-3">
                  {data.rewards.map((reward) => (
                    <article key={reward.milestone} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-white/10 bg-black/20 p-4">
                      <div>
                        <div className="font-semibold">{reward.qualifiedReferrals} {c.qualified} · +{reward.rewardDays} {ar ? 'يوم' : 'days'}</div>
                        <div className="mt-1 text-xs text-slate-400">{c.awarded}: {date(reward.grantedAt, dateLocale)}</div>
                      </div>
                      <div className="text-xs text-slate-400">{c.expires}: {date(reward.subscriptionExpiresAt, dateLocale)}</div>
                    </article>
                  ))}
                </div>
              ) : <p className="text-sm text-slate-400">{c.empty}</p>}
            </section>
          </>
        ) : null}

        <section className="mt-7 rounded-2xl border border-amber-300/20 bg-amber-300/[0.04] p-5 sm:p-6">
          <h2 className="flex items-center gap-2 font-semibold text-amber-100"><ShieldCheck className="h-4 w-4" />{c.rulesTitle}</h2>
          <ol className="mt-3 list-decimal space-y-2 ps-5 text-sm leading-6 text-slate-300">
            <li>{c.rule1}</li><li>{c.rule2}</li><li>{c.rule3}</li><li>{c.rule4}</li>
          </ol>
        </section>
      </div>
    </main>
  );
}
