'use client';

import { useCallback, useEffect, useState } from 'react';
import type { AppLocale } from '@/lib/types';

type Snapshot = {
  id: string;
  analysis_mode: 'risk' | 'scenario';
  model_name: string;
  generated_at: string;
  expires_at: string;
  payload: {
    title?: string;
    summary?: string;
    evidenceAssessment?: {
      confidenceLevel?: string;
    };
  };
};

type ApiResponse = {
  ok?: boolean;
  snapshots?: Snapshot[];
};

type PanelState = 'loading' | 'ready' | 'signed_out' | 'subscription_required' | 'unavailable';

const COPY: Record<AppLocale, {
  heading: string;
  description: string;
  loading: string;
  empty: string;
  signIn: string;
  subscription: string;
  unavailable: string;
  refresh: string;
  risk: string;
  scenario: string;
  confidence: string;
  expires: string;
}> = {
  en: {
    heading: 'Private Pro analysis history',
    description: 'Your recent AI risk assessments and scenario snapshots. Records expire after 30 days.',
    loading: 'Loading your private history…',
    empty: 'No saved Pro analyses yet. Completed AI analyses will appear here.',
    signIn: 'Sign in with Pi Browser to view your private history.',
    subscription: 'An active Pro subscription is required to view saved analysis history.',
    unavailable: 'Private analysis history is temporarily unavailable. Try again shortly.',
    refresh: 'Refresh history',
    risk: 'Risk assessment',
    scenario: 'Scenario snapshot',
    confidence: 'Model confidence',
    expires: 'Expires'
  },
  ar: {
    heading: 'سجل تحليلات Pro الخاص',
    description: 'تقييمات المخاطر والسيناريوهات الأخيرة. تنتهي صلاحية السجلات بعد 30 يومًا.',
    loading: 'جارٍ تحميل سجلك الخاص…',
    empty: 'لا توجد تحليلات Pro محفوظة بعد. ستظهر هنا التحليلات المكتملة.',
    signIn: 'سجّل الدخول عبر Pi Browser لعرض سجلك الخاص.',
    subscription: 'يلزم اشتراك Pro نشط لعرض سجل التحليلات المحفوظ.',
    unavailable: 'سجل التحليلات الخاص غير متاح مؤقتًا. حاول التحديث لاحقًا.',
    refresh: 'تحديث السجل',
    risk: 'تقييم مخاطر',
    scenario: 'لقطة سيناريو',
    confidence: 'ثقة النموذج',
    expires: 'ينتهي'
  },
  fr: {
    heading: 'Historique privé des analyses Pro',
    description: 'Vos évaluations de risques et scénarios récents. Les entrées expirent après 30 jours.',
    loading: 'Chargement de votre historique privé…',
    empty: 'Aucune analyse Pro enregistrée. Les analyses terminées apparaîtront ici.',
    signIn: 'Connectez-vous avec Pi Browser pour consulter votre historique privé.',
    subscription: 'Un abonnement Pro actif est nécessaire pour consulter l’historique.',
    unavailable: 'L’historique privé est temporairement indisponible. Réessayez.',
    refresh: 'Actualiser l’historique',
    risk: 'Évaluation des risques',
    scenario: 'Instantané de scénario',
    confidence: 'Confiance du modèle',
    expires: 'Expire'
  },
  id: {
    heading: 'Riwayat analisis Pro pribadi',
    description: 'Penilaian risiko AI dan snapshot skenario terbaru. Catatan kedaluwarsa setelah 30 hari.',
    loading: 'Memuat riwayat pribadi Anda…',
    empty: 'Belum ada analisis Pro tersimpan. Hasil analisis yang selesai akan muncul di sini.',
    signIn: 'Masuk dengan Pi Browser untuk melihat riwayat pribadi.',
    subscription: 'Langganan Pro aktif diperlukan untuk melihat riwayat analisis.',
    unavailable: 'Riwayat analisis pribadi sementara tidak tersedia. Coba lagi.',
    refresh: 'Segarkan riwayat',
    risk: 'Penilaian risiko',
    scenario: 'Snapshot skenario',
    confidence: 'Keyakinan model',
    expires: 'Kedaluwarsa'
  },
  vi: {
    heading: 'Lịch sử phân tích Pro riêng tư',
    description: 'Đánh giá rủi ro AI và bản chụp kịch bản gần đây. Bản ghi hết hạn sau 30 ngày.',
    loading: 'Đang tải lịch sử riêng tư…',
    empty: 'Chưa có phân tích Pro nào được lưu. Kết quả đã hoàn tất sẽ xuất hiện ở đây.',
    signIn: 'Đăng nhập bằng Pi Browser để xem lịch sử riêng tư.',
    subscription: 'Cần có gói Pro đang hoạt động để xem lịch sử phân tích đã lưu.',
    unavailable: 'Lịch sử phân tích riêng tư tạm thời không khả dụng. Hãy thử lại.',
    refresh: 'Làm mới lịch sử',
    risk: 'Đánh giá rủi ro',
    scenario: 'Ảnh chụp kịch bản',
    confidence: 'Độ tin cậy mô hình',
    expires: 'Hết hạn'
  }
};

