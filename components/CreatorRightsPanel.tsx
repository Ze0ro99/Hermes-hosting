'use client';

import { useState } from 'react';
import { Fingerprint, LockKeyhole, ShieldCheck, History, ArchiveX } from 'lucide-react';
import type { AppLocale } from '@/lib/types';
import type { CreatorAsset, CreatorAssetPermissionScope, CreatorAuditEvent, OwnedAgent } from './creator-rights-types';

type Props = {
  locale: AppLocale;
  token: string;
  agents: OwnedAgent[];
  assets: CreatorAsset[];
  registryAvailable: boolean;
  registryChecked: boolean;
  busy: string;
  onRegister: (agentId: string) => Promise<void>;
  onWithdraw: (assetId: string) => Promise<void>;
  onPermissionChange: (assetId: string, scope: CreatorAssetPermissionScope, granted: boolean) => Promise<void>;
};

const COPY: Record<AppLocale, {
  title: string;
  description: string;
  selectAgent: string;
  attest: string;
  register: string;
  registered: string;
  noAssets: string;
  noAgents: string;
  fingerprint: string;
  attested: string;
  scopes: Record<CreatorAssetPermissionScope, string>;
  grant: string;
  revoke: string;
  granted: string;
  notGranted: string;
  pending: string;
  success: string;
  error: string;
  disclaimer: string;
  registryUnavailable: string;
  activity: string;
  noActivity: string;
  eventOwnershipAttested: string;
  eventPermissionGranted: string;
  eventPermissionRevoked: string;
  eventOwnershipWithdrawn: string;
  eventOwnershipTransferred: string;
  eventOwnershipDisputed: string;
  reasonSnapshotChanged: string;
  reasonOwnerRequested: string;
  reasonOwnershipWithdrawn: string;
  withdraw: string;
  confirmWithdraw: string;
  cancel: string;
  withdrawWarning: string;
  withdrawn: string;
}> = {
  en: {
    title: 'Creator ownership & permissions',
    description: 'Record your ownership declaration for a saved agent and view its SHA-256 snapshot fingerprint.',
    selectAgent: 'Saved agent',
    attest: 'I confirm I created this agent or have authority to register it on behalf of its rights holder.',
    register: 'Record ownership declaration',
    registered: 'Ownership declaration recorded.',
    noAssets: 'No ownership declarations have been recorded yet.',
    noAgents: 'Create and save an agent before registering its ownership.',
    fingerprint: 'Snapshot fingerprint',
    attested: 'Declared',
    scopes: {
      platform_improvement: 'Allow the Foresight Paths team to use this work for platform improvements',
      ai_training: 'Allow this work to be used for AI model training',
      third_party_rental: 'Allow third-party rental access under a separate reviewed licence',
      commercial_derivative: 'Allow commercial adaptations or derivative works',
      permanent_transfer: 'Allow this saved agent to be permanently sold to another Pi Pioneer inside Foresight Paths. This transfers the app record, not copyright or source code.',
    },
    grant: 'Grant permission',
    revoke: 'Revoke permission',
    granted: 'Granted',
    notGranted: 'Not granted',
    pending: 'Saving…',
    success: 'Permission record updated.',
    error: 'The rights record could not be updated.',
    disclaimer: 'These are explicit, revocable consent records only. Permanent sale transfers the saved-agent record inside this application; it does not transfer copyright or source code. Other permissions remain separate. No Pi payment, on-chain transfer, or PFO/PFOs issuance is implied. A fingerprint and owner declaration are not independent legal proof of authorship.',
    registryUnavailable: 'Ownership controls are currently unavailable; check the private registry migration and backend connectivity. The existing marketplace remains available.',
    activity: 'Ownership activity',
    noActivity: 'No activity has been recorded.',
    eventOwnershipAttested: 'Ownership declaration recorded',
    eventPermissionGranted: 'Permission granted',
    eventPermissionRevoked: 'Permission revoked',
    eventOwnershipWithdrawn: 'Ownership declaration withdrawn',
    eventOwnershipTransferred: 'Saved-agent ownership transferred',
    eventOwnershipDisputed: 'Ownership paused because the saved-agent snapshot changed',
    reasonSnapshotChanged: 'Previous permissions were revoked because the saved agent changed.',
    reasonOwnerRequested: 'Requested by the owner.',
    reasonOwnershipWithdrawn: 'Permissions revoked with ownership withdrawal.',
    withdraw: 'Withdraw declaration',
    confirmWithdraw: 'Confirm withdrawal',
    cancel: 'Cancel',
    withdrawWarning: 'This marks the ownership record as withdrawn and revokes every active permission. The saved agent itself is not deleted.',
    withdrawn: 'Ownership declaration withdrawn; active permissions revoked.',
  },
  ar: {
    title: 'ملكية المبدع وأذونات الاستخدام',
    description: 'وثّق إقرار ملكيتك لوكيل محفوظ واعرض بصمة SHA-256 لنسخة بياناته.',
    selectAgent: 'الوكيل المحفوظ',
    attest: 'أؤكد أنني أنشأت هذا الوكيل أو أملك صلاحية تسجيله نيابةً عن صاحب الحقوق.',
    register: 'تسجيل إقرار الملكية',
    registered: 'تم تسجيل إقرار الملكية.',
    noAssets: 'لم يتم تسجيل أي إقرارات ملكية بعد.',
    noAgents: 'أنشئ وكيلاً واحفظه قبل تسجيل ملكيته.',
    fingerprint: 'بصمة النسخة',
    attested: 'مُقرّ بها',
    scopes: {
      platform_improvement: 'السماح لفريق Foresight Paths باستخدام هذا العمل لتحسين المنصة',
      ai_training: 'السماح باستخدام هذا العمل في تدريب نماذج الذكاء الاصطناعي',
      third_party_rental: 'السماح بتأجير الوصول للغير وفق ترخيص مستقل خاضع للمراجعة',
      commercial_derivative: 'السماح بإنتاج تعديلات أو أعمال مشتقة لأغراض تجارية',
      permanent_transfer: 'السماح ببيع سجل هذا الوكيل نهائياً إلى رائد آخر داخل Foresight Paths. ينقل ذلك سجل التطبيق، وليس حقوق النشر أو الشيفرة المصدرية.',
    },
    grant: 'منح الإذن',
    revoke: 'سحب الإذن',
    granted: 'ممنوح',
    notGranted: 'غير ممنوح',
    pending: 'جارٍ الحفظ…',
    success: 'تم تحديث سجل الإذن.',
    error: 'تعذّر تحديث سجل الحقوق.',
    disclaimer: 'هذه سجلات موافقة صريحة قابلة للسحب. إذن البيع الدائم ينقل سجل الوكيل داخل التطبيق فقط، ولا ينقل حقوق النشر أو الشيفرة المصدرية. تبقى الأذونات الأخرى منفصلة. لا يعني ذلك وجود تحويل Pi أو نقل على السلسلة أو إصدار وحدات PFO/PFOs. البصمة وإقرار المالك لا يشكلان إثباتاً قانونياً مستقلاً للتأليف.',
    registryUnavailable: 'أدوات توثيق الملكية غير متاحة حاليًا؛ تحقّق من ترحيل سجل الحقوق واتصال الخدمة الخلفية. يظل سوق المبدعين الحالي متاحًا.',
    activity: 'سجل نشاط الملكية',
    noActivity: 'لا يوجد نشاط مسجل بعد.',
    eventOwnershipAttested: 'تم تسجيل إقرار الملكية',
    eventPermissionGranted: 'تم منح إذن',
    eventPermissionRevoked: 'تم سحب إذن',
    eventOwnershipWithdrawn: 'تم سحب إقرار الملكية',
    eventOwnershipTransferred: 'تم نقل ملكية سجل الوكيل المحفوظ',
    eventOwnershipDisputed: 'تم تعليق الملكية لأن بيانات الوكيل المحفوظ تغيّرت',
    reasonSnapshotChanged: 'سُحبت الأذونات السابقة لأن بيانات الوكيل المحفوظ تغيّرت.',
    reasonOwnerRequested: 'بناءً على طلب المالك.',
    reasonOwnershipWithdrawn: 'سُحبت الأذونات مع سحب إقرار الملكية.',
    withdraw: 'سحب إقرار الملكية',
    confirmWithdraw: 'تأكيد السحب',
    cancel: 'إلغاء',
    withdrawWarning: 'سيُعلَّم سجل الملكية بأنه مسحوب وستُلغى جميع الأذونات النشطة. لن يتم حذف الوكيل المحفوظ نفسه.',
    withdrawn: 'تم سحب إقرار الملكية وإلغاء الأذونات النشطة.',
  },
  fr: {
    title: 'Propriété du créateur et autorisations',
    description: 'Enregistrez votre déclaration de propriété pour un agent sauvegardé et consultez son empreinte SHA-256.',
    selectAgent: 'Agent enregistré',
    attest: 'Je confirme avoir créé cet agent ou être autorisé à l’enregistrer pour le titulaire des droits.',
    register: 'Enregistrer la déclaration',
    registered: 'Déclaration de propriété enregistrée.',
    noAssets: 'Aucune déclaration de propriété enregistrée.',
    noAgents: 'Créez et enregistrez un agent avant de déclarer sa propriété.',
    fingerprint: 'Empreinte de la version',
    attested: 'Déclarée',
    scopes: {
      platform_improvement: 'Autoriser l’équipe Foresight Paths à utiliser ce travail pour améliorer la plateforme',
      ai_training: 'Autoriser l’utilisation de ce travail pour entraîner des modèles IA',
      third_party_rental: 'Autoriser une location par des tiers sous une licence distincte examinée',
      commercial_derivative: 'Autoriser des adaptations ou œuvres dérivées commerciales',
      permanent_transfer: 'Autoriser la vente définitive de cet agent enregistré à un autre Pioneer dans Foresight Paths. Cela transfère la fiche de l’application, pas les droits d’auteur ni le code source.',
    },
    grant: 'Accorder',
    revoke: 'Révoquer',
    granted: 'Accordée',
    notGranted: 'Non accordée',
    pending: 'Enregistrement…',
    success: 'Autorisation mise à jour.',
    error: 'Impossible de mettre à jour les droits.',
    disclaimer: 'Ces enregistrements constituent uniquement des consentements explicites et révocables. Ils ne transfèrent ni droit d’auteur ni code source, ne publient pas les missions privées et ne déclenchent ni entraînement IA, ni location, ni paiement. Aucun usage par la plateforme ou un tiers n’est activé dans cette version. Une empreinte et une déclaration ne constituent pas une preuve juridique indépendante de paternité.',
    registryUnavailable: 'Les contrôles de propriété sont actuellement indisponibles ; vérifiez la migration du registre privé et la connectivité du service. Le marché existant reste accessible.',
    activity: 'Historique de propriété',
    noActivity: 'Aucune activité enregistrée.',
    eventOwnershipAttested: 'Déclaration de propriété enregistrée',
    eventPermissionGranted: 'Autorisation accordée',
    eventPermissionRevoked: 'Autorisation révoquée',
    eventOwnershipWithdrawn: 'Déclaration de propriété retirée',
    eventOwnershipTransferred: 'Propriété de l’agent enregistré transférée',
    eventOwnershipDisputed: 'Propriété suspendue car l’empreinte de l’agent a changé',
    reasonSnapshotChanged: 'Les autorisations précédentes ont été révoquées car l’agent enregistré a changé.',
    reasonOwnerRequested: 'À la demande du propriétaire.',
    reasonOwnershipWithdrawn: 'Autorisations révoquées avec le retrait de la déclaration.',
    withdraw: 'Retirer la déclaration',
    confirmWithdraw: 'Confirmer le retrait',
    cancel: 'Annuler',
    withdrawWarning: 'Le registre sera marqué comme retiré et toutes les autorisations actives seront révoquées. L’agent enregistré ne sera pas supprimé.',
    withdrawn: 'Déclaration retirée ; autorisations actives révoquées.',
  },
  id: {
    title: 'Kepemilikan kreator & izin',
    description: 'Catat pernyataan kepemilikan untuk agen tersimpan dan lihat sidik jari snapshot SHA-256.',
    selectAgent: 'Agen tersimpan',
    attest: 'Saya mengonfirmasi bahwa saya membuat agen ini atau berwenang mendaftarkannya atas nama pemegang hak.',
    register: 'Catat pernyataan kepemilikan',
    registered: 'Pernyataan kepemilikan tercatat.',
    noAssets: 'Belum ada pernyataan kepemilikan yang tercatat.',
    noAgents: 'Buat dan simpan agen sebelum mendaftarkan kepemilikannya.',
    fingerprint: 'Sidik jari snapshot',
    attested: 'Dinyatakan',
    scopes: {
      platform_improvement: 'Izinkan tim Foresight Paths menggunakan karya ini untuk peningkatan platform',
      ai_training: 'Izinkan karya ini digunakan untuk pelatihan model AI',
      third_party_rental: 'Izinkan akses sewa pihak ketiga berdasarkan lisensi terpisah yang ditinjau',
      commercial_derivative: 'Izinkan adaptasi komersial atau karya turunan',
      permanent_transfer: 'Izinkan agen tersimpan ini dijual permanen kepada Pioneer lain di Foresight Paths. Yang dialihkan adalah catatan aplikasi, bukan hak cipta atau kode sumber.',
    },
    grant: 'Berikan izin',
    revoke: 'Cabut izin',
    granted: 'Diizinkan',
    notGranted: 'Belum diizinkan',
    pending: 'Menyimpan…',
    success: 'Catatan izin diperbarui.',
    error: 'Catatan hak tidak dapat diperbarui.',
    disclaimer: 'Ini hanya catatan persetujuan eksplisit yang dapat dicabut. Catatan ini tidak memindahkan hak cipta atau kode sumber, tidak memublikasikan misi privat, dan tidak memulai pelatihan AI, penyewaan, atau pembayaran. Tidak ada penggunaan platform atau pihak ketiga yang diaktifkan dalam rilis ini. Sidik jari dan pernyataan pemilik bukan bukti hukum independen atas kepengarangan.',
    registryUnavailable: 'Kontrol kepemilikan saat ini tidak tersedia; periksa migrasi registri privat dan konektivitas backend. Marketplace yang ada tetap tersedia.',
    activity: 'Riwayat kepemilikan',
    noActivity: 'Belum ada aktivitas yang tercatat.',
    eventOwnershipAttested: 'Pernyataan kepemilikan dicatat',
    eventPermissionGranted: 'Izin diberikan',
    eventPermissionRevoked: 'Izin dicabut',
    eventOwnershipWithdrawn: 'Pernyataan kepemilikan ditarik',
    eventOwnershipTransferred: 'Kepemilikan agen tersimpan dialihkan',
    eventOwnershipDisputed: 'Kepemilikan ditangguhkan karena snapshot agen berubah',
    reasonSnapshotChanged: 'Izin sebelumnya dicabut karena agen tersimpan telah berubah.',
    reasonOwnerRequested: 'Diminta oleh pemilik.',
    reasonOwnershipWithdrawn: 'Izin dicabut bersamaan dengan penarikan kepemilikan.',
    withdraw: 'Tarik pernyataan',
    confirmWithdraw: 'Konfirmasi penarikan',
    cancel: 'Batal',
    withdrawWarning: 'Catatan kepemilikan akan ditandai ditarik dan semua izin aktif dicabut. Agen tersimpan tidak akan dihapus.',
    withdrawn: 'Pernyataan ditarik; izin aktif dicabut.',
  },
  vi: {
    title: 'Quyền sở hữu của nhà sáng tạo',
    description: 'Ghi nhận tuyên bố sở hữu cho tác nhân đã lưu và xem dấu vân tay SHA-256 của bản chụp.',
    selectAgent: 'Tác nhân đã lưu',
    attest: 'Tôi xác nhận mình đã tạo tác nhân này hoặc được chủ sở hữu quyền cho phép đăng ký.',
    register: 'Ghi nhận tuyên bố sở hữu',
    registered: 'Đã ghi nhận tuyên bố sở hữu.',
    noAssets: 'Chưa có tuyên bố sở hữu nào được ghi nhận.',
    noAgents: 'Hãy tạo và lưu tác nhân trước khi đăng ký quyền sở hữu.',
    fingerprint: 'Dấu vân tay bản chụp',
    attested: 'Đã khai báo',
    scopes: {
      platform_improvement: 'Cho phép nhóm Foresight Paths sử dụng tác phẩm này để cải thiện nền tảng',
      ai_training: 'Cho phép sử dụng tác phẩm này để huấn luyện mô hình AI',
      third_party_rental: 'Cho phép bên thứ ba thuê quyền truy cập theo giấy phép riêng đã được xem xét',
      commercial_derivative: 'Cho phép tạo bản điều chỉnh hoặc tác phẩm phái sinh thương mại',
      permanent_transfer: 'Cho phép bán vĩnh viễn tác nhân đã lưu này cho Pioneer khác trong Foresight Paths. Việc này chuyển hồ sơ ứng dụng, không chuyển bản quyền hoặc mã nguồn.',
    },
    grant: 'Cấp quyền',
    revoke: 'Thu hồi quyền',
    granted: 'Đã cấp',
    notGranted: 'Chưa cấp',
    pending: 'Đang lưu…',
    success: 'Đã cập nhật bản ghi quyền.',
    error: 'Không thể cập nhật bản ghi quyền.',
    disclaimer: 'Đây chỉ là các bản ghi đồng ý rõ ràng và có thể thu hồi. Chúng không chuyển nhượng bản quyền hoặc mã nguồn, không công khai nhiệm vụ riêng tư và không kích hoạt huấn luyện AI, cho thuê hoặc thanh toán. Phiên bản này chưa kích hoạt bất kỳ việc sử dụng nào của nền tảng hoặc bên thứ ba. Dấu vân tay và tuyên bố của chủ sở hữu không phải bằng chứng pháp lý độc lập về quyền tác giả.',
    registryUnavailable: 'Các chức năng quyền sở hữu hiện chưa khả dụng; hãy kiểm tra migration của sổ đăng ký riêng tư và kết nối backend. Marketplace hiện tại vẫn hoạt động.',
    activity: 'Lịch sử quyền sở hữu',
    noActivity: 'Chưa có hoạt động nào được ghi lại.',
    eventOwnershipAttested: 'Đã ghi nhận tuyên bố sở hữu',
    eventPermissionGranted: 'Đã cấp quyền',
    eventPermissionRevoked: 'Đã thu hồi quyền',
    eventOwnershipWithdrawn: 'Đã rút tuyên bố sở hữu',
    eventOwnershipTransferred: 'Đã chuyển quyền sở hữu tác nhân đã lưu',
    eventOwnershipDisputed: 'Quyền sở hữu bị tạm dừng vì dấu vân tay tác nhân đã thay đổi',
    reasonSnapshotChanged: 'Các quyền trước đó đã bị thu hồi vì tác nhân đã lưu thay đổi.',
    reasonOwnerRequested: 'Theo yêu cầu của chủ sở hữu.',
    reasonOwnershipWithdrawn: 'Các quyền bị thu hồi cùng với việc rút tuyên bố sở hữu.',
    withdraw: 'Rút tuyên bố',
    confirmWithdraw: 'Xác nhận rút',
    cancel: 'Hủy',
    withdrawWarning: 'Hồ sơ sở hữu sẽ được đánh dấu đã rút và mọi quyền đang hoạt động sẽ bị thu hồi. Tác nhân đã lưu sẽ không bị xóa.',
    withdrawn: 'Đã rút tuyên bố; các quyền đang hoạt động đã bị thu hồi.',
  },
};

