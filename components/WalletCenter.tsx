'use client';

import { useCallback, useEffect, useState } from 'react';
import { RefreshCw, ShieldCheck, Wallet } from 'lucide-react';
import type { AppLocale } from '@/lib/types';
import PiMonthlySubscriptionPanel from '@/components/PiMonthlySubscriptionPanel';
import { initializePiSdk } from '@/lib/pi-sdk-client';

type PiWalletAddressAuth = {
  authenticate: (
    scopes: string[],
    onIncompletePaymentFound: (payment: unknown) => void,
  ) => Promise<{ accessToken: string; user?: { uid?: string; username?: string; wallet_address?: string } }>;
};

type WalletData = {
  ok: boolean;
  authenticated?: boolean;
  error?: string;
  wallet?: {
    accountExists: boolean;
    pfosBalance: string;
    approvedRewards: string;
    lockedRewards: string;
    accruedPfo: string;
    updatedAt: string | null;
  };
  membership?: { active: boolean; status: string; source: string | null; planKey: string | null; startedAt: string | null; expiresAt: string | null };
  ledger?: Array<{ actionType: string; pfosDelta: string; approvedRewardsDelta: string; accruedPfoDelta: string; createdAt: string | null }>;
  payments?: Array<{ network: string; planKey: string; amountPi: string | null; completedAt: string | null; expiresAt: string | null }>;
};

