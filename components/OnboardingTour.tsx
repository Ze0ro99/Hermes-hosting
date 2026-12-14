'use client';

import { useState } from 'react';
import { BookOpen, ChevronLeft, ChevronRight, Compass, X } from 'lucide-react';
import type { AppLocale } from '@/lib/types';

export const ONBOARDING_STORAGE_KEY = 'foresight-paths.onboarding.v1.completed';

const COPY: Record<AppLocale, {
  title: string; intro: string; steps: { title: string; body: string }[];
  skip: string; back: string; next: string; finish: string; step: string; restart: string;
}> = {
  en: {
    title: 'Welcome to Foresight Paths',
    intro: 'A short tour to help you understand the observatory, evidence layers, analysis tools, and safe ways to explore.',
    steps: [
      { title: 'Explore the global observatory', body: 'Use the interactive map to inspect reported events, global signals, forecasts, and evidence-linked dossiers. Each source may have different coverage or update timing.' },
      { title: 'Separate evidence from scenarios', body: 'Open an item to review its source, confidence tier, assumptions, and uncertainty. Model-generated scenarios are hypotheses—not verified events or guaranteed predictions.' },
      { title: 'Choose your workspace', body: 'Switch between the simple and advanced views, explore the portal directory, and use the language selector. Arabic switches the interface to right-to-left layout.' },
      { title: 'Use AI and creator tools carefully', body: 'Agent and contract studios help analyze, design, and test. Preview or generated artifacts are not audited, deployed, or authorized to act until the relevant verification and approval steps are complete.' },
      { title: 'Pi identity and membership', body: 'Pi sign-in and paid access are separate. A configured integration does not prove runtime verification; never share wallet secrets or approve a payment you did not initiate.' },
      { title: 'Privacy, ownership, and control', body: 'Review the Privacy Policy before sharing information. Creator drafts should remain private unless you explicitly publish them under a license. You can return to this tour any time from the navigation help button.' },
    ],
    skip: 'Skip tour', back: 'Back', next: 'Next', finish: 'Finish tour', step: 'Step', restart: 'Start over',
  },
  ar: {
    title: 'مرحباً بك في Foresight Paths',
    intro: 'جولة قصيرة للتعرّف على المرصد وطبقات الأدلة وأدوات التحليل وطرق الاستخدام الآمن.',
    steps: [
      { title: 'استكشف المرصد العالمي', body: 'استخدم الخريطة التفاعلية لفحص الأحداث المنشورة والإشارات العالمية والتوقعات وتقارير الأدلة. تختلف تغطية المصادر وتوقيت تحديثها.' },
      { title: 'ميّز الأدلة عن السيناريوهات', body: 'افتح أي عنصر لمراجعة مصدره ودرجة موثوقيته وافتراضاته ونقاط عدم اليقين. السيناريوهات التي ينشئها النموذج فرضيات وليست أحداثاً مؤكدة أو تنبؤات مضمونة.' },
      { title: 'اختر مساحة العمل', body: 'بدّل بين العرض البسيط والمتقدم، واستكشف دليل البوابات، واختر اللغة. يؤدي اختيار العربية إلى تحويل الواجهة إلى اتجاه من اليمين إلى اليسار.' },
      { title: 'استخدم أدوات الذكاء الاصطناعي والمبدعين بحذر', body: 'تساعد استوديوهات الوكلاء والعقود في التحليل والتصميم والاختبار. المخرجات التجريبية أو المنشأة آلياً ليست مدققة أو منشورة أو مخولة بالتنفيذ قبل استكمال التحقق والموافقات.' },
      { title: 'هوية Pi والعضوية', body: 'تسجيل الدخول عبر Pi منفصل عن الاشتراك المدفوع. إعداد التكامل لا يثبت نجاح التحقق الفعلي؛ لا تشارك أسرار المحفظة ولا توافق على دفعة لم تبدأها بنفسك.' },
      { title: 'الخصوصية والملكية والتحكم', body: 'راجع سياسة الخصوصية قبل مشاركة المعلومات. يجب أن تبقى مسودات المبدعين خاصة ما لم تنشرها صراحةً بموجب ترخيص. يمكنك إعادة الجولة في أي وقت من زر المساعدة في شريط التنقل.' },
    ],
    skip: 'تخطي الجولة', back: 'السابق', next: 'التالي', finish: 'إنهاء الجولة', step: 'الخطوة', restart: 'ابدأ من جديد',
  },
  fr: {
    title: 'Bienvenue sur Foresight Paths',
    intro: 'Une visite rapide de l’observatoire, des couches de preuves, des outils d’analyse et de leur utilisation sûre.',
    steps: [
      { title: 'Explorer l’observatoire mondial', body: 'Utilisez la carte interactive pour consulter les événements rapportés, signaux mondiaux, prévisions et dossiers liés aux preuves. La couverture et la fréquence varient selon les sources.' },
      { title: 'Distinguer preuves et scénarios', body: 'Ouvrez un élément pour examiner sa source, son niveau de confiance, ses hypothèses et incertitudes. Les scénarios générés sont des hypothèses, pas des faits vérifiés ni des prédictions garanties.' },
      { title: 'Choisir votre espace de travail', body: 'Basculez entre les vues simple et avancée, explorez les portails et choisissez votre langue. L’arabe active une mise en page de droite à gauche.' },
      { title: 'Utiliser les outils IA et créateurs avec prudence', body: 'Les studios d’agents et de contrats aident à analyser, concevoir et tester. Les artefacts de prévisualisation ne sont ni audités, ni déployés, ni autorisés à agir sans vérification et approbation.' },
      { title: 'Identité Pi et adhésion', body: 'La connexion Pi et l’accès payant sont distincts. Une intégration configurée ne prouve pas sa validation en production; ne partagez jamais les secrets du portefeuille.' },
      { title: 'Confidentialité, propriété et contrôle', body: 'Consultez la politique de confidentialité avant de partager des informations. Les brouillons des créateurs restent privés sauf publication explicite sous licence. Vous pouvez relancer cette visite depuis l’aide de navigation.' },
    ],
    skip: 'Passer', back: 'Retour', next: 'Suivant', finish: 'Terminer', step: 'Étape', restart: 'Recommencer',
  },
  id: {
    title: 'Selamat datang di Foresight Paths',
    intro: 'Tur singkat untuk memahami observatorium, lapisan bukti, alat analisis, dan penggunaan yang aman.',
    steps: [
      { title: 'Jelajahi observatorium global', body: 'Gunakan peta interaktif untuk melihat peristiwa yang dilaporkan, sinyal global, prakiraan, dan laporan berbasis bukti. Cakupan dan waktu pembaruan tiap sumber berbeda.' },
      { title: 'Bedakan bukti dan skenario', body: 'Buka item untuk meninjau sumber, tingkat keyakinan, asumsi, dan ketidakpastian. Skenario buatan model adalah hipotesis, bukan peristiwa terverifikasi atau prediksi pasti.' },
      { title: 'Pilih ruang kerja', body: 'Beralih antara tampilan sederhana dan lanjutan, jelajahi portal, dan pilih bahasa. Bahasa Arab mengubah tata letak menjadi kanan-ke-kiri.' },
      { title: 'Gunakan alat AI dan kreator dengan hati-hati', body: 'Studio agen dan kontrak membantu analisis, desain, dan pengujian. Hasil pratinjau belum diaudit, diterapkan, atau diizinkan bertindak tanpa verifikasi dan persetujuan.' },
      { title: 'Identitas Pi dan keanggotaan', body: 'Login Pi dan akses berbayar terpisah. Integrasi yang dikonfigurasi belum membuktikan verifikasi runtime; jangan pernah membagikan rahasia dompet.' },
      { title: 'Privasi, kepemilikan, dan kontrol', body: 'Baca Kebijakan Privasi sebelum membagikan informasi. Draf kreator tetap pribadi kecuali Anda menerbitkannya secara eksplisit dengan lisensi. Tur dapat dibuka lagi dari tombol bantuan navigasi.' },
    ],
    skip: 'Lewati tur', back: 'Kembali', next: 'Lanjut', finish: 'Selesaikan tur', step: 'Langkah', restart: 'Mulai ulang',
  },
  vi: {
    title: 'Chào mừng đến với Foresight Paths',
    intro: 'Hướng dẫn ngắn về đài quan sát, lớp bằng chứng, công cụ phân tích và cách sử dụng an toàn.',
    steps: [
      { title: 'Khám phá đài quan sát toàn cầu', body: 'Dùng bản đồ tương tác để xem sự kiện được báo cáo, tín hiệu toàn cầu, dự báo và hồ sơ bằng chứng. Mỗi nguồn có phạm vi và lịch cập nhật khác nhau.' },
      { title: 'Phân biệt bằng chứng và kịch bản', body: 'Mở mục để xem nguồn, mức tin cậy, giả định và điểm chưa chắc chắn. Kịch bản do mô hình tạo ra là giả thuyết, không phải sự kiện đã xác minh hay dự báo chắc chắn.' },
      { title: 'Chọn không gian làm việc', body: 'Chuyển giữa chế độ đơn giản và nâng cao, khám phá các cổng và chọn ngôn ngữ. Tiếng Ả Rập chuyển giao diện sang phải-trái.' },
      { title: 'Sử dụng công cụ AI và sáng tạo thận trọng', body: 'Studio tác nhân và hợp đồng hỗ trợ phân tích, thiết kế và thử nghiệm. Bản xem trước chưa được kiểm toán, triển khai hoặc cho phép hành động nếu chưa xác minh và phê duyệt.' },
      { title: 'Danh tính Pi và thành viên', body: 'Đăng nhập Pi và quyền truy cập trả phí là riêng biệt. Cấu hình tích hợp không chứng minh đã xác minh lúc chạy; không chia sẻ bí mật ví.' },
      { title: 'Quyền riêng tư, sở hữu và kiểm soát', body: 'Đọc Chính sách quyền riêng tư trước khi chia sẻ thông tin. Bản nháp của nhà sáng tạo vẫn riêng tư trừ khi bạn công bố rõ ràng theo giấy phép. Có thể mở lại hướng dẫn từ nút trợ giúp trên thanh điều hướng.' },
    ],
    skip: 'Bỏ qua', back: 'Quay lại', next: 'Tiếp theo', finish: 'Hoàn tất', step: 'Bước', restart: 'Bắt đầu lại',
  },
};

