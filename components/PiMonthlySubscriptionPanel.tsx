'use client';

import { useCallback, useEffect, useState } from 'react';
import { initializePiSdk } from '@/lib/pi-sdk-client';
import type { AppLocale } from '@/lib/types';
import { PORTAL_WIDGET_COPY, resolvePortalLocale } from '@/lib/portal-widget-i18n';

type PaymentRecord = {
  identifier?: string;
  transaction?: { txid?: string } | null;
};

type PaymentEntitlement = {
  authenticated?: boolean;
  active?: boolean;
  status?: string;
  source?: string | null;
  expiresAt?: string | null;
  paymentsReady?: boolean;
  features?: string[];
};

type NetworkFeeQuote = {
  status: 'loading' | 'available' | 'unavailable';
  estimatePi?: string;
  totalUserOutlayPi?: string;
  paymentViable?: boolean;
  lastLedger?: string | null;
};

type Props = { locale: AppLocale };

const PLAN_AMOUNT_PI = '0.0001';
const PLAN_AMOUNT = Number(PLAN_AMOUNT_PI);
const PLAN_MEMO = 'Foresight Paths Premium — 30 days';
const PLAN_METADATA = {
  app: 'foresight-paths-mainnet',
  planKey: 'monthly-30d',
  durationDays: 30,
  schemaVersion: 1,
};

const DATE_LOCALE: Record<AppLocale, string> = {
  en: 'en-US',
  ar: 'ar',
  fr: 'fr-FR',
  id: 'id-ID',
  vi: 'vi-VN',
};

