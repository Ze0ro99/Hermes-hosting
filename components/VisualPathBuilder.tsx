'use client';

import { useCallback, useMemo, useSyncExternalStore } from 'react';
import type { Dispatch, SetStateAction } from 'react';
import { ArrowDown, ArrowUp, Download, Plus, Trash2, Workflow } from 'lucide-react';
import type { AppLocale } from '@/lib/types';

type PathStepKind = 'source' | 'verify' | 'classify' | 'assess' | 'respond';
type PathStep = { id: string; kind: PathStepKind; title: string; detail: string };

const COPY: Record<AppLocale, {
  title: string; subtitle: string; draftOnly: string; add: string; export: string;
  empty: string; maxNodes: string; titleLabel: string; detailLabel: string;
  up: string; down: string; remove: string; saved: string;
  kinds: Record<PathStepKind, string>;
  defaults: Array<{ kind: PathStepKind; title: string; detail: string }>;
}> = {
  en: {
    title: 'Visual path builder',
    subtitle: 'Arrange a reviewable analysis path from source intake to defensive response.',
    draftOnly: 'Draft editor only. Saving is local to this browser; it does not execute agents, publish contracts, send transactions, or trigger external actions.',
    add: 'Add step', export: 'Export JSON', empty: 'No steps yet. Add a step to start a path.',
    maxNodes: 'Maximum 12 steps per local draft.', titleLabel: 'Step title',
    detailLabel: 'Instructions / acceptance criteria', up: 'Move up', down: 'Move down',
    remove: 'Remove step', saved: 'Draft saved on this device',
    kinds: { source: 'Source intake', verify: 'Cross-check evidence', classify: 'Classify confidence', assess: 'Assess risk', respond: 'Defensive response' },
    defaults: [
      { kind: 'source', title: 'Collect public signals', detail: 'Record source, URL, published time, observed time, and original location metadata.' },
      { kind: 'verify', title: 'Cross-check independent sources', detail: 'Compare source-backed observations. Do not treat repeated copies as independent corroboration.' },
      { kind: 'classify', title: 'Label evidence quality', detail: 'Assign Documented, Plausible, Disputed, Speculative, or Symbolic and explain uncertainty.' },
      { kind: 'assess', title: 'Evaluate scenarios and impact', detail: 'Separate observed facts from model assumptions. Do not present heuristic scores as calibrated probabilities.' },
      { kind: 'respond', title: 'Prepare a defensive action plan', detail: 'Recommend reversible, human-approved safeguards. No offensive actions or automatic execution.' },
    ],
  },
  ar: {
    title: 'محرر المسارات البصري',
    subtitle: 'رتّب مسار تحليل قابل للمراجعة من جمع المصادر حتى الاستجابة الدفاعية.',
    draftOnly: 'محرر مسودات فقط. تُحفظ المسودة على هذا المتصفح؛ ولا يشغّل وكلاء أو ينشر عقوداً أو يرسل معاملات أو ينفّذ إجراءات خارجية.',
    add: 'إضافة خطوة', export: 'تصدير JSON', empty: 'لا توجد خطوات بعد. أضف خطوة لبدء المسار.',
    maxNodes: 'الحد الأقصى 12 خطوة لكل مسودة محلية.', titleLabel: 'عنوان الخطوة',
    detailLabel: 'التعليمات / معايير القبول', up: 'نقل للأعلى', down: 'نقل للأسفل',
    remove: 'حذف الخطوة', saved: 'حُفظت المسودة على هذا الجهاز',
    kinds: { source: 'جمع المصادر', verify: 'التحقق المتقاطع', classify: 'تصنيف الثقة', assess: 'تقييم المخاطر', respond: 'استجابة دفاعية' },
    defaults: [
      { kind: 'source', title: 'جمع الإشارات العامة', detail: 'سجّل المصدر والرابط ووقت النشر ووقت الرصد وبيانات الموقع الأصلية.' },
      { kind: 'verify', title: 'مقارنة مصادر مستقلة', detail: 'قارن الملاحظات المدعومة بالمصادر، ولا تعتبر النسخ المتكررة تأكيداً مستقلاً.' },
      { kind: 'classify', title: 'تصنيف جودة الأدلة', detail: 'حدّد موثق أو معقول أو متنازع عليه أو تخميني أو رمزي، واشرح مواطن عدم اليقين.' },
      { kind: 'assess', title: 'تقييم السيناريوهات والأثر', detail: 'افصل الوقائع المرصودة عن افتراضات النموذج، ولا تعرض الدرجات الاستدلالية كاحتمالات معايرة.' },
      { kind: 'respond', title: 'إعداد خطة استجابة دفاعية', detail: 'اقترح ضمانات قابلة للتراجع وبموافقة بشرية. لا إجراءات هجومية أو تنفيذ تلقائي.' },
    ],
  },
  fr: {
    title: 'Éditeur visuel de parcours',
    subtitle: 'Organisez un parcours d’analyse vérifiable, de la collecte des sources à la réponse défensive.',
    draftOnly: 'Éditeur de brouillon uniquement. Le brouillon reste dans ce navigateur ; aucune exécution d’agent, publication de contrat, transaction ou action externe.',
    add: 'Ajouter une étape', export: 'Exporter JSON', empty: 'Aucune étape. Ajoutez-en une pour commencer.',
    maxNodes: 'Maximum de 12 étapes par brouillon local.', titleLabel: 'Titre de l’étape',
    detailLabel: 'Instructions / critères d’acceptation', up: 'Monter', down: 'Descendre',
    remove: 'Supprimer', saved: 'Brouillon enregistré sur cet appareil',
    kinds: { source: 'Collecte des sources', verify: 'Vérification croisée', classify: 'Classement des preuves', assess: 'Évaluation des risques', respond: 'Réponse défensive' },
    defaults: [
      { kind: 'source', title: 'Collecter les signaux publics', detail: 'Consigner la source, l’URL, les dates de publication et d’observation, et les métadonnées de lieu.' },
      { kind: 'verify', title: 'Comparer des sources indépendantes', detail: 'Comparer les observations sourcées ; des copies répétées ne constituent pas une corroboration indépendante.' },
      { kind: 'classify', title: 'Qualifier les éléments', detail: 'Attribuer Documenté, Plausible, Contesté, Spéculatif ou Symbolique et expliciter l’incertitude.' },
      { kind: 'assess', title: 'Évaluer scénarios et impacts', detail: 'Séparer les faits observés des hypothèses du modèle ; ne pas présenter un score heuristique comme une probabilité calibrée.' },
      { kind: 'respond', title: 'Préparer une réponse défensive', detail: 'Proposer des mesures réversibles approuvées par un humain. Aucune action offensive ou automatique.' },
    ],
  },
  id: {
    title: 'Penyusun jalur visual',
    subtitle: 'Susun alur analisis yang dapat ditinjau dari pengumpulan sumber hingga respons defensif.',
    draftOnly: 'Hanya editor draf. Draf disimpan di browser ini; tidak menjalankan agen, menerbitkan kontrak, mengirim transaksi, atau memicu tindakan eksternal.',
    add: 'Tambah langkah', export: 'Ekspor JSON', empty: 'Belum ada langkah. Tambahkan langkah untuk memulai.',
    maxNodes: 'Maksimal 12 langkah per draf lokal.', titleLabel: 'Judul langkah',
    detailLabel: 'Instruksi / kriteria penerimaan', up: 'Pindah ke atas', down: 'Pindah ke bawah',
    remove: 'Hapus langkah', saved: 'Draf tersimpan di perangkat ini',
    kinds: { source: 'Pengumpulan sumber', verify: 'Pemeriksaan silang', classify: 'Klasifikasi bukti', assess: 'Penilaian risiko', respond: 'Respons defensif' },
    defaults: [
      { kind: 'source', title: 'Kumpulkan sinyal publik', detail: 'Catat sumber, URL, waktu publikasi, waktu observasi, dan metadata lokasi asli.' },
      { kind: 'verify', title: 'Bandingkan sumber independen', detail: 'Bandingkan observasi bersumber; salinan berulang bukan konfirmasi independen.' },
      { kind: 'classify', title: 'Klasifikasikan kualitas bukti', detail: 'Tetapkan Documented, Plausible, Disputed, Speculative, atau Symbolic dan jelaskan ketidakpastian.' },
      { kind: 'assess', title: 'Nilai skenario dan dampak', detail: 'Pisahkan fakta yang diamati dari asumsi model; jangan menyajikan skor heuristik sebagai probabilitas terkalibrasi.' },
      { kind: 'respond', title: 'Siapkan rencana defensif', detail: 'Usulkan perlindungan yang dapat dibatalkan dan disetujui manusia. Tanpa tindakan ofensif atau otomatis.' },
    ],
  },
  vi: {
    title: 'Trình tạo lộ trình trực quan',
    subtitle: 'Sắp xếp quy trình phân tích có thể kiểm tra từ thu thập nguồn đến phản ứng phòng thủ.',
    draftOnly: 'Chỉ là trình chỉnh sửa bản nháp. Bản nháp lưu trong trình duyệt này; không chạy tác nhân, phát hành hợp đồng, gửi giao dịch hoặc kích hoạt hành động bên ngoài.',
    add: 'Thêm bước', export: 'Xuất JSON', empty: 'Chưa có bước nào. Hãy thêm một bước để bắt đầu.',
    maxNodes: 'Tối đa 12 bước cho mỗi bản nháp cục bộ.', titleLabel: 'Tiêu đề bước',
    detailLabel: 'Hướng dẫn / tiêu chí chấp nhận', up: 'Di chuyển lên', down: 'Di chuyển xuống',
    remove: 'Xóa bước', saved: 'Bản nháp đã lưu trên thiết bị này',
    kinds: { source: 'Thu thập nguồn', verify: 'Đối chiếu bằng chứng', classify: 'Phân loại độ tin cậy', assess: 'Đánh giá rủi ro', respond: 'Phản ứng phòng thủ' },
    defaults: [
      { kind: 'source', title: 'Thu thập tín hiệu công khai', detail: 'Ghi nguồn, URL, thời gian xuất bản, thời gian quan sát và siêu dữ liệu vị trí gốc.' },
      { kind: 'verify', title: 'Đối chiếu các nguồn độc lập', detail: 'So sánh quan sát có nguồn; các bản sao lặp lại không phải xác nhận độc lập.' },
      { kind: 'classify', title: 'Phân loại chất lượng bằng chứng', detail: 'Gán Documented, Plausible, Disputed, Speculative hoặc Symbolic và giải thích điểm chưa chắc chắn.' },
      { kind: 'assess', title: 'Đánh giá kịch bản và tác động', detail: 'Tách dữ kiện quan sát khỏi giả định của mô hình; không trình bày điểm heuristic như xác suất đã hiệu chuẩn.' },
      { kind: 'respond', title: 'Chuẩn bị kế hoạch phòng thủ', detail: 'Đề xuất biện pháp có thể đảo ngược và được con người phê duyệt. Không có hành động tấn công hoặc tự động.' },
    ],
  },
};

