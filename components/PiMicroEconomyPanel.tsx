'use client';

import { useMemo, useState } from 'react';
import type { AppLocale } from '@/lib/types';
import {
  calculateMicroActionQuote,
  calculateRentalSettlement,
  formatIntegerUnits,
} from '@/lib/economy/quote';

const COPY: Record<AppLocale, {
  title: string;
  intro: string;
  previewOnly: string;
  utilityTitle: string;
  utilityCost: string;
  treasury: string;
  ops: string;
  liquidity: string;
  rewards: string;
  development: string;
  rentalTitle: string;
  rentalPrice: string;
  creatorShare: string;
  charged: string;
  burnedPfos: string;
  creatorEarns: string;
  platformFee: string;
  noQuote: string;
  integerHint: string;
  noPayment: string;
}> = {
  en: {
    title: 'Internal micro-economy preview',
    intro: 'Explore the internal whole-unit accounting model for utility actions and creator-rental scenarios.',
    previewOnly: 'Simulation only · no live balances, tokens, payments, transfers, signing, or redemption',
    utilityTitle: 'Utility action quote',
    utilityCost: 'Action cost (PFOs)',
    treasury: 'Illustrative 25% treasury allocation',
    ops: 'Operations subsidy',
    liquidity: 'Locked liquidity',
    rewards: 'Community rewards',
    development: 'Development treasury',
    rentalTitle: 'Creator rental settlement preview',
    rentalPrice: 'Rental price (PFOs)',
    creatorShare: 'Creator share (%)',
    charged: 'Renter debit (PFOs)',
    burnedPfos: 'PFOs marked for internal burn',
    creatorEarns: 'Creator PFO ledger entitlement',
    platformFee: 'Platform fee (PFO)',
    noQuote: 'Enter valid non-negative whole numbers to calculate the preview.',
    integerHint: 'Whole numbers only. PFOs and PFOs are internal accounting units; no Pi equivalence or exchange rate is defined.',
    noPayment: 'This panel does not call Pi.createPayment or change any wallet balance.',
  },
  ar: {
    title: 'معاينة الاقتصاد الداخلي المصغر',
    intro: 'استكشف نموذج المحاسبة الداخلي بوحدات صحيحة للإجراءات الخدمية وتأجير إبداعات المبدعين.',
    previewOnly: 'محاكاة فقط · لا أرصدة فعلية أو رموز أو مدفوعات أو تحويلات أو توقيع أو استرداد',
    utilityTitle: 'عرض تكلفة إجراء خدمي',
    utilityCost: 'تكلفة الإجراء (PFOs)',
    treasury: 'توزيع افتراضي بنسبة 25% على الخزائن',
    ops: 'دعم التشغيل',
    liquidity: 'السيولة المقفلة',
    rewards: 'مكافآت المجتمع',
    development: 'خزينة التطوير',
    rentalTitle: 'معاينة تسوية تأجير المبدع',
    rentalPrice: 'سعر التأجير (PFOs)',
    creatorShare: 'حصة المبدع (%)',
    charged: 'الخصم من المستأجر (PFOs)',
    burnedPfos: 'PFOs المصنفة للحرق الداخلي',
    creatorEarns: 'استحقاق المبدع في سجل PFO',
    platformFee: 'رسوم المنصة (PFO)',
    noQuote: 'أدخل أعداداً صحيحة غير سالبة وصالحة لحساب المعاينة.',
    integerHint: 'أعداد صحيحة فقط. وحدات PFO وPFO محاسبية داخلية؛ لا يوجد لها مكافئ معتمد بوحدة Pi أو سعر صرف.',
    noPayment: 'هذه اللوحة لا تستدعي Pi.createPayment ولا تغيّر أي رصيد في المحفظة.',
  },
  fr: {
    title: 'Aperçu de la micro-économie interne',
    intro: 'Explorez le modèle comptable proposé en unités entières pour les actions utilitaires et les locations de créateurs.',
    previewOnly: 'Simulation uniquement · aucun solde, jeton, paiement, transfert, signature ou échange réel',
    utilityTitle: 'Devis d’action utilitaire',
    utilityCost: 'Coût de l’action (PFOs)',
    treasury: 'Répartition indicative de 25 % par trésorerie',
    ops: 'Subvention opérationnelle',
    liquidity: 'Liquidité verrouillée',
    rewards: 'Récompenses communautaires',
    development: 'Trésorerie de développement',
    rentalTitle: 'Aperçu du règlement de location',
    rentalPrice: 'Prix de location (PFO)',
    creatorShare: 'Part du créateur (%)',
    charged: 'Débit du locataire (PFOs)',
    burnedPfos: 'PFOs marqués pour brûlage interne',
    creatorEarns: 'Droit PFO du créateur au registre',
    platformFee: 'Frais de plateforme (PFO)',
    noQuote: 'Saisissez des entiers non négatifs valides pour calculer l’aperçu.',
    integerHint: 'Entiers uniquement. Les PFO et PFO sont des unités comptables internes, sans équivalence Pi ni taux de change.',
    noPayment: 'Ce panneau n’appelle pas Pi.createPayment et ne modifie aucun solde de portefeuille.',
  },
  id: {
    title: 'Pratinjau ekonomi mikro internal',
    intro: 'Jelajahi model akuntansi unit bilangan bulat yang diusulkan untuk tindakan utilitas dan penyewaan kreator.',
    previewOnly: 'Hanya simulasi · tidak ada saldo, token, pembayaran, transfer, penandatanganan, atau penukaran langsung',
    utilityTitle: 'Kutipan tindakan utilitas',
    utilityCost: 'Biaya tindakan (PFOs)',
    treasury: 'Alokasi kas ilustratif sebesar 25%',
    ops: 'Subsidi operasional',
    liquidity: 'Likuiditas terkunci',
    rewards: 'Hadiah komunitas',
    development: 'Kas pengembangan',
    rentalTitle: 'Pratinjau penyelesaian sewa kreator',
    rentalPrice: 'Harga sewa (PFO)',
    creatorShare: 'Bagian kreator (%)',
    charged: 'Debit penyewa (PFOs)',
    burnedPfos: 'PFOs yang ditandai untuk pembakaran internal',
    creatorEarns: 'Hak PFO kreator pada ledger',
    platformFee: 'Biaya platform (PFO)',
    noQuote: 'Masukkan bilangan bulat non-negatif yang valid untuk menghitung pratinjau.',
    integerHint: 'Bilangan bulat saja. PFO dan PFO adalah unit akuntansi internal tanpa nilai ekuivalen Pi atau kurs.',
    noPayment: 'Panel ini tidak memanggil Pi.createPayment dan tidak mengubah saldo dompet.',
  },
  vi: {
    title: 'Bản xem trước kinh tế vi mô nội bộ',
    intro: 'Khám phá mô hình kế toán đơn vị nguyên được đề xuất cho các hành động tiện ích và cho thuê của nhà sáng tạo.',
    previewOnly: 'Chỉ mô phỏng · không có số dư, token, thanh toán, chuyển khoản, ký hoặc quy đổi trực tiếp',
    utilityTitle: 'Báo giá hành động tiện ích',
    utilityCost: 'Chi phí hành động (PFOs)',
    treasury: 'Phân bổ minh họa 25% cho mỗi quỹ',
    ops: 'Trợ cấp vận hành',
    liquidity: 'Thanh khoản khóa',
    rewards: 'Phần thưởng cộng đồng',
    development: 'Quỹ phát triển',
    rentalTitle: 'Bản xem trước thanh toán thuê của nhà sáng tạo',
    rentalPrice: 'Giá thuê (PFO)',
    creatorShare: 'Tỷ lệ nhà sáng tạo (%)',
    charged: 'Khoản trừ của người thuê (PFOs)',
    burnedPfos: 'PFOs được đánh dấu đốt nội bộ',
    creatorEarns: 'Quyền nhận PFO trong sổ cái của nhà sáng tạo',
    platformFee: 'Phí nền tảng (PFO)',
    noQuote: 'Nhập số nguyên không âm hợp lệ để tính bản xem trước.',
    integerHint: 'Chỉ dùng số nguyên. PFO và PFO là đơn vị kế toán nội bộ, không có quy đổi sang Pi hoặc tỷ giá.',
    noPayment: 'Bảng này không gọi Pi.createPayment và không thay đổi số dư ví.',
  },
};