export default function PiMonthlySubscriptionPanel({ locale }: Props) {
  const language = resolvePortalLocale(locale);
  const copy = PORTAL_WIDGET_COPY[language].membership;
  const [state, setState] = useState<PaymentEntitlement | null>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [refreshing, setRefreshing] = useState(true);
  const [networkFeeQuote, setNetworkFeeQuote] = useState<NetworkFeeQuote>({ status: 'loading' });

  const loadNetworkFeeQuote = useCallback(async (): Promise<NetworkFeeQuote> => {
    try {
      const response = await fetch('/api/fees/quote', {
        method: 'POST',
        credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ amountPi: PLAN_AMOUNT_PI }),
        cache: 'no-store',
        signal: AbortSignal.timeout(8000),
      });
      const payload = await response.json().catch(() => null) as {
        ok?: boolean;
        networkFee?: {
          status?: string;
          estimatePi?: string | null;
          totalUserOutlayPi?: string | null;
          paymentViable?: boolean;
          lastLedger?: string | null;
        };
      } | null;
      const estimatePi = payload?.networkFee?.estimatePi;
      const totalUserOutlayPi = payload?.networkFee?.totalUserOutlayPi;
      const paymentViable = payload?.networkFee?.paymentViable;
      const validPiAmount = (value: unknown): value is string =>
        typeof value === 'string' && /^(?:0|[1-9]\d*)(?:\.\d{1,7})?$/.test(value);
      if (
        !response.ok ||
        payload?.ok !== true ||
        payload.networkFee?.status !== 'available' ||
        !validPiAmount(estimatePi) ||
        !validPiAmount(totalUserOutlayPi) ||
        typeof paymentViable !== 'boolean'
      ) {
        return { status: 'unavailable' };
      }
      return {
        status: 'available',
        estimatePi,
        totalUserOutlayPi,
        paymentViable,
        lastLedger: typeof payload.networkFee.lastLedger === 'string'
          ? payload.networkFee.lastLedger
          : null,
      };
    } catch {
      return { status: 'unavailable' };
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    void loadNetworkFeeQuote().then((quote) => {
      if (!cancelled) setNetworkFeeQuote(quote);
    });
    return () => { cancelled = true; };
  }, [loadNetworkFeeQuote]);

  const refresh = useCallback(async (): Promise<PaymentEntitlement | null> => {
    void loadNetworkFeeQuote().then(setNetworkFeeQuote);
    setRefreshing(true);
    try {
      const response = await fetch('/api/pi/subscriptions/status', {
        credentials: 'same-origin',
        cache: 'no-store',
      });
      const payload = await response.json().catch(() => ({})) as PaymentEntitlement;
      setState(payload);
      if (response.status === 401 || response.ok) window.dispatchEvent(new Event('foresight:entitlement-updated'));
      if (!response.ok && response.status !== 401) setError(copy.statusUnavailable);
      else setError('');
      return payload;
    } catch {
      setError(copy.connectionUnavailable);
      return null;
    } finally {
      setRefreshing(false);
    }
  }, [copy.connectionUnavailable, copy.statusUnavailable, loadNetworkFeeQuote]);

  useEffect(() => {
    let cancelled = false;
    fetch('/api/pi/subscriptions/status', {
      credentials: 'same-origin',
      cache: 'no-store',
    })
      .then(async (response) => {
        const payload = await response.json().catch(() => ({})) as PaymentEntitlement;
        if (cancelled) return;
        setState(payload);
        if (!response.ok && response.status !== 401) setError(copy.statusUnavailable);
      })
      .catch(() => {
        if (!cancelled) setError(copy.connectionUnavailable);
      })
      .finally(() => {
        if (!cancelled) setRefreshing(false);
      });
    return () => { cancelled = true; };
  }, [copy.connectionUnavailable, copy.statusUnavailable]);

  async function postPayment(path: string, accessToken: string, payload: Record<string, unknown>) {
    const response = await fetch(path, {
      method: 'POST',
      credentials: 'same-origin',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${accessToken}`,
      },
      body: JSON.stringify(payload),
      cache: 'no-store',
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok || data.ok !== true) throw new Error(copy.paymentFailed);
    return data;
  }

  async function completeInterruptedPayment(payment: PaymentRecord, accessToken: string) {
    const paymentId = payment.identifier;
    const txid = payment.transaction?.txid;
    if (!paymentId || !txid) throw new Error(copy.previousIncomplete);
    await postPayment('/api/pi/subscriptions/complete', accessToken, { paymentId, txid });
    setMessage(copy.previousReconciled);
    await refresh();
  }

  async function authenticatePiSession(includePaymentsScope = false): Promise<{ accessToken: string; recoveredIncomplete: boolean }> {
    if (!window.Pi) throw new Error(copy.openPiBrowser);
    await initializePiSdk();

    let incompletePayment: PaymentRecord | null = null;
    let resolveAccessToken: (value: string) => void = () => {};
    const accessTokenReady = new Promise<string>((resolve) => { resolveAccessToken = resolve; });
    let incompletePaymentTask: Promise<void> = Promise.resolve();
    const auth = await window.Pi.authenticate(includePaymentsScope ? ['username', 'payments'] : ['username'], (payment: unknown) => {
      incompletePayment = payment as PaymentRecord;
      incompletePaymentTask = accessTokenReady.then((token) =>
        completeInterruptedPayment(incompletePayment as PaymentRecord, token)
      );
    });
    const accessToken = auth.accessToken;
    if (typeof accessToken !== 'string' || accessToken.length < 20) throw new Error(copy.invalidToken);
    resolveAccessToken(accessToken);

    const sessionResponse = await fetch('/api/pi/auth', {
      method: 'POST',
      credentials: 'same-origin',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ accessToken }),
      cache: 'no-store',
    });
    const sessionPayload = await sessionResponse.json().catch(() => ({})) as { authenticated?: boolean };
    if (!sessionResponse.ok || sessionPayload.authenticated !== true) throw new Error(copy.sessionUnavailable);

    window.dispatchEvent(new Event('foresight:analysis-history-updated'));
    if (incompletePayment) await incompletePaymentTask;
    return { accessToken, recoveredIncomplete: Boolean(incompletePayment) };
  }

  async function signInAndRefresh() {
    setBusy(true);
    setError('');
    setMessage('');
    try {
      await authenticatePiSession(false);
      const current = await refresh();
      if (current?.active === true) {
        setMessage(copy.active);
      } else if (current?.authenticated === true) {
        setMessage(copy.inactive);
      } else {
        throw new Error(copy.statusUnavailable);
      }
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : copy.sessionUnavailable);
    } finally {
      setBusy(false);
      await refresh();
    }
  }

  async function buyMonthlyPass() {
    setBusy(true);
    setError('');
    setMessage('');
    try {
      const renewalRequested = active;
      const { accessToken: authToken, recoveredIncomplete } = await authenticatePiSession(true);
      const current = await refresh();
      if (current?.authenticated !== true || current.status === 'ledger_unavailable') {
        throw new Error(copy.statusUnavailable);
      }
      if (current.paymentsReady !== true) {
        throw new Error(copy.readinessClosed);
      }
      if (current.active === true && (recoveredIncomplete || !renewalRequested)) {
        setMessage(copy.active);
        return;
      }

      await new Promise<void>((resolve, reject) => {
        let finished = false;
        const finish = (fn: () => void) => {
          if (finished) return;
          finished = true;
          fn();
        };
        window.Pi!.createPayment({
          amount: PLAN_AMOUNT,
          memo: PLAN_MEMO,
          metadata: PLAN_METADATA,
        }, {
          onReadyForServerApproval: async (paymentId: string) => {
            try {
              await postPayment('/api/pi/subscriptions/approve', authToken, { paymentId });
              setError('');
              setMessage(copy.approvalPending);
            } catch {
              setError(copy.paymentFailed);
              finish(() => reject(new Error(copy.paymentFailed)));
            }
          },
          onReadyForServerCompletion: async (paymentId: string, txid: string) => {
            try {
              const result = await postPayment('/api/pi/subscriptions/complete', authToken, { paymentId, txid });
              const expiry = result.entitlement?.expiresAt;
              setError('');
              setMessage(
                typeof expiry === 'string'
                  ? copy.paymentConfirmed + ' ' + new Date(expiry).toLocaleString(DATE_LOCALE[language]) + '.'
                  : copy.previousReconciled
              );
              await refresh();
              finish(resolve);
            } catch {
              setError(copy.completionFailed);
              finish(() => reject(new Error(copy.completionFailed)));
            }
          },
          onCancel: () => finish(() => reject(new Error(copy.paymentCancelled))),
          onError: () => finish(() => reject(new Error(copy.paymentFailed))),
        });
      });
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : copy.paymentFailed);
    } finally {
      setBusy(false);
      await refresh();
    }
  }

  const expires = state?.expiresAt ? new Date(state.expiresAt) : null;
  const active = state?.active === true;
  const hermesRewardMembership = active && state?.source === 'hermes_verified_runtime';

  return (
    <section
      className="mx-4 my-4 rounded-xl border border-cyan-300/20 bg-[#0B1120] p-4 shadow-lg shadow-black/20 md:mx-6 md:p-5"
      aria-labelledby="pi-monthly-pass-title"
      dir={language === 'ar' ? 'rtl' : 'ltr'}
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-cyan-200/75">{copy.label}</p>
          <h2 id="pi-monthly-pass-title" className="mt-1 text-lg font-bold text-white">{copy.heading}</h2>
          <p className="mt-1 text-sm text-slate-300">{copy.summary}</p>
        </div>
        <div className="rounded-lg border border-cyan-300/20 bg-cyan-300/[0.06] px-3 py-2 text-end">
          <p className="text-2xl font-bold text-white">
            {hermesRewardMembership
              ? (language === 'ar' ? 'مجاناً' : 'FREE')
              : <>{PLAN_AMOUNT} <span className="text-sm text-cyan-100">Pi</span></>}
          </p>
          {hermesRewardMembership && <p className="text-[10px] text-cyan-100">{language === 'ar' ? 'مكافأة Hermes' : 'Hermes verified-task reward'}</p>}
          <p className="text-[10px] text-slate-400">{copy.period}</p>
        </div>
      </div>

      <div className="mt-4 rounded-lg border border-white/10 bg-white/[0.025] p-3">
        {active ? (
          <div>
            <p className="text-sm font-semibold text-emerald-200">{copy.active}</p>
            {hermesRewardMembership && <p className="mt-1 text-xs text-cyan-100">{language === 'ar' ? 'تم منح هذا الاشتراك مجاناً بعد إكمال مهام Hermes الموثقة.' : 'Earned free through independently verified Hermes tasks.'}</p>}
            <p className="mt-1 text-xs text-slate-300">
              {copy.expires}: {expires?.toLocaleString(DATE_LOCALE[language])}
            </p>
          </div>
        ) : (
          <p className="text-sm text-slate-300">
            {refreshing ? copy.checking : state?.status === 'signed_out' ? copy.signIn : copy.inactive}
          </p>
        )}
        {state?.paymentsReady !== true && (
          <p role="status" className="mt-2 text-xs text-amber-200">{copy.readinessClosed}</p>
        )}
      </div>

      <div className="mt-3 rounded-lg border border-cyan-300/15 bg-cyan-300/[0.035] p-3" aria-live="polite">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <p className="text-xs font-semibold text-cyan-100">{copy.networkFeeLabel}</p>
          <p className="text-sm font-semibold tabular-nums text-white">
            {networkFeeQuote.status === 'loading'
              ? copy.networkFeeLoading
              : networkFeeQuote.status === 'available'
                ? networkFeeQuote.estimatePi + ' Pi'
                : copy.networkFeeUnavailable}
          </p>
        </div>
        <p className="mt-1 text-[10px] leading-relaxed text-slate-400">{copy.networkFeeNote}</p>
        {networkFeeQuote.status === 'available' && networkFeeQuote.totalUserOutlayPi && (
          <div className="mt-2 flex flex-wrap items-baseline justify-between gap-2 border-t border-white/10 pt-2">
            <p className="text-xs font-semibold text-cyan-100">{copy.networkFeeTotalLabel}</p>
            <p className="text-sm font-bold tabular-nums text-white">{networkFeeQuote.totalUserOutlayPi} Pi</p>
          </div>
        )}
        {networkFeeQuote.status === 'available' && networkFeeQuote.paymentViable === false && (
          <p role="status" className="mt-2 rounded-md border border-amber-300/20 bg-amber-300/5 p-2 text-[10px] leading-relaxed text-amber-100">
            {copy.networkFeeWarning}
          </p>
        )}
        {networkFeeQuote.status === 'available' && networkFeeQuote.lastLedger && (
          <p className="mt-1 text-[10px] text-slate-500">Horizon ledger: {networkFeeQuote.lastLedger}</p>
        )}
      </div>

      {message && <p role="status" className="mt-3 text-xs text-emerald-200">{message}</p>}
      {error && <p role="alert" className="mt-3 rounded-lg border border-rose-400/30 bg-rose-950/20 p-3 text-xs text-rose-200">{error}</p>}

      <div className="mt-4 flex flex-wrap items-center gap-3">
        <button
          type="button"
          onClick={() => void (state?.authenticated === true ? buyMonthlyPass() : signInAndRefresh())}
          disabled={busy || refreshing || (state?.authenticated === true && state.paymentsReady !== true)}
          className="rounded-lg bg-violet-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-violet-500 disabled:cursor-not-allowed disabled:opacity-50"
        >
          {busy ? copy.busy : state?.authenticated !== true ? copy.signIn : active ? copy.renew : copy.subscribe}
        </button>
        <button
          type="button"
          onClick={() => void refresh()}
          disabled={refreshing}
          className="rounded-lg border border-white/15 px-3 py-2.5 text-xs font-semibold text-slate-200 hover:bg-white/5 disabled:opacity-50"
        >
          {copy.refresh}
        </button>
        <span className="text-[10px] text-slate-500">{copy.accessRule}</span>
      </div>

      <div className="mt-4 grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
        {copy.featureList.map((feature) => (
          <div key={feature} className="rounded-lg border border-white/10 bg-white/[0.025] p-2.5 text-xs text-slate-200">
            {feature}
          </div>
        ))}
      </div>
    </section>
  );
}