const KINDS: PathStepKind[] = ['source', 'verify', 'classify', 'assess', 'respond'];
const STORAGE_PREFIX = 'foresight-path-builder:v1:';

function makeId(): string {
  return typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
    ? crypto.randomUUID()
    : 'step-' + String(Date.now()) + '-' + Math.random().toString(36).slice(2, 10);
}

function makeDefaultSteps(locale: AppLocale): PathStep[] {
  return COPY[locale].defaults.map((step, index) => ({ ...step, id: 'default-' + String(index + 1) }));
}

function isValidSteps(value: unknown): value is PathStep[] {
  if (!Array.isArray(value) || value.length > 12) return false;
  const validKinds = new Set(KINDS);
  return value.every((item) =>
    item && typeof item === 'object' &&
    typeof item.id === 'string' && item.id.length <= 100 &&
    validKinds.has((item as PathStep).kind) &&
    typeof (item as PathStep).title === 'string' && (item as PathStep).title.length <= 120 &&
    typeof (item as PathStep).detail === 'string' && (item as PathStep).detail.length <= 1000
  );
}

const DRAFT_EVENT = 'foresight-path-draft-change';
const DRAFT_CACHE = new Map<string, string>();
const DRAFT_SUBSCRIBERS = new Map<string, Set<() => void>>();