const SCOPES: CreatorAssetPermissionScope[] = [
  'platform_improvement',
  'ai_training',
  'third_party_rental',
  'commercial_derivative',
  'permanent_transfer',
];

export default function CreatorRightsPanel({ locale, token, agents, assets, registryAvailable, registryChecked, busy, onRegister, onWithdraw, onPermissionChange }: Props) {
  const copy = COPY[locale] ?? COPY.en;
  const [selectedAgentId, setSelectedAgentId] = useState('');
  const [confirmed, setConfirmed] = useState(false);
  const [feedback, setFeedback] = useState('');
  const [withdrawConfirmationId, setWithdrawConfirmationId] = useState<string | null>(null);

  const activeAgentId = agents.some((agent) => agent.id === selectedAgentId)
    ? selectedAgentId
    : agents[0]?.id ?? '';

  async function register() {
    if (!token || !activeAgentId || !confirmed || busy) return;
    setFeedback('');
    try {
      await onRegister(activeAgentId);
      setConfirmed(false);
      setFeedback(copy.registered);
    } catch {
      setFeedback(copy.error);
    }
  }

  async function withdrawAsset(assetId: string) {
    if (!token || busy) return;
    setFeedback('');
    try {
      await onWithdraw(assetId);
      setWithdrawConfirmationId(null);
      setFeedback(copy.withdrawn);
    } catch {
      setFeedback(copy.error);
    }
  }

  function auditLabel(event: CreatorAuditEvent) {
    const labels: Record<CreatorAuditEvent['eventType'], string> = {
      ownership_attested: copy.eventOwnershipAttested,
      permission_granted: copy.eventPermissionGranted,
      permission_revoked: copy.eventPermissionRevoked,
      ownership_withdrawn: copy.eventOwnershipWithdrawn,
      ownership_transferred: copy.eventOwnershipTransferred,
      ownership_disputed: copy.eventOwnershipDisputed,
    };
    if (event.eventType === 'ownership_withdrawn') return copy.eventOwnershipWithdrawn;
    if (event.eventType === 'ownership_transferred') return copy.eventOwnershipTransferred;
    if (event.eventType === 'ownership_disputed') return copy.eventOwnershipDisputed;
    if (event.reason === 'snapshot_changed') return copy.reasonSnapshotChanged;
    if (event.reason === 'owner_requested') return copy.reasonOwnerRequested;
    if (event.reason === 'ownership_withdrawn') return copy.reasonOwnershipWithdrawn;
    return labels[event.eventType];
  }

  async function updatePermission(assetId: string, scope: CreatorAssetPermissionScope, granted: boolean) {
    if (!token || busy) return;
    setFeedback('');
    try {
      await onPermissionChange(assetId, scope, granted);
      setFeedback(copy.success);
    } catch {
      setFeedback(copy.error);
    }
  }

  return (
    <section aria-labelledby="creator-rights-title" className="rounded-xl border border-emerald-300/20 bg-emerald-300/[0.025] p-4">
      <div className="mb-3 flex items-center gap-2">
        <ShieldCheck className="h-4 w-4 text-emerald-200" aria-hidden="true" />
        <h3 id="creator-rights-title" className="text-sm font-bold text-white">{copy.title}</h3>
      </div>
      <p className="mb-3 text-[11px] leading-5 text-slate-400">{copy.description}</p>
      {registryChecked && !registryAvailable && <p role="status" className="mb-3 rounded-lg border border-amber-300/20 bg-amber-300/[0.05] p-3 text-xs leading-5 text-amber-100">{copy.registryUnavailable}</p>}

      {agents.length > 0 ? (
        <div className="space-y-2 rounded-lg border border-white/10 bg-black/20 p-3">
          <label className="block text-[11px] text-slate-300">
            {copy.selectAgent}
            <select value={activeAgentId} onChange={(event) => { setSelectedAgentId(event.target.value); setConfirmed(false); }} disabled={!token || !registryAvailable || Boolean(busy)} className="mt-1 w-full rounded-lg border border-white/10 bg-slate-950 px-3 py-2 text-xs text-white">
              {agents.map((agent) => <option key={agent.id} value={agent.id}>{agent.name} · {agent.template_key}</option>)}
            </select>
          </label>
          <label className="flex items-start gap-2 text-[11px] leading-5 text-slate-300">
            <input type="checkbox" checked={confirmed} onChange={(event) => setConfirmed(event.target.checked)} disabled={!token || !registryAvailable || Boolean(busy)} className="mt-0.5 accent-emerald-400" />
            <span>{copy.attest}</span>
          </label>
          <button type="button" onClick={() => void register()} disabled={!token || !registryAvailable || !activeAgentId || !confirmed || Boolean(busy)} className="w-full rounded-lg bg-emerald-700 px-3 py-2 text-xs font-semibold text-white disabled:opacity-40">
            {busy.startsWith('creator:') ? copy.pending : copy.register}
          </button>
        </div>
      ) : (
        <p className="rounded-lg border border-white/10 p-3 text-xs text-slate-400">{copy.noAgents}</p>
      )}

      <div className="mt-3 space-y-3">
        {assets.map((asset) => (
          <article key={asset.id} className="rounded-lg border border-white/10 bg-black/20 p-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <p className="text-xs font-semibold text-white">{asset.agentName}</p>
                <p className="mt-1 text-[10px] text-emerald-200/80">{copy.attested} · {new Date(asset.attestedAt).toLocaleString(locale)}</p>
              </div>
              <span className="rounded-full border border-emerald-300/20 px-2 py-1 text-[10px] text-emerald-100">{asset.status}</span>
            </div>
            <div className="mt-2 break-all rounded-md bg-black/30 p-2 text-[10px] text-slate-400">
              <Fingerprint className="mr-1 inline h-3 w-3" aria-hidden="true" />{copy.fingerprint}: {asset.fingerprintSha256}
            </div>
            <div className="mt-3 rounded-lg border border-white/10 bg-black/20 p-3">
              <p className="mb-2 flex items-center gap-2 text-[11px] font-semibold text-slate-200"><History className="h-3.5 w-3.5" aria-hidden="true" />{copy.activity}</p>
              {asset.activity.length > 0 ? (
                <ol className="space-y-2">
                  {asset.activity.slice(0, 8).map((event) => (
                    <li key={event.id} className="border-l border-emerald-300/20 pl-2 text-[10px] leading-4 text-slate-400">
                      <p className="text-slate-200">{auditLabel(event)}</p>
                      {event.scope && <p>{copy.scopes[event.scope]}</p>}
                      <time dateTime={event.createdAt}>{new Date(event.createdAt).toLocaleString(locale)}</time>
                    </li>
                  ))}
                </ol>
              ) : <p className="text-[10px] text-slate-500">{copy.noActivity}</p>}
            </div>
            <div className="mt-3 space-y-2">
              {SCOPES.map((scope) => {
                const granted = asset.permissions.some((permission) => permission.scope === scope && permission.status === 'granted');
                return (
                  <div key={scope} className="flex flex-wrap items-center justify-between gap-2 border-t border-white/5 pt-2">
                    <div className="min-w-0 flex-1 text-[11px] leading-5 text-slate-300">{copy.scopes[scope]}</div>
                    <div className="flex shrink-0 items-center gap-2">
                      <span className={granted ? 'text-[10px] text-emerald-200' : 'text-[10px] text-slate-500'}>{granted ? copy.granted : copy.notGranted}</span>
                      <button type="button" onClick={() => void updatePermission(asset.id, scope, !granted)} disabled={!token || !registryAvailable || Boolean(busy) || asset.status !== 'declared'} className={granted ? 'rounded-md border border-rose-300/20 px-2 py-1 text-[10px] text-rose-100 disabled:opacity-40' : 'rounded-md border border-emerald-300/20 px-2 py-1 text-[10px] text-emerald-100 disabled:opacity-40'}>
                        {granted ? copy.revoke : copy.grant}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
            {asset.status === 'declared' && (
              <div className="mt-3 rounded-lg border border-rose-300/15 bg-rose-300/[0.025] p-3">
                {withdrawConfirmationId === asset.id ? (
                  <div className="space-y-2">
                    <p className="text-[10px] leading-5 text-rose-100/90">{copy.withdrawWarning}</p>
                    <div className="flex gap-2">
                      <button type="button" onClick={() => void withdrawAsset(asset.id)} disabled={!token || !registryAvailable || Boolean(busy)} className="flex-1 rounded-md bg-rose-700 px-2 py-1.5 text-[10px] font-semibold text-white disabled:opacity-40">{busy.startsWith('creator:') ? copy.pending : copy.confirmWithdraw}</button>
                      <button type="button" onClick={() => setWithdrawConfirmationId(null)} disabled={Boolean(busy)} className="rounded-md border border-white/10 px-3 py-1.5 text-[10px] text-slate-300">{copy.cancel}</button>
                    </div>
                  </div>
                ) : (
                  <button type="button" onClick={() => setWithdrawConfirmationId(asset.id)} disabled={!token || !registryAvailable || Boolean(busy)} className="inline-flex items-center gap-1.5 rounded-md border border-rose-300/25 px-3 py-1.5 text-[10px] font-semibold text-rose-100 disabled:opacity-40"><ArchiveX className="h-3 w-3" aria-hidden="true" />{copy.withdraw}</button>
                )}
              </div>
            )}
          </article>
        ))}
        {assets.length === 0 && <p className="text-xs text-slate-500">{copy.noAssets}</p>}
      </div>

      <p className="mt-3 flex items-start gap-2 text-[10px] leading-5 text-amber-100/75"><LockKeyhole className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />{copy.disclaimer}</p>
      {feedback && <p role="status" className="mt-2 text-[11px] text-emerald-100/80">{feedback}</p>}
    </section>
  );
}
