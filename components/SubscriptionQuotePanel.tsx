'use client';

import { useState } from 'react';
import { Calculator, Info } from 'lucide-react';

type NetworkFee = {
  status: 'available' | 'unavailable';
  estimatePerPaymentPi?: string | null;
  totalNetworkFeePi?: string | null;
  totalUserOutlayPi?: string | null;
  estimateBasis?: string;
  paymentViablePerPeriod?: boolean | null;
  horizonEstimateExceedsAmount?: boolean;
  note?: string;
};

type Quote = {
  periods: number;
  perPeriod: { amountPi: string; platformFeePi: string; netAmountPi: string; feeRatePercent: string };
  totalAmountPi: string;
  totalPlatformFeePi: string;
  totalNetAmountPi: string;
  billingEnabled: false;
  mainnetSubscriptionContractAvailable: false;
};

export default function SubscriptionQuotePanel() {
  const [pricePi, setPricePi] = useState('0.1');
  const [periods, setPeriods] = useState('3');
  const [quote, setQuote] = useState<Quote | null>(null);
  const [networkFee, setNetworkFee] = useState<NetworkFee | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function calculate() {
    setBusy(true);
    setError('');
    setQuote(null);
    setNetworkFee(null);
    try {
      const response = await fetch('/api/subscriptions/quote', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ pricePi, periods }),
        cache: 'no-store',
      });
      const payload = await response.json();
      if (!response.ok || payload.ok !== true) {
        throw new Error(typeof payload.error === 'string' ? payload.error : 'Could not calculate the preview.');
      }
      setQuote(payload.quote as Quote);
      setNetworkFee(payload.networkFee as NetworkFee);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Could not calculate the preview.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <section
      id="subscription-quote-preview"
      aria-labelledby="subscription-quote-title"
      className="mx-4 my-4 rounded-xl border border-violet-400/20 bg-[#0B1120] p-4 shadow-lg shadow-black/20 md:mx-6 md:p-5"
    >
      <div className="mb-4 flex items-start gap-3">
        <div className="rounded-lg border border-violet-300/20 bg-violet-400/10 p-2 text-violet-200">
          <Calculator className="h-5 w-5" aria-hidden="true" />
        </div>
        <div>
          <h2 id="subscription-quote-title" className="text-base font-bold text-white sm:text-lg">
            Subscription fee estimator
          </h2>
          <p className="mt-1 max-w-3xl text-xs leading-relaxed text-slate-400">
            Estimate a hypothetical platform service fee for each cycle and across a chosen number of cycles. This is not a contract payout calculation.
          </p>
        </div>
      </div>

      <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto] sm:items-end">
        <label className="block">
          <span className="mb-1.5 block text-xs font-medium text-slate-300">Price per period (Pi)</span>
          <input
            type="text"
            inputMode="decimal"
            autoComplete="off"
            value={pricePi}
            onChange={(event) => { setPricePi(event.target.value); setQuote(null); setNetworkFee(null); }}
            className="w-full rounded-lg border border-slate-700 bg-[#070B14] px-3 py-2.5 font-mono text-sm text-white outline-none focus:border-violet-400 focus:ring-2 focus:ring-violet-400/20"
          />
        </label>
        <label className="block">
          <span className="mb-1.5 block text-xs font-medium text-slate-300">Illustrative billing periods (1–120)</span>
          <input
            type="number"
            min="1"
            max="120"
            step="1"
            value={periods}
            onChange={(event) => { setPeriods(event.target.value); setQuote(null); setNetworkFee(null); }}
            className="w-full rounded-lg border border-slate-700 bg-[#070B14] px-3 py-2.5 font-mono text-sm text-white outline-none focus:border-violet-400 focus:ring-2 focus:ring-violet-400/20"
          />
        </label>
        <button
          type="button"
          onClick={() => void calculate()}
          disabled={busy}
          className="rounded-lg border border-violet-300/30 bg-violet-400/10 px-4 py-2.5 text-sm font-semibold text-violet-100 transition hover:bg-violet-400/20 disabled:cursor-not-allowed disabled:opacity-60"
        >
          {busy ? 'Calculating…' : 'Calculate estimate'}
        </button>
      </div>

      {error && <p role="alert" className="mt-3 rounded-lg border border-rose-400/30 bg-rose-950/20 p-3 text-xs text-rose-200">{error}</p>}

      {quote && (
        <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {[
            ['Per-period price', quote.perPeriod.amountPi + ' Pi'],
            ['Platform fee / period', quote.perPeriod.platformFeePi + ' Pi'],
            ['Total across periods', quote.totalAmountPi + ' Pi'],
            ['Total platform fee', quote.totalPlatformFeePi + ' Pi'],
          ].map(([label, value]) => (
            <div key={label} className="rounded-lg border border-white/10 bg-white/[0.03] p-3">
              <p className="text-[10px] text-slate-400">{label}</p>
              <p className="mt-1 font-mono text-base font-semibold text-white">{value}</p>
            </div>
          ))}
          <div className="rounded-lg border border-emerald-300/20 bg-emerald-300/[0.04] p-3 sm:col-span-2">
            <p className="text-[10px] text-slate-400">Illustrative amount after a hypothetical platform fee</p>
            <p className="mt-1 font-mono text-lg font-semibold text-emerald-200">{quote.totalNetAmountPi} Pi</p>
          </div>
        </div>
      )}

      {networkFee?.status === 'available' && (
        <div className="mt-4 grid gap-3 rounded-lg border border-sky-300/20 bg-sky-300/[0.04] p-3 sm:grid-cols-3">
          <div>
            <p className="text-[10px] text-slate-400">Estimated network fee / payment</p>
            <p className="mt-1 font-mono text-sm font-semibold text-sky-100">{networkFee.estimatePerPaymentPi} Pi</p>
          </div>
          <div>
            <p className="text-[10px] text-slate-400">Estimated network fees across periods</p>
            <p className="mt-1 font-mono text-sm font-semibold text-sky-100">{networkFee.totalNetworkFeePi} Pi</p>
          </div>
          <div>
            <p className="text-[10px] text-slate-400">Estimated total user outlay</p>
            <p className="mt-1 font-mono text-sm font-semibold text-white">{networkFee.totalUserOutlayPi} Pi</p>
          </div>
          <p className="text-[10px] leading-relaxed text-slate-400 sm:col-span-3">
            Horizon {networkFee.estimateBasis ?? 'fee'} estimate only, assuming one operation per monthly payment. It excludes Soroban resource and storage costs; a real contract quote requires simulation.
          </p>
          {networkFee.horizonEstimateExceedsAmount === true && (
            <p role="alert" className="text-xs font-semibold text-rose-200 sm:col-span-3">
              Even the Horizon fee estimate is equal to or greater than the monthly payment. This amount is not viable; actual contract costs may be higher.
            </p>
          )}
        </div>
      )}
      {networkFee?.status === 'unavailable' && (
        <p role="status" className="mt-3 rounded-lg border border-amber-300/20 bg-amber-300/[0.05] p-3 text-xs text-amber-100">
          Live Pi Mainnet network-fee data is unavailable. The platform-fee preview is not a complete payment-cost estimate.
        </p>
      )}

      <div className="mt-4 flex items-start gap-2 rounded-lg border border-amber-300/15 bg-amber-300/[0.05] p-3 text-[11px] leading-relaxed text-amber-100/80">
        <Info className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
        <p>
          Preview only. Pi Mainnet recurring subscriptions are not enabled because Pi has not published the replacement Mainnet subscription contract and production guide. No wallet approval, payment, allowance, renewal, or entitlement is created. The reviewed subscription contract drafts do not establish a platform-fee split; this net figure is illustrative only. Pi network fees are estimated separately when Horizon is available; they are protocol-controlled and may change.
        </p>
      </div>
    </section>
  );
}