function getDraftSnapshot(key: string): string | null {
  try {
    if (typeof window !== 'undefined') {
      const value = window.localStorage.getItem(key);
      if (value !== null) {
        DRAFT_CACHE.set(key, value);
        return value;
      }
    }
  } catch {
    // Use the in-memory draft cache when browser storage is blocked.
  }
  return DRAFT_CACHE.get(key) ?? null;
}

function subscribeToDraft(key: string, listener: () => void): () => void {
  const listeners = DRAFT_SUBSCRIBERS.get(key) ?? new Set<() => void>();
  listeners.add(listener);
  DRAFT_SUBSCRIBERS.set(key, listeners);

  const onStorage = (event: StorageEvent) => {
    if (event.key === key || event.key === null) listener();
  };
  if (typeof window !== 'undefined') window.addEventListener('storage', onStorage);

  return () => {
    listeners.delete(listener);
    if (listeners.size === 0) DRAFT_SUBSCRIBERS.delete(key);
    if (typeof window !== 'undefined') window.removeEventListener('storage', onStorage);
  };
}

function saveDraft(key: string, steps: PathStep[]): void {
  const serialized = JSON.stringify(steps);
  DRAFT_CACHE.set(key, serialized);
  try {
    if (typeof window !== 'undefined') window.localStorage.setItem(key, serialized);
  } catch {
    // Keep the in-memory draft available if browser storage is disabled or full.
  }
  DRAFT_SUBSCRIBERS.get(key)?.forEach((listener) => listener());
}

