import type { AppLocale } from './types';

export interface PortalPageCopy {
  title: string;
  description: string;
}

export const PORTAL_CHROME: Record<AppLocale, {
  mainObservatory: string;
  applicationLanguage: string;
  independentPortal: string;
  privacyPolicy: string;
  navigationLabel: string;
}> = {
  en: {
    mainObservatory: 'Main observatory',
    applicationLanguage: 'Application language',
    independentPortal: 'Independent portal',
    privacyPolicy: 'Privacy policy',
    navigationLabel: 'Platform portal navigation',
  },
  ar: {
    mainObservatory: 'المرصد الرئيسي',
    applicationLanguage: 'لغة التطبيق',
    independentPortal: 'بوابة مستقلة',
    privacyPolicy: 'سياسة الخصوصية',
    navigationLabel: 'التنقل بين بوابات المنصة',
  },
  fr: {
    mainObservatory: 'Observatoire principal',
    applicationLanguage: 'Langue de l’application',
    independentPortal: 'Portail indépendant',
    privacyPolicy: 'Politique de confidentialité',
    navigationLabel: 'Navigation des portails',
  },
  id: {
    mainObservatory: 'Observatorium utama',
    applicationLanguage: 'Bahasa aplikasi',
    independentPortal: 'Portal mandiri',
    privacyPolicy: 'Kebijakan privasi',
    navigationLabel: 'Navigasi portal platform',
  },
  vi: {
    mainObservatory: 'Đài quan sát chính',
    applicationLanguage: 'Ngôn ngữ ứng dụng',
    independentPortal: 'Cổng thông tin độc lập',
    privacyPolicy: 'Chính sách quyền riêng tư',
    navigationLabel: 'Điều hướng cổng nền tảng',
  },
};