const DATE_LOCALE: Record<AppLocale, string> = {
  en: 'en-US',
  ar: 'ar',
  fr: 'fr-FR',
  id: 'id-ID',
  vi: 'vi-VN'
};

async function fetchPrivateHistory(): Promise<{
  state: Exclude<PanelState, 'loading'>;
  snapshots: Snapshot[];
}> {
  try {
    const response = await fetch('/api/pi/analysis-history?limit=20', {
      credentials: 'same-origin',
      cache: 'no-store',
      headers: { Accept: 'application/json' }
    });
    if (response.status === 401) return { state: 'signed_out', snapshots: [] };
    if (response.status === 402) return { state: 'subscription_required', snapshots: [] };
    const payload = await response.json().catch(() => null) as ApiResponse | null;
    if (!response.ok || payload?.ok !== true || !Array.isArray(payload.snapshots)) {
      throw new Error('PRIVATE_HISTORY_UNAVAILABLE');
    }
    return { state: 'ready', snapshots: payload.snapshots };
  } catch {
    return { state: 'unavailable', snapshots: [] };
  }
}

export default function AnalysisHistoryPanel({ locale }: { locale: AppLocale }) {
  const copy = COPY[locale];
  const [state, setState] = useState<PanelState>('loading');
  const [snapshots, setSnapshots] = useState<Snapshot[]>([]);

  const refresh = useCallback(async () => {
    setState('loading');
    const result = await fetchPrivateHistory();
    setSnapshots(result.snapshots);
    setState(result.state);
  }, []);

  useEffect(() => {
    let cancelled = false;
    const loadInitialHistory = async () => {
      const result = await fetchPrivateHistory();
      if (cancelled) return;
      setSnapshots(result.snapshots);
      setState(result.state);
    };
    const onHistoryUpdated = () => { void refresh(); };
    void loadInitialHistory();
    window.addEventListener('foresight:analysis-history-updated', onHistoryUpdated);
    return () => {
      cancelled = true;
      window.removeEventListener('foresight:analysis-history-updated', onHistoryUpdated);
    };
  }, [refresh]);

  const statusText = state === 'loading' ? copy.loading
    : state === 'signed_out' ? copy.signIn
      : state === 'subscription_required' ? copy.subscription
        : state === 'unavailable' ? copy.unavailable
          : copy.empty;

  return (
    <section
      className="mx-4 my-4 rounded-xl border border-violet-300/15 bg-[#0B1120] p-4 md:mx-6 md:p-5"
      aria-labelledby="private-analysis-history-heading"
      dir={locale === 'ar' ? 'rtl' : 'ltr'}
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 id="private-analysis-history-heading" className="text-sm font-bold text-violet-100">{copy.heading}</h2>
          <p className="mt-1 max-w-2xl text-xs leading-5 text-slate-400">{copy.description}</p>
        </div>
        <button
          type="button"
          onClick={() => void refresh()}
          disabled={state === 'loading'}
          className="rounded-lg border border-white/15 px-3 py-2 text-xs font-semibold text-slate-200 hover:bg-white/5 disabled:cursor-not-allowed disabled:opacity-50"
        >
          {copy.refresh}
        </button>
      </div>

      {state !== 'ready' || snapshots.length === 0 ? (
        <p role="status" className="mt-4 rounded-lg border border-white/10 bg-white/[0.025] p-3 text-xs text-slate-300">
          {statusText}
        </p>
      ) : (
        <div className="mt-4 grid gap-3 md:grid-cols-2">
          {snapshots.map((snapshot) => (
            <article key={snapshot.id} className="min-w-0 rounded-lg border border-white/10 bg-[#090D17] p-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="rounded-md border border-violet-300/20 bg-violet-300/[0.06] px-2 py-1 text-[10px] font-semibold text-violet-100">
                  {snapshot.analysis_mode === 'scenario' ? copy.scenario : copy.risk}
                </span>
                <span className="text-[10px] text-slate-500">
                  {new Date(snapshot.generated_at).toLocaleString(DATE_LOCALE[locale])}
                </span>
              </div>
              <h3 className="mt-3 text-sm font-semibold text-white">{snapshot.payload?.title || 'Pro analysis'}</h3>
              {snapshot.payload?.summary && (
                <p className="mt-2 line-clamp-4 text-xs leading-5 text-slate-300">{snapshot.payload.summary}</p>
              )}
              <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-[10px] text-slate-500">
                {snapshot.payload?.evidenceAssessment?.confidenceLevel && (
                  <span>{copy.confidence}: {snapshot.payload.evidenceAssessment.confidenceLevel}</span>
                )}
                <span>{copy.expires}: {new Date(snapshot.expires_at).toLocaleDateString(DATE_LOCALE[locale])}</span>
              </div>
            </article>
          ))}
        </div>
      )}
    </section>
  );
}