function parseWholeNumber(value: string): bigint | null {
  if (!/^(0|[1-9][0-9]*)$/.test(value)) return null;
  try {
    return BigInt(value);
  } catch {
    return null;
  }
}

function Amount({ value }: { value: bigint }) {
  return <span className="font-mono tabular-nums">{formatIntegerUnits(value, 0)}</span>;
}

export default function PiMicroEconomyPanel({ locale }: { locale: AppLocale }) {
  const copy = COPY[locale] ?? COPY.en;
  const [actionCost, setActionCost] = useState('101');
  const [rentalPrice, setRentalPrice] = useState('100');
  const [creatorSharePercent, setCreatorSharePercent] = useState('70');

  const actionCostValue = parseWholeNumber(actionCost);
  const rentalPriceValue = parseWholeNumber(rentalPrice);
  const creatorShareValue = parseWholeNumber(creatorSharePercent);

  const actionQuote = useMemo(
    () => actionCostValue === null
      ? null
      : calculateMicroActionQuote('marketplace-utility-action', actionCostValue),
    [actionCostValue],
  );
  const rentalQuote = useMemo(() => {
    if (rentalPriceValue === null || creatorShareValue === null || creatorShareValue > 100n) return null;
    return calculateRentalSettlement(rentalPriceValue, creatorShareValue * 100n);
  }, [rentalPriceValue, creatorShareValue]);

  const treasuryRows = actionQuote ? [
    { label: copy.ops, value: actionQuote.treasury.ops_subsidy_pool },
    { label: copy.liquidity, value: actionQuote.treasury.locked_liquidity_vault },
    { label: copy.rewards, value: actionQuote.treasury.community_rewards_pool },
    { label: copy.development, value: actionQuote.treasury.development_treasury_pool },
  ] : [];

  const rentalTreasuryRows = rentalQuote ? [
    { label: copy.ops, value: rentalQuote.treasury.ops_subsidy_pool },
    { label: copy.liquidity, value: rentalQuote.treasury.locked_liquidity_vault },
    { label: copy.rewards, value: rentalQuote.treasury.community_rewards_pool },
    { label: copy.development, value: rentalQuote.treasury.development_treasury_pool },
  ] : [];

  return (
    <section className="mt-6 rounded-2xl border border-violet-300/20 bg-[#0C0D16] p-4 shadow-xl sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="max-w-3xl">
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-violet-200/80">PFO · PFOs</p>
          <h2 className="mt-2 text-xl font-bold text-white">{copy.title}</h2>
          <p className="mt-2 text-sm leading-6 text-slate-300">{copy.intro}</p>
        </div>
        <span className="rounded-full border border-amber-300/30 bg-amber-300/10 px-3 py-1 text-xs font-semibold text-amber-100">
          {copy.previewOnly}
        </span>
      </div>

      <div className="mt-5 grid gap-4 lg:grid-cols-2">
        <div className="rounded-xl border border-white/10 bg-white/[0.025] p-4">
          <h3 className="text-base font-semibold text-white">{copy.utilityTitle}</h3>
          <label htmlFor="micro-action-cost" className="mt-4 block text-xs font-medium text-slate-300">
            {copy.utilityCost}
          </label>
          <input
            id="micro-action-cost"
            type="number"
            min="0"
            step="1"
            inputMode="numeric"
            value={actionCost}
            onChange={(event) => setActionCost(event.target.value)}
            className="mt-1 min-h-10 w-full rounded-lg border border-white/10 bg-[#080912] px-3 text-sm text-white outline-none focus:border-violet-300/60"
          />
          <p className="mt-1 text-xs text-slate-500">{copy.integerHint}</p>

          {actionQuote ? (
            <>
              <h4 className="mt-4 text-sm font-semibold text-slate-200">{copy.treasury}</h4>
              <dl className="mt-2 space-y-2">
                {treasuryRows.map((row) => (
                  <div key={row.label} className="flex items-center justify-between gap-3 border-b border-white/5 pb-2 text-sm last:border-0">
                    <dt className="text-slate-400">{row.label}</dt>
                    <dd className="text-slate-100"><Amount value={row.value} /></dd>
                  </div>
                ))}
              </dl>
            </>
          ) : (
            <p className="mt-4 text-sm text-amber-200">{copy.noQuote}</p>
          )}
        </div>

        <div className="rounded-xl border border-white/10 bg-white/[0.025] p-4">
          <h3 className="text-base font-semibold text-white">{copy.rentalTitle}</h3>
          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            <div>
              <label htmlFor="micro-rental-price" className="block text-xs font-medium text-slate-300">{copy.rentalPrice}</label>
              <input
                id="micro-rental-price"
                type="number"
                min="0"
                step="1"
                inputMode="numeric"
                value={rentalPrice}
                onChange={(event) => setRentalPrice(event.target.value)}
                className="mt-1 min-h-10 w-full rounded-lg border border-white/10 bg-[#080912] px-3 text-sm text-white outline-none focus:border-violet-300/60"
              />
            </div>
            <div>
              <label htmlFor="micro-creator-share" className="block text-xs font-medium text-slate-300">{copy.creatorShare}</label>
              <input
                id="micro-creator-share"
                type="number"
                min="0"
                max="100"
                step="1"
                inputMode="numeric"
                value={creatorSharePercent}
                onChange={(event) => setCreatorSharePercent(event.target.value)}
                className="mt-1 min-h-10 w-full rounded-lg border border-white/10 bg-[#080912] px-3 text-sm text-white outline-none focus:border-violet-300/60"
              />
            </div>
          </div>

          {rentalQuote ? (
            <>
              <dl className="mt-4 space-y-2">
                {[
                  { label: copy.charged, value: rentalQuote.totalPfosCharged },
                  { label: copy.burnedPfos, value: rentalQuote.pfosBurned },
                  { label: copy.creatorEarns, value: rentalQuote.creatorPfosEntitlement },
                  { label: copy.platformFee, value: rentalQuote.platformFeePfos },
                ].map((row) => (
                  <div key={row.label} className="flex items-center justify-between gap-3 border-b border-white/5 pb-2 text-sm last:border-0">
                    <dt className="text-slate-400">{row.label}</dt>
                    <dd className="text-slate-100"><Amount value={row.value} /></dd>
                  </div>
                ))}
              </dl>
              <h4 className="mt-4 text-sm font-semibold text-slate-200">{copy.treasury}</h4>
              <dl className="mt-2 space-y-2">
                {rentalTreasuryRows.map((row) => (
                  <div key={row.label} className="flex items-center justify-between gap-3 border-b border-white/5 pb-2 text-sm last:border-0">
                    <dt className="text-slate-400">{row.label}</dt>
                    <dd className="text-slate-100"><Amount value={row.value} /></dd>
                  </div>
                ))}
              </dl>
            </>
          ) : (
            <p className="mt-4 text-sm text-amber-200">{copy.noQuote}</p>
          )}
        </div>
      </div>

      <p className="mt-4 border-t border-white/10 pt-4 text-xs leading-5 text-slate-400">{copy.noPayment}</p>
    </section>
  );
}