export const PORTAL_PAGE_COPY: Record<string, Record<AppLocale, PortalPageCopy>> = {
  'global-news': {
    en: { title: 'Global news', description: 'An independent news feed showing publisher sources, publication time, observation time, and refresh coverage separately. Original publisher headlines remain in their source language.' },
    ar: { title: 'الأخبار العالمية', description: 'موجز مستقل يفصل بين مصدر الناشر ووقت النشر ووقت الرصد وحالة التحديث. تبقى عناوين الناشرين بلغتها الأصلية حفاظاً على دقة المصدر.' },
    fr: { title: 'Actualités mondiales', description: 'Un fil indépendant qui distingue les sources, l’heure de publication, l’heure d’observation et l’état d’actualisation. Les titres originaux restent dans la langue de leur éditeur.' },
    id: { title: 'Berita global', description: 'Umpan berita independen yang memisahkan sumber penerbit, waktu publikasi, waktu pengamatan, dan status pembaruan. Judul asli tetap menggunakan bahasa sumbernya.' },
    vi: { title: 'Tin tức toàn cầu', description: 'Bản tin độc lập phân biệt nguồn xuất bản, thời điểm đăng, thời điểm quan sát và trạng thái cập nhật. Tiêu đề gốc được giữ nguyên ngôn ngữ của nguồn.' },
  },
  'cyber-defense': {
    en: { title: 'Cyber defense', description: 'Review known exploited vulnerabilities from the CISA KEV catalog, inspect remediation guidance, and keep source records distinct from platform analysis.' },
    ar: { title: 'الدفاع السيبراني', description: 'راجع الثغرات المستغلة المعروفة من كتالوج CISA KEV وإرشادات المعالجة، مع الفصل بين السجلات الأصلية وتحليل المنصة.' },
    fr: { title: 'Défense cyber', description: 'Consultez les vulnérabilités exploitées connues du catalogue CISA KEV et les mesures correctives, en séparant les données sources de l’analyse.' },
    id: { title: 'Pertahanan siber', description: 'Tinjau kerentanan yang diketahui telah dieksploitasi dari katalog CISA KEV dan panduan mitigasinya, dengan memisahkan data sumber dari analisis.' },
    vi: { title: 'Phòng thủ mạng', description: 'Theo dõi các lỗ hổng đã bị khai thác trong danh mục CISA KEV và hướng dẫn khắc phục, đồng thời tách dữ liệu nguồn khỏi phần phân tích.' },
  },
  'link-analyzer': {
    en: { title: 'App and link analyzer', description: 'Inspect a public application URL, review transport and security headers, identify Pi SDK integration signals, and generate a prioritized developer improvement plan.' },
    ar: { title: 'محلل التطبيقات والروابط', description: 'افحص رابط تطبيق عام، وراجع اتصال HTTPS وترويسات الأمان ومؤشرات تكامل Pi SDK، ثم أنشئ خطة تحسين مرتبة حسب الأولوية.' },
    fr: { title: 'Analyseur d’applications et de liens', description: 'Analysez une URL publique, les en-têtes de transport et de sécurité, les indices d’intégration du SDK Pi, puis obtenez un plan d’amélioration priorisé.' },
    id: { title: 'Penganalisis aplikasi dan tautan', description: 'Periksa URL aplikasi publik, header keamanan dan transport, sinyal integrasi Pi SDK, lalu buat rencana peningkatan berdasarkan prioritas.' },
    vi: { title: 'Trình phân tích ứng dụng và liên kết', description: 'Kiểm tra URL ứng dụng công khai, các tiêu đề bảo mật và truyền tải, dấu hiệu tích hợp Pi SDK, sau đó tạo kế hoạch cải thiện theo mức ưu tiên.' },
  },
  'agent-marketplace': {
    en: { title: 'Agent marketplace', description: 'Create private research agents, publish capability-only listings, run safe simulations, and review community proposals. External execution, source transfer, and financial settlement remain gated.' },
    ar: { title: 'سوق الوكلاء', description: 'أنشئ وكلاء بحث خاصين، وانشر بطاقات القدرات فقط، وشغّل محاكاة آمنة، وراجع مقترحات المجتمع. يظل التنفيذ الخارجي ونقل الشيفرة والتسوية المالية مقيداً.' },
    fr: { title: 'Marché des agents', description: 'Créez des agents de recherche privés, publiez uniquement leurs capacités, lancez des simulations sûres et examinez les propositions. L’exécution externe et les règlements restent bloqués.' },
    id: { title: 'Marketplace agen', description: 'Buat agen riset privat, publikasikan metadata kemampuan saja, jalankan simulasi aman, dan tinjau proposal komunitas. Eksekusi eksternal serta penyelesaian keuangan tetap dibatasi.' },
    vi: { title: 'Chợ tác nhân AI', description: 'Tạo tác nhân nghiên cứu riêng, chỉ công bố metadata năng lực, chạy mô phỏng an toàn và xem xét đề xuất cộng đồng. Thực thi bên ngoài và thanh toán vẫn bị giới hạn.' },
  },
  'agent-contract-studio': {
    en: { title: 'Agent and contract studio', description: 'Build reviewable risk scenarios and draft MCP, Soroban, Hermes, and SoloHost artifacts. Generated output is a draft for human review, not an automatically deployed contract or running agent.' },
    ar: { title: 'استوديو الوكلاء والعقود', description: 'أنشئ سيناريوهات مخاطر ومسودات MCP وSoroban وHermes وSoloHost قابلة للمراجعة. المخرجات مسودات تحتاج مراجعة بشرية وليست عقوداً منشورة أو وكلاء يعملون تلقائياً.' },
    fr: { title: 'Studio des agents et contrats', description: 'Créez des scénarios de risque et des ébauches MCP, Soroban, Hermes et SoloHost vérifiables. Les résultats restent des brouillons soumis à une revue humaine.' },
    id: { title: 'Studio agen dan kontrak', description: 'Bangun skenario risiko dan draf MCP, Soroban, Hermes, serta SoloHost yang dapat ditinjau. Hasil yang dibuat adalah draf untuk pemeriksaan manusia, bukan kontrak yang otomatis diterapkan.' },
    vi: { title: 'Studio tác nhân và hợp đồng', description: 'Xây dựng kịch bản rủi ro và bản nháp MCP, Soroban, Hermes, SoloHost có thể kiểm tra. Nội dung tạo ra là bản nháp cần con người rà soát, không phải hợp đồng tự động triển khai.' },
  },
  'subscription-quote-preview': {
    en: { title: 'Premium membership', description: 'One-time Pi Mainnet payment: 0.0001 Pi for 30 days, with manual renewal. Access is activated only after Pi Platform completion and server-side payment verification.' },
    ar: { title: 'العضوية المميزة', description: 'دفعة واحدة على Pi Mainnet بقيمة 0.0001 Pi لمدة 30 يوماً مع تجديد يدوي. لا يُفعّل الوصول إلا بعد إكمال Pi Platform والتحقق من الدفع على الخادم.' },
    fr: { title: 'Adhésion Premium', description: 'Paiement unique sur Pi Mainnet : 0,0001 Pi pour 30 jours, avec renouvellement manuel. L’accès est activé uniquement après l’achèvement par Pi Platform et la vérification du paiement côté serveur.' },
    id: { title: 'Keanggotaan premium', description: 'Pembayaran satu kali di Pi Mainnet: 0.0001 Pi untuk 30 hari, dengan perpanjangan manual. Akses diaktifkan hanya setelah Pi Platform menyelesaikan pembayaran dan server memverifikasinya.' },
    vi: { title: 'Thành viên cao cấp', description: 'Thanh toán một lần trên Pi Mainnet: 0,0001 Pi trong 30 ngày, gia hạn thủ công. Quyền truy cập chỉ được kích hoạt sau khi Pi Platform hoàn tất và máy chủ xác minh thanh toán.' },
  },
  'pi-mainnet-observatory': {
    en: { title: 'Pi Mainnet chain observatory', description: 'Read public Mainnet ledgers, transactions and operations; review indexed activity, evidence-linked analysis, and draft-only agent and contract ideas.' },
    ar: { title: 'مرصد سلسلة Pi الرئيسية', description: 'اقرأ دفاتر ومعاملات وعمليات Mainnet العامة، وراجع النشاط المفهرس والتحليلات المرتبطة بالأدلة ومسودات الوكلاء والعقود.' },
    fr: { title: 'Observatoire de la chaîne Pi Mainnet', description: 'Consultez les registres, transactions et opérations publics de Mainnet, ainsi que les analyses et brouillons d’agents et de contrats.' },
    id: { title: 'Observatorium rantai Pi Mainnet', description: 'Baca ledger, transaksi, dan operasi Mainnet publik; tinjau aktivitas, analisis berbasis bukti, serta draf agen dan kontrak.' },
    vi: { title: 'Đài quan sát chuỗi Pi Mainnet', description: 'Đọc sổ cái, giao dịch và thao tác Mainnet công khai; xem hoạt động, phân tích dựa trên bằng chứng và bản nháp tác nhân, hợp đồng.' },
  },
  'service-status': {
    en: { title: 'Platform status', description: 'A simple summary of core platform availability and the time of the latest check.' },
    ar: { title: 'حالة المنصة', description: 'ملخص مبسط لتوافر الخدمات الأساسية في المنصة ووقت آخر فحص.' },
    fr: { title: 'État de la plateforme', description: 'Un résumé simple de la disponibilité des services essentiels de la plateforme et de la dernière vérification.' },
    id: { title: 'Status platform', description: 'Ringkasan sederhana ketersediaan layanan inti platform dan waktu pemeriksaan terakhir.' },
    vi: { title: 'Trạng thái nền tảng', description: 'Tóm tắt đơn giản về khả năng hoạt động của các dịch vụ cốt lõi và thời điểm kiểm tra gần nhất.' },
  },
};