function getServerDraftSnapshot(): null {
  return null;
}

export default function VisualPathBuilder({ locale }: { locale: AppLocale }) {
  const copy = COPY[locale];
  const storageKey = STORAGE_PREFIX + locale;
  const subscribe = useCallback((listener: () => void) => subscribeToDraft(storageKey, listener), [storageKey]);
  const getSnapshot = useCallback(() => getDraftSnapshot(storageKey), [storageKey]);
  const serialized = useSyncExternalStore(subscribe, getSnapshot, getServerDraftSnapshot);
  const steps = useMemo<PathStep[]>(() => {
    if (!serialized) return makeDefaultSteps(locale);
    try {
      const parsed: unknown = JSON.parse(serialized);
      return isValidSteps(parsed) ? parsed : makeDefaultSteps(locale);
    } catch {
      return makeDefaultSteps(locale);
    }
  }, [serialized, locale]);

  const setSteps: Dispatch<SetStateAction<PathStep[]>> = useCallback((action) => {
    const next = typeof action === 'function'
      ? (action as (current: PathStep[]) => PathStep[])(steps)
      : action;
    if (isValidSteps(next)) saveDraft(storageKey, next);
  }, [steps, storageKey]);

  function updateStep(id: string, patch: Partial<Pick<PathStep, 'title' | 'detail'>>) {
    setSteps((current) => current.map((step) => step.id === id ? { ...step, ...patch } : step));
  }

  function moveStep(index: number, offset: -1 | 1) {
    setSteps((current) => {
      const target = index + offset;
      if (target < 0 || target >= current.length) return current;
      const next = [...current];
      [next[index], next[target]] = [next[target], next[index]];
      return next;
    });
  }

  function addStep(kind: PathStepKind) {
    if (steps.length >= 12) return;
    setSteps((current) => [...current, {
      id: makeId(), kind, title: copy.kinds[kind], detail: '',
    }]);
  }

  function exportJson() {
    const payload = {
      schemaVersion: 1,
      kind: 'foresight-path-draft',
      createdAt: new Date().toISOString(),
      executionEnabled: false,
      steps: steps.map(({ id, kind, title, detail }, index) => ({
        sequence: index + 1, id, kind, title, detail,
      })),
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = 'foresight-path-draft.json';
    anchor.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  const direction = locale === 'ar' ? 'rtl' : 'ltr';

  return (
    <section dir={direction} aria-labelledby="visual-path-builder-title" className="mb-6 rounded-2xl border border-cyan-300/15 bg-slate-950/70 p-4 shadow-lg shadow-black/10">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-start gap-3">
          <span className="rounded-xl border border-cyan-300/20 bg-cyan-300/10 p-2 text-cyan-200"><Workflow className="h-5 w-5" /></span>
          <div>
            <h2 id="visual-path-builder-title" className="text-base font-semibold text-white">{copy.title}</h2>
            <p className="mt-1 max-w-3xl text-xs leading-5 text-slate-400">{copy.subtitle}</p>
          </div>
        </div>
        <button type="button" onClick={exportJson} className="inline-flex items-center gap-2 rounded-lg border border-white/15 bg-white/[0.04] px-3 py-2 text-xs font-semibold text-slate-200 hover:bg-white/[0.08]">
          <Download className="h-4 w-4" />{copy.export}
        </button>
      </div>

      <p className="mt-3 rounded-lg border border-amber-300/15 bg-amber-300/[0.04] p-3 text-[11px] leading-5 text-amber-100/80">{copy.draftOnly}</p>

      <div className="mt-4 flex flex-wrap items-center gap-2">
        {KINDS.map((kind) => (
          <button key={kind} type="button" onClick={() => addStep(kind)} disabled={steps.length >= 12} className="inline-flex items-center gap-1.5 rounded-lg border border-cyan-300/20 bg-cyan-300/[0.05] px-2.5 py-2 text-[11px] font-medium text-cyan-100 disabled:cursor-not-allowed disabled:opacity-40">
            <Plus className="h-3.5 w-3.5" />{copy.add}: {copy.kinds[kind]}
          </button>
        ))}
      </div>

      <p className="mt-2 text-[10px] text-slate-500">{copy.maxNodes} {serialized !== null ? copy.saved : ''}</p>

      {steps.length === 0 ? (
        <p className="mt-4 rounded-xl border border-dashed border-white/15 p-5 text-center text-xs text-slate-400">{copy.empty}</p>
      ) : (
        <div className="mt-4 grid gap-3 lg:grid-cols-2">
          {steps.map((step, index) => (
            <article key={step.id} className="relative rounded-xl border border-white/10 bg-white/[0.035] p-3">
              <div className="flex items-center justify-between gap-2">
                <div className="flex min-w-0 items-center gap-2">
                  <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-cyan-300/10 text-xs font-bold text-cyan-100">{index + 1}</span>
                  <span className="truncate text-[11px] font-semibold text-cyan-200">{copy.kinds[step.kind]}</span>
                </div>
                <div className="flex shrink-0 items-center gap-1">
                  <button type="button" aria-label={copy.up} title={copy.up} onClick={() => moveStep(index, -1)} disabled={index === 0} className="rounded-md border border-white/10 p-1.5 text-slate-300 disabled:opacity-25"><ArrowUp className="h-3.5 w-3.5" /></button>
                  <button type="button" aria-label={copy.down} title={copy.down} onClick={() => moveStep(index, 1)} disabled={index === steps.length - 1} className="rounded-md border border-white/10 p-1.5 text-slate-300 disabled:opacity-25"><ArrowDown className="h-3.5 w-3.5" /></button>
                  <button type="button" aria-label={copy.remove} title={copy.remove} onClick={() => setSteps((current) => current.filter((item) => item.id !== step.id))} className="rounded-md border border-rose-300/15 p-1.5 text-rose-200/80"><Trash2 className="h-3.5 w-3.5" /></button>
                </div>
              </div>
              <label className="mt-3 block text-[10px] font-medium text-slate-400">
                {copy.titleLabel}
                <input value={step.title} maxLength={120} onChange={(event) => updateStep(step.id, { title: event.target.value })} className="mt-1 w-full rounded-lg border border-white/10 bg-slate-950 px-3 py-2 text-xs text-white outline-none focus:border-cyan-300/40" />
              </label>
              <label className="mt-2 block text-[10px] font-medium text-slate-400">
                {copy.detailLabel}
                <textarea value={step.detail} maxLength={1000} rows={3} onChange={(event) => updateStep(step.id, { detail: event.target.value })} className="mt-1 w-full resize-y rounded-lg border border-white/10 bg-slate-950 px-3 py-2 text-xs leading-5 text-white outline-none focus:border-cyan-300/40" />
              </label>
              {index < steps.length - 1 && <div aria-hidden="true" className="pointer-events-none absolute -bottom-[15px] left-1/2 z-10 h-3 w-px bg-cyan-300/40 lg:hidden" />}
            </article>
          ))}
        </div>
      )}
    </section>
  );
}