const COPY: Record<AppLocale, Record<string, string>> = {
  en: {
    title: 'Foresight Wallet', subtitle: 'Your private app-account balances, internal reward accounting and Pi subscription receipts.',
    refresh: 'Refresh', signedOut: 'Sign in with Pi Browser to view your private wallet account.',
    loading: 'Loading private wallet…', unavailable: 'Wallet data is temporarily unavailable.',
    balance: 'PFO account balance', accrued: 'Accrued PFO credits', redeemable: 'Accrued PFOs', approved: 'Approved rewards', locked: 'Locked accounting credits',
    internal: 'PFO/PFOs amounts are internal application accounting units. They are not Pi, are not on-chain tokens and cannot currently be transferred or withdrawn.',
    custody: 'Foresight does not hold your Pi wallet seed or private keys. Your personal Pi Wallet remains in Pi Browser.',
    noLedger: 'No wallet ledger entries are recorded for this account yet.',
    history: 'Recent wallet accounting', action: 'Entry', amount: 'Change', time: 'Recorded',
    payments: 'Pi subscription receipts', noPayments: 'No completed Pi subscription payments are recorded for this account.',
    premium: 'Premium access', active: 'Active', inactive: 'Not active', expires: 'Expires',
    controls: 'Safety controls', noSigning: 'Wallet signing: disabled', noTransfers: 'Transfers and withdrawals: disabled', noSettlement: 'PFO marketplace settlement: disabled',
    accountNotCreated: 'No internal balance row exists yet; balances below are shown as zero and no account was created by this read.',
    connectPiWallet: 'Connect Pi Wallet address', disconnectPiWallet: 'Hide address', walletAddress: 'Your Pi public address', walletAddressUnavailable: 'Pi did not return a wallet address. Check your Pi Browser wallet setup and try again.', walletAddressError: 'Could not connect the Pi wallet address.', walletAddressConsent: 'This asks Pi Browser for your public wallet address only. The address stays in this page session and is not saved by Foresight.',
  },
  ar: {
    title: 'محفظة Foresight', subtitle: 'أرصدة حساب التطبيق الخاص بك، ودفتر المكافآت الداخلي، وإيصالات اشتراكات Pi.',
    refresh: 'تحديث', signedOut: 'سجّل الدخول عبر Pi Browser لعرض محفظتك الخاصة.',
    loading: 'جارٍ تحميل بيانات المحفظة الخاصة…', unavailable: 'بيانات المحفظة غير متاحة مؤقتاً.',
    balance: 'رصيد حساب PFO', accrued: 'أرصدة PFO المتراكمة', redeemable: 'PFOs المتراكمة', approved: 'المكافآت المعتمدة', locked: 'الأرصدة المحاسبية المقفلة',
    internal: 'قيم PFO/PFOs وحدات محاسبية داخل التطبيق فقط؛ وليست Pi أو رموزاً على السلسلة، ولا يمكن تحويلها أو سحبها حالياً.',
    custody: 'لا تحتفظ Foresight بعبارة استرداد محفظة Pi أو مفاتيحك الخاصة. تبقى محفظتك الشخصية داخل Pi Browser.',
    noLedger: 'لا توجد قيود محفظة مسجلة لهذا الحساب بعد.',
    history: 'أحدث قيود المحفظة', action: 'القيد', amount: 'التغيير', time: 'التاريخ',
    payments: 'إيصالات اشتراكات Pi', noPayments: 'لا توجد مدفوعات اشتراك Pi مكتملة مسجلة لهذا الحساب.',
    premium: 'صلاحية Premium', active: 'نشط', inactive: 'غير نشط', expires: 'ينتهي',
    controls: 'ضوابط الأمان', noSigning: 'توقيع المحفظة: معطّل', noTransfers: 'التحويل والسحب: معطّلان', noSettlement: 'تسوية سوق PFO: معطّلة',
    accountNotCreated: 'لا يوجد صف رصيد داخلي لهذا الحساب حتى الآن؛ تُعرض الأرصدة بصفر ولم تُنشأ محفظة أو بيانات جديدة.',
    connectPiWallet: 'ربط عنوان محفظة Pi', disconnectPiWallet: 'إخفاء العنوان', walletAddress: 'عنوان Pi العام', walletAddressUnavailable: 'لم يُرجع Pi عنوان محفظة. تحقق من إعداد محفظتك في Pi Browser ثم أعد المحاولة.', walletAddressError: 'تعذر ربط عنوان محفظة Pi.', walletAddressConsent: 'يطلب هذا الإجراء عنوان محفظتك العام فقط عبر Pi Browser. يبقى العنوان في جلسة الصفحة ولا تحفظه Foresight.',
  },
  fr: {
    title: 'Portefeuille Foresight', subtitle: 'Soldes privés du compte, comptabilité des récompenses internes et reçus d’abonnement Pi.',
    refresh: 'Actualiser', signedOut: 'Connectez-vous avec Pi Browser pour consulter votre compte privé.',
    loading: 'Chargement du portefeuille privé…', unavailable: 'Les données du portefeuille sont temporairement indisponibles.',
    balance: 'Solde PFO du compte', accrued: 'Crédits PFO cumulés', redeemable: 'PFOs cumulés', approved: 'Récompenses approuvées', locked: 'Crédits comptables bloqués',
    internal: 'Les montants PFO/PFOs sont des unités comptables internes à l’application. Ce ne sont pas des Pi ni des jetons sur chaîne; retraits et transferts restent désactivés.',
    custody: 'Foresight ne conserve pas votre phrase secrète ni vos clés Pi. Votre portefeuille personnel reste dans Pi Browser.',
    noLedger: 'Aucune écriture de portefeuille enregistrée.', history: 'Écritures récentes', action: 'Écriture', amount: 'Variation', time: 'Date',
    payments: 'Reçus d’abonnement Pi', noPayments: 'Aucun paiement d’abonnement Pi terminé n’est enregistré.',
    premium: 'Accès Premium', active: 'Actif', inactive: 'Inactif', expires: 'Expire',
    controls: 'Contrôles de sécurité', noSigning: 'Signature du portefeuille : désactivée', noTransfers: 'Transferts et retraits : désactivés', noSettlement: 'Règlement du marché PFO : désactivé',
    accountNotCreated: 'Aucune ligne de solde interne; les soldes affichés sont nuls et aucune donnée n’a été créée.',
    connectPiWallet: 'Connecter l’adresse Pi', disconnectPiWallet: 'Masquer l’adresse', walletAddress: 'Adresse publique Pi', walletAddressUnavailable: 'Pi n’a pas fourni d’adresse de portefeuille. Vérifiez Pi Browser puis réessayez.', walletAddressError: 'Impossible de connecter l’adresse Pi.', walletAddressConsent: 'Cette action demande uniquement votre adresse publique dans Pi Browser. Elle reste dans cette session et Foresight ne l’enregistre pas.',
  },
  id: {
    title: 'Dompet Foresight', subtitle: 'Saldo akun privat, pencatatan hadiah internal, dan tanda terima langganan Pi.',
    refresh: 'Muat ulang', signedOut: 'Masuk dengan Pi Browser untuk melihat akun dompet privat.',
    loading: 'Memuat dompet privat…', unavailable: 'Data dompet sementara tidak tersedia.',
    balance: 'Saldo akun PFO', accrued: 'Kredit PFO terakumulasi', redeemable: 'Pendapatan PFO tercatat', approved: 'Hadiah disetujui', locked: 'Kredit akuntansi terkunci',
    internal: 'Nilai PFO/PFOs adalah unit akuntansi internal aplikasi. Bukan Pi atau token on-chain; transfer dan penarikan saat ini nonaktif.',
    custody: 'Foresight tidak menyimpan seed atau kunci privat Pi Anda. Dompet Pi pribadi tetap berada di Pi Browser.',
    noLedger: 'Belum ada entri buku besar dompet.', history: 'Riwayat akuntansi terbaru', action: 'Entri', amount: 'Perubahan', time: 'Waktu',
    payments: 'Tanda terima langganan Pi', noPayments: 'Tidak ada pembayaran langganan Pi yang selesai tercatat.',
    premium: 'Akses Premium', active: 'Aktif', inactive: 'Tidak aktif', expires: 'Kedaluwarsa',
    controls: 'Kontrol keamanan', noSigning: 'Penandatanganan dompet: nonaktif', noTransfers: 'Transfer dan penarikan: nonaktif', noSettlement: 'Penyelesaian pasar PFO: nonaktif',
    accountNotCreated: 'Belum ada baris saldo internal; saldo ditampilkan nol dan tidak ada akun baru dibuat.',
    connectPiWallet: 'Hubungkan alamat Pi Wallet', disconnectPiWallet: 'Sembunyikan alamat', walletAddress: 'Alamat publik Pi', walletAddressUnavailable: 'Pi tidak memberikan alamat dompet. Periksa Pi Browser lalu coba lagi.', walletAddressError: 'Alamat Pi Wallet tidak dapat dihubungkan.', walletAddressConsent: 'Tindakan ini hanya meminta alamat publik melalui Pi Browser. Alamat disimpan di sesi halaman ini dan tidak disimpan oleh Foresight.',
  },
  vi: {
    title: 'Ví Foresight', subtitle: 'Số dư tài khoản riêng, sổ thưởng nội bộ và biên nhận đăng ký Pi.',
    refresh: 'Làm mới', signedOut: 'Đăng nhập bằng Pi Browser để xem tài khoản ví riêng.',
    loading: 'Đang tải ví riêng…', unavailable: 'Dữ liệu ví tạm thời không khả dụng.',
    balance: 'Số dư tài khoản PFO', accrued: 'Tín dụng PFO tích lũy', redeemable: 'Thu nhập PFO đã ghi nhận', approved: 'Phần thưởng đã duyệt', locked: 'Tín dụng kế toán bị khóa',
    internal: 'Giá trị PFO/PFOs là đơn vị kế toán nội bộ của ứng dụng. Không phải Pi hoặc token on-chain; chuyển và rút tiền hiện bị tắt.',
    custody: 'Foresight không lưu seed hoặc khóa riêng Pi của bạn. Ví Pi cá nhân vẫn nằm trong Pi Browser.',
    noLedger: 'Chưa có mục sổ cái ví.', history: 'Giao dịch kế toán gần đây', action: 'Mục', amount: 'Thay đổi', time: 'Thời gian',
    payments: 'Biên nhận đăng ký Pi', noPayments: 'Không có khoản thanh toán đăng ký Pi đã hoàn tất nào được ghi nhận.',
    premium: 'Quyền Premium', active: 'Đang hoạt động', inactive: 'Không hoạt động', expires: 'Hết hạn',
    controls: 'Kiểm soát an toàn', noSigning: 'Ký ví: đã tắt', noTransfers: 'Chuyển và rút: đã tắt', noSettlement: 'Thanh toán thị trường PFO: đã tắt',
    accountNotCreated: 'Chưa có dòng số dư nội bộ; số dư hiển thị bằng không và không tạo dữ liệu mới.',
    connectPiWallet: 'Kết nối địa chỉ Pi Wallet', disconnectPiWallet: 'Ẩn địa chỉ', walletAddress: 'Địa chỉ Pi công khai', walletAddressUnavailable: 'Pi không trả về địa chỉ ví. Hãy kiểm tra Pi Browser rồi thử lại.', walletAddressError: 'Không thể kết nối địa chỉ Pi Wallet.', walletAddressConsent: 'Thao tác này chỉ yêu cầu địa chỉ công khai qua Pi Browser. Địa chỉ chỉ tồn tại trong phiên trang và Foresight không lưu lại.',
  },
};