export const SERVICE_STATUS_COPY: Record<AppLocale, {
  heading: string;
  refresh: string;
  refreshing: string;
  loading: string;
  unavailable: string;
  refreshFailed: string;
  checkedAt: string;
  model: string;
  summaryOperational: string;
  summarySetup: string;
  note: string;
  serviceNames: Record<string, string>;
  statuses: Record<string, string>;
}> = {
  en: {
    heading: 'Platform status',
    refresh: 'Refresh status',
    refreshing: 'Checking…',
    loading: 'Loading service status…',
    unavailable: 'Service status is unavailable.',
    refreshFailed: 'Could not retrieve the current health response.',
    checkedAt: 'Last checked',
    model: 'AI model',
    summaryOperational: 'Core platform services and live data are available. Some tools require an eligible account.',
    summarySetup: 'Some core services are temporarily unavailable. Please try again shortly.',
    note: 'This is a brief availability summary, not a list of tasks for you to complete.',
    serviceNames: {
      application: 'Application', piIdentity: 'Pi identity', dataBackend: 'Data backend', aiAnalysis: 'AI analysis',
      aiModel: 'AI model', newsAndGlobalSignals: 'News and global signals', agents: 'Research agents',
      smartContracts: 'Smart contracts', payments: 'Pi payments', subscriptions: 'Memberships',
      a2u: 'App-to-user payouts', signing: 'Wallet signing', transfers: 'Wallet transfers', x402Settlement: 'x402 settlement',
    },
    statuses: {
      ok: 'Operational', configured_not_runtime_verified: 'Configured · not live-tested', setup_required: 'Setup required',
      unavailable: 'Unavailable', source_availability_varies: 'Source availability varies', preview_only: 'Preview only',
      draft_only: 'Draft only', disabled: 'Disabled', manual_monthly_purchase_ready_for_verification: 'Manual purchase · verification pending',
      mainnet_u2a_payment_recorded: 'Mainnet U2A payment recorded', manual_monthly_pass_with_completed_record: 'Manual 30-day pass · payment recorded',
    },
  },
  ar: {
    heading: 'حالة المنصة',
    refresh: 'تحديث الحالة',
    refreshing: 'جارٍ الفحص…',
    loading: 'جارٍ تحميل حالة الخدمات…',
    unavailable: 'حالة الخدمات غير متاحة.',
    refreshFailed: 'تعذر جلب استجابة الصحة الحالية.',
    checkedAt: 'آخر فحص',
    model: 'نموذج الذكاء الاصطناعي',
    summaryOperational: 'الخدمات الأساسية والبيانات المباشرة متاحة. بعض الأدوات تتطلب حساباً مؤهلاً.',
    summarySetup: 'بعض الخدمات الأساسية غير متاحة مؤقتاً. يرجى المحاولة لاحقاً.',
    note: 'هذا ملخص مبسط لتوافر المنصة، وليس قائمة مهام مطلوبة من المستخدم.',
    serviceNames: {
      application: 'التطبيق', piIdentity: 'هوية Pi', dataBackend: 'خلفية البيانات', aiAnalysis: 'تحليل الذكاء الاصطناعي',
      aiModel: 'نموذج الذكاء الاصطناعي', newsAndGlobalSignals: 'الأخبار والإشارات العالمية', agents: 'وكلاء البحث',
      smartContracts: 'العقود الذكية', payments: 'مدفوعات Pi', subscriptions: 'العضويات',
      a2u: 'مدفوعات التطبيق إلى المستخدم', signing: 'توقيع المحفظة', transfers: 'تحويلات المحفظة', x402Settlement: 'تسوية x402',
    },
    statuses: {
      ok: 'يعمل', configured_not_runtime_verified: 'مهيأ · لم يُختبر حياً', setup_required: 'يلزم الإعداد',
      unavailable: 'غير متاح', source_availability_varies: 'توافر المصادر متفاوت', preview_only: 'معاينة فقط',
      draft_only: 'مسودة فقط', disabled: 'معطل', manual_monthly_purchase_ready_for_verification: 'شراء يدوي · بانتظار التحقق',
      mainnet_u2a_payment_recorded: 'سُجلت دفعة U2A على Mainnet', manual_monthly_pass_with_completed_record: 'تصريح 30 يوماً · دفعة مسجلة',
    },
  },
  fr: {
    heading: 'État de la plateforme',
    refresh: 'Actualiser',
    refreshing: 'Vérification…',
    loading: 'Chargement de l’état des services…',
    unavailable: 'État des services indisponible.',
    refreshFailed: 'Impossible de récupérer l’état de santé actuel.',
    checkedAt: 'Dernière vérification',
    model: 'Modèle IA',
    summaryOperational: 'Les services essentiels et les données en direct sont disponibles. Certains outils nécessitent un compte éligible.',
    summarySetup: 'Certains services essentiels sont temporairement indisponibles. Veuillez réessayer bientôt.',
    note: 'Ce résumé indique la disponibilité de la plateforme ; il ne s’agit pas d’une liste de tâches pour l’utilisateur.',
    serviceNames: {
      application: 'Application', piIdentity: 'Identité Pi', dataBackend: 'Backend de données', aiAnalysis: 'Analyse IA',
      aiModel: 'Modèle IA', newsAndGlobalSignals: 'Actualités et signaux mondiaux', agents: 'Agents de recherche',
      smartContracts: 'Contrats intelligents', payments: 'Paiements Pi', subscriptions: 'Adhésions',
      a2u: 'Paiements application-utilisateur', signing: 'Signature du portefeuille', transfers: 'Transferts du portefeuille', x402Settlement: 'Règlement x402',
    },
    statuses: {
      ok: 'Opérationnel', configured_not_runtime_verified: 'Configuré · non testé en direct', setup_required: 'Configuration requise',
      unavailable: 'Indisponible', source_availability_varies: 'Disponibilité des sources variable', preview_only: 'Aperçu uniquement',
      draft_only: 'Brouillon uniquement', disabled: 'Désactivé', manual_monthly_purchase_ready_for_verification: 'Achat manuel · vérification en attente',
      mainnet_u2a_payment_recorded: 'Paiement U2A Mainnet enregistré', manual_monthly_pass_with_completed_record: 'Pass manuel 30 jours · paiement enregistré',
    },
  },
  id: {
    heading: 'Status platform',
    refresh: 'Perbarui status',
    refreshing: 'Memeriksa…',
    loading: 'Memuat status layanan…',
    unavailable: 'Status layanan tidak tersedia.',
    refreshFailed: 'Tidak dapat mengambil respons kesehatan terbaru.',
    checkedAt: 'Terakhir diperiksa',
    model: 'Model AI',
    summaryOperational: 'Layanan inti platform dan data langsung tersedia. Beberapa alat memerlukan akun yang memenuhi syarat.',
    summarySetup: 'Beberapa layanan inti sementara tidak tersedia. Silakan coba lagi sebentar.',
    note: 'Ringkasan ini menunjukkan ketersediaan platform, bukan daftar tugas yang harus diselesaikan pengguna.',
    serviceNames: {
      application: 'Aplikasi', piIdentity: 'Identitas Pi', dataBackend: 'Backend data', aiAnalysis: 'Analisis AI',
      aiModel: 'Model AI', newsAndGlobalSignals: 'Berita dan sinyal global', agents: 'Agen riset',
      smartContracts: 'Kontrak pintar', payments: 'Pembayaran Pi', subscriptions: 'Keanggotaan',
      a2u: 'Pembayaran aplikasi ke pengguna', signing: 'Penandatanganan dompet', transfers: 'Transfer dompet', x402Settlement: 'Penyelesaian x402',
    },
    statuses: {
      ok: 'Beroperasi', configured_not_runtime_verified: 'Dikonfigurasi · belum diuji langsung', setup_required: 'Perlu konfigurasi',
      unavailable: 'Tidak tersedia', source_availability_varies: 'Ketersediaan sumber bervariasi', preview_only: 'Pratinjau saja',
      draft_only: 'Draf saja', disabled: 'Dinonaktifkan', manual_monthly_purchase_ready_for_verification: 'Pembelian manual · menunggu verifikasi',
      mainnet_u2a_payment_recorded: 'Pembayaran U2A Mainnet tercatat', manual_monthly_pass_with_completed_record: 'Pass manual 30 hari · pembayaran tercatat',
    },
  },
  vi: {
    heading: 'Trạng thái nền tảng',
    refresh: 'Làm mới trạng thái',
    refreshing: 'Đang kiểm tra…',
    loading: 'Đang tải trạng thái dịch vụ…',
    unavailable: 'Không có trạng thái dịch vụ.',
    refreshFailed: 'Không thể lấy phản hồi tình trạng hiện tại.',
    checkedAt: 'Kiểm tra lần cuối',
    model: 'Mô hình AI',
    summaryOperational: 'Các dịch vụ cốt lõi và dữ liệu trực tiếp đều khả dụng. Một số công cụ yêu cầu tài khoản đủ điều kiện.',
    summarySetup: 'Một số dịch vụ cốt lõi tạm thời không khả dụng. Vui lòng thử lại sau.',
    note: 'Đây là bản tóm tắt tình trạng nền tảng, không phải danh sách nhiệm vụ dành cho người dùng.',
    serviceNames: {
      application: 'Ứng dụng', piIdentity: 'Danh tính Pi', dataBackend: 'Backend dữ liệu', aiAnalysis: 'Phân tích AI',
      aiModel: 'Mô hình AI', newsAndGlobalSignals: 'Tin tức và tín hiệu toàn cầu', agents: 'Tác nhân nghiên cứu',
      smartContracts: 'Hợp đồng thông minh', payments: 'Thanh toán Pi', subscriptions: 'Gói thành viên',
      a2u: 'Thanh toán từ ứng dụng đến người dùng', signing: 'Ký ví', transfers: 'Chuyển ví', x402Settlement: 'Thanh toán x402',
    },
    statuses: {
      ok: 'Đang hoạt động', configured_not_runtime_verified: 'Đã cấu hình · chưa kiểm thử trực tiếp', setup_required: 'Cần thiết lập',
      unavailable: 'Không khả dụng', source_availability_varies: 'Nguồn có mức khả dụng khác nhau', preview_only: 'Chỉ xem trước',
      draft_only: 'Chỉ bản nháp', disabled: 'Đã tắt', manual_monthly_purchase_ready_for_verification: 'Mua thủ công · chờ xác minh',
      mainnet_u2a_payment_recorded: 'Đã ghi nhận thanh toán U2A Mainnet', manual_monthly_pass_with_completed_record: 'Gói thủ công 30 ngày · đã ghi nhận thanh toán',
    },
  },
};