export default function OnboardingTour({ locale, open, onClose }: { locale: AppLocale; open: boolean; onClose: () => void }) {
  const [index, setIndex] = useState(0);
  const copy = COPY[locale] ?? COPY.en;

  if (!open) return null;

  const finish = () => {
    try { window.localStorage.setItem(ONBOARDING_STORAGE_KEY, 'true'); } catch { /* storage may be restricted */ }
    onClose();
  };
  const current = copy.steps[index];

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/80 p-3 backdrop-blur-sm" role="dialog" aria-modal="true" aria-labelledby="onboarding-title">
      <section className="w-full max-w-2xl rounded-2xl border border-cyan-300/25 bg-[#0B1120] p-5 shadow-2xl shadow-black/50 sm:p-7">
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-center gap-3">
            <span className="rounded-xl border border-cyan-300/20 bg-cyan-300/10 p-2 text-cyan-200"><Compass className="h-6 w-6" aria-hidden="true" /></span>
            <div><h2 id="onboarding-title" className="text-lg font-bold text-white sm:text-xl">{copy.title}</h2><p className="mt-1 text-xs leading-relaxed text-slate-300">{copy.intro}</p></div>
          </div>
          <button type="button" onClick={finish} className="rounded-lg p-2 text-slate-400 hover:bg-white/10 hover:text-white" aria-label={copy.skip}><X className="h-5 w-5" /></button>
        </div>
        <div className="mt-6 flex items-center justify-between text-xs text-cyan-200/80"><span>{copy.step} {index + 1} / {copy.steps.length}</span><span className="inline-flex items-center gap-1"><BookOpen className="h-3.5 w-3.5" aria-hidden="true" /> {copy.restart}</span></div>
        <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-white/10"><div className="h-full rounded-full bg-cyan-300 transition-all" style={{ width: ((index + 1) / copy.steps.length * 100) + '%' }} /></div>
        <article className="mt-6 min-h-36 rounded-xl border border-white/10 bg-white/[0.03] p-5"><h3 className="text-base font-semibold text-white">{current.title}</h3><p className="mt-3 text-sm leading-7 text-slate-300">{current.body}</p></article>
        <div className="mt-6 flex flex-wrap items-center justify-between gap-3">
          <button type="button" onClick={finish} className="text-sm text-slate-400 underline underline-offset-4 hover:text-white">{copy.skip}</button>
          <div className="flex gap-2">
            <button type="button" disabled={index === 0} onClick={() => setIndex((value) => Math.max(0, value - 1))} className="inline-flex items-center gap-1 rounded-lg border border-white/10 px-3 py-2 text-sm text-slate-200 disabled:opacity-40"><ChevronLeft className="h-4 w-4" aria-hidden="true" />{copy.back}</button>
            {index < copy.steps.length - 1 ? <button type="button" onClick={() => setIndex((value) => Math.min(copy.steps.length - 1, value + 1))} className="inline-flex items-center gap-1 rounded-lg bg-cyan-300 px-4 py-2 text-sm font-semibold text-slate-950 hover:bg-cyan-200">{copy.next}<ChevronRight className="h-4 w-4" aria-hidden="true" /></button> : <button type="button" onClick={finish} className="rounded-lg bg-cyan-300 px-4 py-2 text-sm font-semibold text-slate-950 hover:bg-cyan-200">{copy.finish}</button>}
          </div>
        </div>
      </section>
    </div>
  );
}