function amount(value: string | undefined) {
  return value && /^-?\d+(?:\.\d+)?$/.test(value) ? value : '0';
}
function date(value: string | null | undefined, locale: AppLocale) {
  if (!value) return '—';
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime()) ? '—' : parsed.toLocaleString(locale === 'ar' ? 'ar' : locale);
}
function delta(rows: Array<{ pfosDelta: string; approvedRewardsDelta: string; accruedPfoDelta: string }>) {
  return rows.map((row) => [row.pfosDelta, row.approvedRewardsDelta, row.accruedPfoDelta].map(amount).filter((v) => v !== '0'));
}

export default function WalletCenter({ locale }: { locale: AppLocale }) {
  const copy = COPY[locale] || COPY.en;
  const [payload, setPayload] = useState<WalletData | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');
  const [piWalletAddress, setPiWalletAddress] = useState('');
  const [walletAddressBusy, setWalletAddressBusy] = useState(false);
  const [walletAddressError, setWalletAddressError] = useState('');

  const refresh = useCallback(async () => {
    setRefreshing(true);
    setError('');
    try {
      const response = await fetch('/api/pi/wallet', {
        credentials: 'same-origin',
        cache: 'no-store',
        headers: { Accept: 'application/json' },
        signal: AbortSignal.timeout(9000),
      });
      const data = await response.json().catch(() => ({})) as WalletData;
      if (response.status === 401) {
        setPayload(null);
        setError('');
        return;
      }
      if (!response.ok || data.ok !== true) throw new Error(data.error || copy.unavailable);
      setPayload(data);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : copy.unavailable);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [copy.unavailable]);

  useEffect(() => {
    const initialRefresh = window.setTimeout(() => { void refresh(); }, 0);
    const onFocus = () => void refresh();
    const onSession = () => void refresh();
    window.addEventListener('focus', onFocus);
    window.addEventListener('foresight:analysis-history-updated', onSession);
    return () => {
      window.clearTimeout(initialRefresh);
      window.removeEventListener('focus', onFocus);
      window.removeEventListener('foresight:analysis-history-updated', onSession);
    };
  }, [refresh]);

  async function connectPiWalletAddress() {
    setWalletAddressBusy(true);
    setWalletAddressError('');
    try {
      if (!window.Pi) throw new Error(copy.walletAddressUnavailable);
      await initializePiSdk();
      const pi = window.Pi as unknown as PiWalletAddressAuth;
      const auth = await pi.authenticate(['username', 'wallet_address'], () => {});
      const address = auth.user?.wallet_address?.trim() || '';
      if (!address || address.length > 128) throw new Error(copy.walletAddressUnavailable);

      const sessionResponse = await fetch('/api/pi/auth', {
        method: 'POST',
        credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ accessToken: auth.accessToken }),
        cache: 'no-store',
      });
      const sessionPayload = await sessionResponse.json().catch(() => ({})) as { authenticated?: boolean };
      if (!sessionResponse.ok || sessionPayload.authenticated !== true) {
        throw new Error(copy.walletAddressError);
      }
      setPiWalletAddress(address);
      window.dispatchEvent(new Event('foresight:analysis-history-updated'));
      await refresh();
    } catch (reason) {
      setWalletAddressError(reason instanceof Error ? reason.message : copy.walletAddressError);
    } finally {
      setWalletAddressBusy(false);
    }
  }

  const wallet = payload?.wallet;
  const ledger = payload?.ledger || [];
  const payments = payload?.payments || [];

  return (
    <main className="mx-auto w-full max-w-[1600px] px-3 py-5 text-white md:px-6">
      <section className="rounded-2xl border border-cyan-300/20 bg-[#0B1120] p-4 md:p-6">
        <header className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex items-start gap-3">
            <span className="rounded-xl border border-cyan-300/20 bg-cyan-300/10 p-3 text-cyan-100"><Wallet className="h-6 w-6" aria-hidden="true" /></span>
            <div>
              <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-cyan-200/70">FORESIGHT · ACCOUNT</p>
              <h1 className="mt-1 text-xl font-bold">{copy.title}</h1>
              <p className="mt-1 max-w-3xl text-sm leading-6 text-slate-300">{copy.subtitle}</p>
            </div>
          </div>
          <button type="button" onClick={() => void refresh()} disabled={refreshing} className="inline-flex items-center gap-2 rounded-lg border border-white/15 px-3 py-2 text-xs font-semibold text-slate-200 disabled:opacity-50">
            <RefreshCw className={'h-3.5 w-3.5 ' + (refreshing ? 'animate-spin' : '')} aria-hidden="true" />{copy.refresh}
          </button>
        </header>

        {loading && <p role="status" className="mt-5 text-sm text-slate-400">{copy.loading}</p>}
        {error && <p role="alert" className="mt-4 rounded-lg border border-amber-300/20 bg-amber-300/5 p-3 text-sm text-amber-100">{error}</p>}

        {!payload && !loading && !error && <p className="mt-5 text-sm text-slate-300">{copy.signedOut}</p>}

        {payload && wallet && (
          <>
            <div className="mt-5 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
              {[
                [copy.balance, amount(wallet.pfosBalance), 'PFOs'],
                [copy.accrued, amount(wallet.accruedPfo), 'PFO'],
                [copy.approved, amount(wallet.approvedRewards), 'PFO'],
                [copy.locked, amount(wallet.lockedRewards), 'PFO'],
              ].map(([label, value, unit]) => (
                <article key={label} className="rounded-xl border border-white/10 bg-black/20 p-3">
                  <p className="text-[10px] leading-5 text-slate-400">{label}</p>
                  <p className="mt-1 text-xl font-bold tabular-nums text-white">{value}</p>
                  <p className="text-[10px] text-cyan-100/70">{unit}</p>
                </article>
              ))}
            </div>

            {!wallet.accountExists && <p className="mt-3 rounded-lg border border-white/10 p-3 text-xs text-slate-400">{copy.accountNotCreated}</p>}
            <p className="mt-3 rounded-lg border border-amber-300/20 bg-amber-300/[0.04] p-3 text-xs leading-6 text-amber-100">{copy.internal}</p>
            <p className="mt-2 rounded-lg border border-white/10 bg-white/[0.025] p-3 text-xs leading-6 text-slate-300"><ShieldCheck className="mr-2 inline h-4 w-4 text-cyan-200" aria-hidden="true" />{copy.custody}</p>
            <article className="mt-3 rounded-xl border border-cyan-300/15 bg-cyan-300/[0.025] p-3">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <p className="text-xs font-semibold text-cyan-100">{copy.walletAddress}</p>
                  <p className="mt-1 text-[10px] leading-5 text-slate-400">{copy.walletAddressConsent}</p>
                </div>
                <button type="button" onClick={() => {
                  if (piWalletAddress) setPiWalletAddress('');
                  else void connectPiWalletAddress();
                }} disabled={walletAddressBusy} className="rounded-lg border border-cyan-300/25 px-3 py-2 text-xs font-semibold text-cyan-100 disabled:opacity-50">
                  {walletAddressBusy ? copy.loading : piWalletAddress ? copy.disconnectPiWallet : copy.connectPiWallet}
                </button>
              </div>
              {piWalletAddress && <p className="mt-3 break-all rounded-lg bg-black/30 p-3 font-mono text-xs text-white">{piWalletAddress}</p>}
              {walletAddressError && <p role="alert" className="mt-2 text-xs text-amber-200">{walletAddressError}</p>}
            </article>

            <div className="mt-4 grid gap-3 md:grid-cols-2">
              <article className="rounded-xl border border-white/10 bg-black/20 p-4">
                <h2 className="text-sm font-semibold">{copy.premium}</h2>
                <p className={'mt-2 text-sm font-semibold ' + (payload.membership?.active ? 'text-emerald-200' : 'text-slate-300')}>{payload.membership?.active ? copy.active : copy.inactive}</p>
                {payload.membership?.expiresAt && <p className="mt-1 text-xs text-slate-400">{copy.expires}: {date(payload.membership.expiresAt, locale)}</p>}
              </article>
              <article className="rounded-xl border border-white/10 bg-black/20 p-4">
                <h2 className="text-sm font-semibold">{copy.controls}</h2>
                <p className="mt-2 text-xs text-amber-100">{copy.noSigning}</p>
                <p className="mt-1 text-xs text-amber-100">{copy.noTransfers}</p>
                <p className="mt-1 text-xs text-amber-100">{copy.noSettlement}</p>
              </article>
            </div>

            <article className="mt-4 rounded-xl border border-white/10 bg-black/20 p-4">
              <h2 className="text-sm font-semibold">{copy.history}</h2>
              {ledger.length === 0 ? <p className="mt-3 text-xs text-slate-400">{copy.noLedger}</p> : (
                <div className="mt-3 space-y-2">
                  {ledger.map((row, index) => {
                    const deltas = delta([row])[0];
                    return <div key={index} className="grid gap-1 rounded-lg border border-white/5 bg-white/[0.02] p-3 sm:grid-cols-[1fr_1.5fr_1fr]">
                      <span className="text-xs font-medium text-slate-200">{row.actionType}</span>
                      <span className="text-xs tabular-nums text-cyan-100">{deltas.length ? deltas.join(' · ') : '0'}</span>
                      <span className="text-[10px] text-slate-500 sm:text-right">{date(row.createdAt, locale)}</span>
                    </div>;
                  })}
                </div>
              )}
            </article>

            <article className="mt-4 rounded-xl border border-white/10 bg-black/20 p-4">
              <h2 className="text-sm font-semibold">{copy.payments}</h2>
              {payments.length === 0 ? <p className="mt-3 text-xs text-slate-400">{copy.noPayments}</p> : (
                <div className="mt-3 space-y-2">
                  {payments.map((payment, index) => (
                    <div key={index} className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-white/5 bg-white/[0.02] p-3">
                      <span className="text-xs text-slate-300">{payment.network} · {payment.planKey}</span>
                      <span className="text-xs font-semibold text-cyan-100">{payment.amountPi ?? '—'} Pi</span>
                      <span className="text-[10px] text-slate-500">{date(payment.completedAt, locale)}</span>
                    </div>
                  ))}
                </div>
              )}
            </article>
          </>
        )}
      </section>

      <PiMonthlySubscriptionPanel locale={locale} />
    </main>
  );
}