export const PI_PROTOCOL_COPY: Record<AppLocale, {
  heading: string;
  loading: string;
  unavailable: string;
  version: (value: number) => string;
  ledger: (value: string) => string;
  baseFee: (value: string) => string;
  note: string;
}> = {
  en: {
    heading: 'Pi network information',
    loading: 'Reading the latest Pi Mainnet ledger…',
    unavailable: 'The live Pi Mainnet protocol could not be read.',
    version: (value) => `Protocol v${value} reported by Pi Horizon`,
    ledger: (value) => `Latest ledger #${value}`,
    baseFee: (value) => `Ledger base fee: ${value} stroops`,
    note: 'Public network information provided directly by Pi Horizon.',
  },
  ar: {
    heading: 'معلومات شبكة Pi',
    loading: 'جارٍ قراءة أحدث سجل من Pi Mainnet…',
    unavailable: 'تعذرت قراءة بروتوكول Pi Mainnet المباشر.',
    version: (value) => `البروتوكول v${value} بحسب Pi Horizon`,
    ledger: (value) => `أحدث سجل Ledger رقم ${value}`,
    baseFee: (value) => `رسم الأساس في السجل: ${value} stroops`,
    note: 'معلومات عامة عن الشبكة مقدمة مباشرة من Pi Horizon.',
  },
  fr: {
    heading: 'Informations sur le réseau Pi',
    loading: 'Lecture du dernier ledger Pi Mainnet…',
    unavailable: 'Le protocole Pi Mainnet en direct est indisponible.',
    version: (value) => `Protocole v${value} indiqué par Pi Horizon`,
    ledger: (value) => `Dernier ledger n° ${value}`,
    baseFee: (value) => `Frais de base du ledger : ${value} stroops`,
    note: 'Informations publiques sur le réseau fournies directement par Pi Horizon.',
  },
  id: {
    heading: 'Informasi jaringan Pi',
    loading: 'Membaca ledger Pi Mainnet terbaru…',
    unavailable: 'Protokol Pi Mainnet langsung tidak dapat dibaca.',
    version: (value) => `Protokol v${value} dilaporkan oleh Pi Horizon`,
    ledger: (value) => `Ledger terbaru #${value}`,
    baseFee: (value) => `Biaya dasar ledger: ${value} stroops`,
    note: 'Informasi jaringan publik yang disediakan langsung oleh Pi Horizon.',
  },
  vi: {
    heading: 'Thông tin mạng Pi',
    loading: 'Đang đọc ledger Pi Mainnet mới nhất…',
    unavailable: 'Không thể đọc giao thức Pi Mainnet trực tiếp.',
    version: (value) => `Giao thức v${value} do Pi Horizon báo cáo`,
    ledger: (value) => `Ledger mới nhất #${value}`,
    baseFee: (value) => `Phí cơ bản của ledger: ${value} stroops`,
    note: 'Thông tin mạng công khai được cung cấp trực tiếp bởi Pi Horizon.',
  },
};
