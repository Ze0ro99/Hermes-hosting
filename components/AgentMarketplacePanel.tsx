'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import type { ChangeEvent, FormEvent, ReactNode } from 'react';
import { AlertCircle, BadgeCheck, Bot, CheckCircle2, Download, FileUp, LockKeyhole, Plus, RefreshCw, Shield, ShoppingBag, Sparkles, Store, Tag, Wallet } from 'lucide-react';
import type { AppLocale } from '@/lib/types';
import { initializePiSdk } from '@/lib/pi-sdk-client';
import { calculateRentalAllocation, formatPfos, parsePfos } from '@/lib/pi-micro-economy.mjs';
import { createAgentBundle, MAX_AGENT_BUNDLE_BYTES, parseAgentBundle } from '@/lib/agent-bundle.mjs';
import { getMarketplaceCopy } from '@/lib/marketplace-i18n';
import CreatorRightsPanel from './CreatorRightsPanel';
import type { CreatorAsset, CreatorAssetPermissionScope } from './creator-rights-types';

type AuthResult = { accessToken: string; user?: { username?: string; uid?: string } };
type Template = { template_key: string; name: string; description: string; category: string; capability_level: string; requires_external_credentials: boolean; mainnet_enabled: boolean; safety_notes: string };
type OwnedAgent = { id: string; template_key: string; name: string; mission: string; status: string; created_at: string };
type Listing = {
  id: string; title: string; summary: string; category: string; capabilities: Record<string, unknown>;
  pricePfos: string | null; referencePricePfos: string | null; pricingMode: 'algorithmic' | 'seller' | null;
  sellerMarkupBps: number | null; creatorShareBps: number | null;
  saleEnabled: boolean; salePricePfos: string | null; saleReferencePricePfos: string | null;
  salePricingMode: 'algorithmic' | 'seller' | null; saleMarkupBps: number | null;
  billingPeriod: 'per_run' | 'weekly' | 'monthly'; license: string;
  creatorLabel: string; version: number; capabilityLevel: string; status: string; updatedAt: string;
};
type OwnListing = Listing & { agentId: string; agentName: string; templateKey: string | null };
type RentalReceipt = {
  id?: string; listing_id?: string; entitlement_id?: string; billing_period?: string;
  expires_at?: string | null; charged_pfos?: string; creator_pfo_earnings?: string;
  platform_fee_pfo?: string; treasury_bucket_each_pfo?: string; idempotent?: boolean;
  title?: string; runs_remaining?: number | null;
};
type RentalPreview = {
  id: string;
  listingId: string;
  title?: string;
  listingStatus?: string;
  version: number;
  status: string;
  paymentState: string;
  entitlementGranted: boolean;
  createdAt: string;
};
type Proposal = { id: string; kind: 'agent' | 'smart_contract' | 'subscription'; title: string; summary: string; risk_label: string; status: string; created_at: string; votesFor: number; votesAgainst: number; myVote: 'for' | 'against' | null };
type AgentRunResult = { run: { id: string; run_status: string; execution_mode: string; created_at: string }; result: { status?: string; summary?: string; findings?: Array<{ title?: string; summary?: string; description?: string }>; riskScore?: number | null; forecast?: unknown } };
type WorkbenchQuota = {
  savedAgents: { used: number; limit: number; remaining: number };
  dailyRuns: { used: number; limit: number; remaining: number; cooldownUntil: string | null };
  minimumIntervalSeconds: number;
};

const RUN_COPY: Record<AppLocale, Record<string, string>> = {
  en: { title: 'Agent test bench', run: 'Run safe test', choose: 'Select an agent to test', safety: 'Read-only simulation. No external actions, signing, payments, or transfers.', empty: 'Create an approved agent first.', result: 'Latest test result', status: 'Status', findings: 'Findings', risk: 'Risk score', unavailable: 'Unavailable', quota: 'Premium usage allowance', daily: 'Runs per 24-hour account window', saved: 'Saved agent profiles', remaining: 'remaining', cooldown: 'Next run available' },
  ar: { title: 'مختبر اختبار الوكلاء', run: 'تشغيل اختبار آمن', choose: 'اختر وكيلاً للاختبار', safety: 'محاكاة للقراءة فقط. لا إجراءات خارجية أو توقيع أو دفع أو تحويل.', empty: 'أنشئ وكيلاً معتمداً أولاً.', result: 'أحدث نتيجة اختبار', status: 'الحالة', findings: 'النتائج', risk: 'درجة المخاطر', unavailable: 'غير متاح', quota: 'حدود استخدام Premium', daily: 'التشغيلات خلال نافذة 24 ساعة', saved: 'ملفات الوكلاء المحفوظة', remaining: 'متبقية', cooldown: 'موعد التشغيل التالي' },
  fr: { title: 'Banc de test des agents', run: 'Lancer un test sûr', choose: 'Choisir un agent à tester', safety: 'Simulation en lecture seule. Aucune action externe, signature, paiement ou transfert.', empty: 'Créez d’abord un agent approuvé.', result: 'Dernier résultat', status: 'État', findings: 'Constats', risk: 'Score de risque', unavailable: 'Indisponible', quota: 'Quota Premium', daily: 'Exécutions par fenêtre de 24 heures', saved: 'Profils d’agents enregistrés', remaining: 'restantes', cooldown: 'Prochaine exécution' },
  id: { title: 'Meja uji agen', run: 'Jalankan uji aman', choose: 'Pilih agen untuk diuji', safety: 'Simulasi hanya-baca. Tidak ada tindakan eksternal, penandatanganan, pembayaran, atau transfer.', empty: 'Buat agen yang disetujui terlebih dahulu.', result: 'Hasil uji terbaru', status: 'Status', findings: 'Temuan', risk: 'Skor risiko', unavailable: 'Tidak tersedia', quota: 'Kuota Premium', daily: 'Jalankan per jendela 24 jam', saved: 'Profil agen tersimpan', remaining: 'tersisa', cooldown: 'Jalankan berikutnya' },
  vi: { title: 'Bàn thử nghiệm tác nhân', run: 'Chạy kiểm tra an toàn', choose: 'Chọn tác nhân để kiểm tra', safety: 'Mô phỏng chỉ đọc. Không có hành động bên ngoài, ký, thanh toán hoặc chuyển tiền.', empty: 'Hãy tạo tác nhân được duyệt trước.', result: 'Kết quả kiểm tra gần nhất', status: 'Trạng thái', findings: 'Phát hiện', risk: 'Điểm rủi ro', unavailable: 'Không khả dụng', quota: 'Hạn mức Premium', daily: 'Lượt chạy trong cửa sổ 24 giờ', saved: 'Hồ sơ tác nhân đã lưu', remaining: 'còn lại', cooldown: 'Lượt chạy tiếp theo' },
};
function runText(locale: AppLocale, key: string) { return RUN_COPY[locale]?.[key] ?? RUN_COPY.en[key] ?? key; }

const GOVERNANCE_COPY: Record<AppLocale, Record<string, string>> = {
  en: { title:'Community proposals & voting', description:'Submit agent, Soroban contract, or subscription ideas. Votes are advisory; approved proposals still require review and a separate release gate.', kind:'Proposal type', agent:'AI agent', smart_contract:'Smart contract', subscription:'Subscription', proposalTitle:'Proposal title', summary:'Describe the improvement and expected benefit', submit:'Submit proposal', empty:'No community proposals yet.', for:'Support', against:'Oppose', votes:'Votes', voted:'You voted', open:'Open', risk:'Risk', advisory:'Voting requires four distinct Pioneers and a strict majority. Approval is advisory and does not deploy contracts, activate payments, or run code.', repropose:'Re-propose a revised version', approvedNotExecuted:'Majority approved (minimum four distinct voters). This proposal has not been executed.', ownerReview:'1. Proposal owner confirms scope, ownership and authorization.', securityReview:'2. Independent security review and threat model are recorded.', stagingValidation:'3. Isolated staging tests, rollback path and acceptance evidence are verified.', releaseApproval:'4. Owner gives separate release approval; deployment or payment still follows its own gate.' },
  ar: { title:'مقترحات المجتمع والتصويت', description:'قدّم أفكار الوكلاء أو عقود Soroban أو الاشتراكات. التصويت استشاري؛ والمقترحات المعتمدة تحتاج مراجعة وبوابة إصدار مستقلة.', kind:'نوع المقترح', agent:'وكيل ذكاء اصطناعي', smart_contract:'عقد ذكي', subscription:'اشتراك', proposalTitle:'عنوان المقترح', summary:'اشرح التحسين والفائدة المتوقعة', submit:'إرسال المقترح', empty:'لا توجد مقترحات مجتمعية بعد.', for:'أؤيد', against:'أعارض', votes:'الأصوات', voted:'صوّتّ', open:'مفتوح', risk:'المخاطر', advisory:'يتطلب التصويت أربعة رواد مختلفين وأغلبية صريحة. الموافقة استشارية ولا تنشر العقود ولا تفعّل الدفع ولا تشغّل الشيفرة.', repropose:'إعادة تقديم نسخة منقحة', approvedNotExecuted:'حصل المقترح على أغلبية أربعة مصوتين مختلفين على الأقل، لكنه لم يُنفّذ.', ownerReview:'1. يؤكد مالك المقترح النطاق والملكية والصلاحية.', securityReview:'2. تُسجّل مراجعة أمنية مستقلة ونموذج التهديدات.', stagingValidation:'3. تُتحقق اختبارات بيئة معزولة ومسار الرجوع وأدلة القبول.', releaseApproval:'4. يمنح المالك موافقة إصدار منفصلة؛ ويظل النشر أو الدفع خاضعاً لبوابته المستقلة.' },
  fr: { title:'Propositions et votes communautaires', description:'Proposez des agents, contrats Soroban ou abonnements. Le vote est consultatif; toute approbation exige une revue et une validation de mise en production distinctes.', kind:'Type de proposition', agent:'Agent IA', smart_contract:'Contrat intelligent', subscription:'Abonnement', proposalTitle:'Titre de la proposition', summary:'Décrivez l’amélioration et le bénéfice attendu', submit:'Soumettre', empty:'Aucune proposition pour le moment.', for:'Soutenir', against:'S’opposer', votes:'Votes', voted:'Votre vote', open:'Ouverte', risk:'Risque', advisory:'Le vote exige quatre Pionniers distincts et une majorité stricte. L’approbation reste consultative et ne déploie aucun contrat, n’active aucun paiement et n’exécute aucun code.', repropose:'Soumettre une version révisée', approvedNotExecuted:'Majorité obtenue (au moins quatre votants distincts). La proposition n’a pas été exécutée.', ownerReview:'1. Le propriétaire confirme le périmètre, la propriété et son autorisation.', securityReview:'2. Un examen de sécurité indépendant et un modèle de menace sont consignés.', stagingValidation:'3. Les tests en environnement isolé, le retour arrière et les preuves d’acceptation sont vérifiés.', releaseApproval:'4. Le propriétaire donne une approbation de publication distincte; le déploiement et le paiement gardent leurs propres contrôles.' },
  id: { title:'Usulan dan pemungutan suara komunitas', description:'Ajukan ide agen, kontrak Soroban, atau langganan. Pemungutan suara bersifat konsultatif; persetujuan tetap memerlukan tinjauan dan gerbang rilis terpisah.', kind:'Jenis usulan', agent:'Agen AI', smart_contract:'Kontrak pintar', subscription:'Langganan', proposalTitle:'Judul usulan', summary:'Jelaskan peningkatan dan manfaat yang diharapkan', submit:'Kirim usulan', empty:'Belum ada usulan komunitas.', for:'Dukung', against:'Tolak', votes:'Suara', voted:'Suara Anda', open:'Terbuka', risk:'Risiko', advisory:'Pemungutan suara mensyaratkan empat Pioneer berbeda dan mayoritas ketat. Persetujuan hanya bersifat rekomendasi; tidak menerapkan kontrak, mengaktifkan pembayaran, atau menjalankan kode.', repropose:'Ajukan ulang versi revisi', approvedNotExecuted:'Mayoritas tercapai (minimal empat pemilih berbeda). Usulan ini belum dieksekusi.', ownerReview:'1. Pemilik mengonfirmasi cakupan, kepemilikan, dan otorisasi.', securityReview:'2. Tinjauan keamanan independen dan model ancaman dicatat.', stagingValidation:'3. Uji staging terisolasi, jalur rollback, dan bukti penerimaan diverifikasi.', releaseApproval:'4. Pemilik memberi persetujuan rilis terpisah; deployment dan pembayaran tetap mengikuti gerbang masing-masing.' },
  vi: { title:'Đề xuất và bỏ phiếu cộng đồng', description:'Đề xuất ý tưởng tác nhân, hợp đồng Soroban hoặc gói đăng ký. Bỏ phiếu chỉ mang tính tham khảo; đề xuất được thông qua vẫn cần đánh giá và cổng phát hành riêng.', kind:'Loại đề xuất', agent:'Tác nhân AI', smart_contract:'Hợp đồng thông minh', subscription:'Đăng ký', proposalTitle:'Tiêu đề đề xuất', summary:'Mô tả cải tiến và lợi ích dự kiến', submit:'Gửi đề xuất', empty:'Chưa có đề xuất cộng đồng.', for:'Ủng hộ', against:'Phản đối', votes:'Phiếu', voted:'Bạn đã bỏ phiếu', open:'Đang mở', risk:'Rủi ro', advisory:'Bỏ phiếu cần bốn Pioneer khác nhau và đa số nghiêm ngặt. Phê duyệt chỉ mang tính tư vấn; không triển khai hợp đồng, kích hoạt thanh toán hoặc chạy mã.', repropose:'Gửi lại phiên bản đã chỉnh sửa', approvedNotExecuted:'Đã đạt đa số (ít nhất bốn người bỏ phiếu riêng biệt). Đề xuất chưa được thực thi.', ownerReview:'1. Chủ sở hữu xác nhận phạm vi, quyền sở hữu và ủy quyền.', securityReview:'2. Ghi nhận đánh giá bảo mật độc lập và mô hình mối đe dọa.', stagingValidation:'3. Xác minh thử nghiệm staging cô lập, phương án quay lui và bằng chứng nghiệm thu.', releaseApproval:'4. Chủ sở hữu phê duyệt phát hành riêng; triển khai và thanh toán vẫn có cổng kiểm soát riêng.' },
};
function governanceText(locale: AppLocale, key: string) { return GOVERNANCE_COPY[locale]?.[key] ?? GOVERNANCE_COPY.en[key] ?? key; }

const CATEGORY: Record<string, string> = {
  cybersecurity: 'Cybersecurity', global_intelligence: 'Global intelligence',
  market_research: 'Market research', pi_network: 'Pi network', research: 'Research', other: 'Other',
};
const MANIFESTS: Record<string, Record<string, unknown>> = {
  'cyber-threat-watch': { execution_mode: 'read_only', capabilities: ['read_cisa_kev', 'report_generation'], input_types: ['topic', 'region'], output_types: ['plain_report', 'recommendations'], data_sources: ['CISA_KEV'] },
  'global-disaster-watch': { execution_mode: 'read_only', capabilities: ['read_hazards', 'report_generation'], input_types: ['topic', 'region', 'time_window'], output_types: ['plain_report', 'map_signals'], data_sources: ['USGS', 'NASA_EONET', 'GDACS'] },
  'news-source-verifier': { execution_mode: 'read_only', capabilities: ['read_news', 'report_generation'], input_types: ['topic', 'public_url'], output_types: ['plain_report', 'source_list'], data_sources: ['GDELT_DOC', 'MULTI_PUBLISHER_RSS'] },
  'public-health-watch': { execution_mode: 'read_only', capabilities: ['read_news', 'report_generation'], input_types: ['topic', 'region', 'time_window'], output_types: ['plain_report', 'source_list', 'recommendations'], data_sources: ['WHO_DON'] },
  'space-anomaly-observer': { execution_mode: 'read_only', capabilities: ['read_news', 'report_generation'], input_types: ['topic', 'time_window'], output_types: ['plain_report', 'source_list', 'map_signals'], data_sources: ['NASA_CNEOS_FIREBALLS'] },
  'financial-distress-watch': { execution_mode: 'read_only', capabilities: ['read_news', 'report_generation'], input_types: ['topic', 'sector', 'time_window'], output_types: ['plain_report', 'source_list', 'research_recommendations'], data_sources: ['GDELT_DOC', 'MULTI_PUBLISHER_RSS'] },
  'global-news-trend-watch': { execution_mode: 'read_only', capabilities: ['read_news', 'topic_grouping', 'report_generation'], input_types: ['topic', 'region', 'time_window'], output_types: ['plain_report', 'topic_coverage', 'source_list'], data_sources: ['GDELT_DOC', 'MULTI_PUBLISHER_RSS'] },
  'source-freshness-auditor': { execution_mode: 'read_only', capabilities: ['read_source_registry', 'freshness_audit', 'report_generation'], input_types: ['source_family', 'time_window'], output_types: ['plain_report', 'source_freshness', 'recommendations'], data_sources: ['SOURCE_REGISTRY'] },
};
const CATEGORY_BY_TEMPLATE: Record<string, string> = {
  'cyber-threat-watch': 'cybersecurity',
  'global-disaster-watch': 'global_intelligence',
  'news-source-verifier': 'research',
  'public-health-watch': 'global_intelligence',
  'space-anomaly-observer': 'research',
  'financial-distress-watch': 'market_research',
  'global-news-trend-watch': 'global_intelligence',
  'source-freshness-auditor': 'research',
};
const COPY: Record<string, [string, string]> = {
  title: ['سوق الوكلاء', 'Agent marketplace'],
  subtitle: ['أنشئ وشارك بطاقة وكيلك أو اطلب معاينة عرض من مبدع آخر.', 'Publish an agent listing or preview a creator’s offering.'],
  signIn: ['تسجيل الدخول باستخدام Pi', 'Sign in with Pi'],
  connected: ['تم التحقق من هوية Pi', 'Pi identity verified'],
  create: ['إنشاء وكيل خاص', 'Create a private agent'],
  publish: ['نشر في السوق', 'Publish to marketplace'],
  catalogue: ['سوق المبدعين', 'Creator catalogue'],
  mine: ['إبداعاتي', 'My creations'],
  rentPfos: ['استئجار باستخدام PFOs', 'Rent with PFOs'],
  runRented: ['تشغيل الوكيل المستأجر', 'Run rented agent'],
  rentalConfirm: ['سيتم حرق {amount} من PFOs. يحصل المنشئ على {share}% كرصيد PFO محاسبي داخلي؛ لا يتم سك رمز على السلسلة ولا تحويل Pi. هل تتابع؟', 'This burns {amount} PFOs. The creator receives {share}% as internal PFO accounting credits; no on-chain token is minted and no Pi is transferred. Continue?'],
  loading: ['جارٍ التحميل...', 'Loading...'],
  refresh: ['تحديث', 'Refresh'],
  name: ['اسم الوكيل', 'Agent name'],
  mission: ['المهمة الخاصة', 'Private mission'],
  template: ['القالب', 'Template'],
  publicTitle: ['العنوان العام', 'Public title'],
  summary: ['وصف عام', 'Public summary'],
  category: ['التصنيف', 'Category'],
  pricePfos: ['سعر البائع بوحدة PFOs', 'Seller price in PFOs'],
  algorithmicPricing: ['السعر الخوارزمي', 'Algorithmic price'],
  sellerPricing: ['تحديد سعر البائع (حتى +15%)', 'Seller sets price (max +15%)'],
  referencePrice: ['السعر المرجعي للنظام', 'System reference'],
  creatorShare: ['حصة المنشئ (%)', 'Creator share (%)'],
  walletBalance: ['رصيد PFOs', 'PFO balance'],
  pfoAccrued: ['أرباح PFO المحاسبية المتراكمة', 'Accrued PFO accounting credits'],
  economyUnavailable: ['دفتر الاقتصاد غير منشور بعد؛ لا يمكن الخصم أو التأجير حالياً.', 'The micro-economy ledger is not deployed; PFO rentals are unavailable.'],
  pfoSettlementPaused: ['تسوية الإيجار والبيع بوحدات PFO متوقفة حتى اكتمال التمويل المستقل والمصالحة والموافقة على الإطلاق.', 'PFO rental and sale settlement is disabled until independent funding, reconciliation, and release approval are complete.'],
  noPfoPrice: ['لا يتوفر سعر PFO حالي لهذا العرض.', 'No current PFO price is available for this listing.'],
  noWithdrawals: ['أرصدة PFO هنا محاسبية داخلية فقط؛ السك على السلسلة والسحب غير مفعّلين.', 'PFO credits are internal accounting only; on-chain minting and withdrawals are disabled.'],
  period: ['فترة العرض (معاينة)', 'Listing period (preview only)'],
  license: ['الترخيص', 'Licence'],
  chooseAgent: ['اختر وكيلاً محفوظاً', 'Choose a saved agent'],
  noAgents: ['أنشئ وكيلاً خاصاً أولاً.', 'Create a private agent first.'],
  noListings: ['لا توجد عروض منشورة بعد.', 'No published listings yet.'],
  noMine: ['لم تنشر عروضاً بعد.', 'You have not published any listings yet.'],
  noPayment: ['معاينة فقط: لا دفع ولا منح صلاحية ولا نقل للشيفرة.', 'Preview only: no payment, entitlement, or source-code transfer.'],
  protected: ['الشيفرة والمهمة الخاصة لا تظهر في السوق.', 'Private code and mission details are not exposed in the catalogue.'],
  version: ['الإصدار', 'Version'],
  notReady: ['هذا القالب مخطط أو يتطلب موصلات خارجية ولم يعتمد للنشر.', 'This template is planned or requires external connectors and is not eligible for listing.'],
  success: ['تم حفظ الطلب كمعاينة غير مدفوعة.', 'The request was saved as a non-payment preview.'],
  emptyPrice: ['أدخل سعراً موجباً صحيحاً بوحدة PFOs.', 'Enter a positive integer PFOs price.'],
  marketNote: ['السعر الخوارزمي يعتمد على عبء العمل والطلب خلال 30 يوماً. يستطيع البائع خفض السعر أو زيادته حتى 15% فوق المرجع. أرصدة PFO محاسبية داخلية فقط.', 'Algorithmic price follows measured workload and 30-day demand. Sellers can undercut or add up to 15% above the current reference. PFO credits are internal accounting only.'],
};
function t(key: string, locale: AppLocale) { return getMarketplaceCopy(locale, key) ?? COPY[key]?.[locale === 'ar' ? 0 : 1] ?? key; }

function FieldLabel({ children }: { children: ReactNode }) {
  return <label className="mb-1 block text-xs font-medium text-slate-300">{children}</label>;
}

export default function AgentMarketplacePanel({ locale }: { locale: AppLocale }) {
  const [sdkReady, setSdkReady] = useState(false);
  const [sdkError, setSdkError] = useState('');
  const [token, setToken] = useState('');
  const [username, setUsername] = useState('');
  const [templates, setTemplates] = useState<Template[]>([]);
  const [agents, setAgents] = useState<OwnedAgent[]>([]);
  const [listings, setListings] = useState<Listing[]>([]);
  const [ownListings, setOwnListings] = useState<OwnListing[]>([]);
  const [creatorAssets, setCreatorAssets] = useState<CreatorAsset[]>([]);
  const [creatorRightsAvailable, setCreatorRightsAvailable] = useState<boolean | null>(null);
  const [busy, setBusy] = useState('');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [templateKey, setTemplateKey] = useState('cyber-threat-watch');
  const [agentName, setAgentName] = useState('');
  const [mission, setMission] = useState('');
  const [agentId, setAgentId] = useState('');
  const [publicTitle, setPublicTitle] = useState('');
  const [publicSummary, setPublicSummary] = useState('');
  const [category, setCategory] = useState('cybersecurity');
  const [price, setPrice] = useState('100');
  const [pricingMode, setPricingMode] = useState<'algorithmic' | 'seller'>('algorithmic');
  const [saleEnabled, setSaleEnabled] = useState(false);
  const [salePricingMode, setSalePricingMode] = useState<'algorithmic' | 'seller'>('algorithmic');
  const [salePrice, setSalePrice] = useState('100');
  const [creatorSharePercent, setCreatorSharePercent] = useState('70');
  const [wallet, setWallet] = useState<{ pfos_balance: string; pfo_accrued_earnings: string; approved_prizes_rewards: string } | null>(null);
  const [economyAvailable, setEconomyAvailable] = useState<boolean | null>(null);
  const [marketplaceSettlementEnabled, setMarketplaceSettlementEnabled] = useState(false);
  const [period, setPeriod] = useState('per_run');
  const [license, setLicense] = useState('rental_access_only');
  const [rentalReceipts, setRentalReceipts] = useState<RentalReceipt[]>([]);
  const [rentalPreviews, setRentalPreviews] = useState<Record<string, RentalPreview>>({});
  const [runResult, setRunResult] = useState<AgentRunResult | null>(null);
  const [quota, setQuota] = useState<WorkbenchQuota | null>(null);
  const [proposals, setProposals] = useState<Proposal[]>([]);
  const [proposalKind, setProposalKind] = useState<Proposal['kind']>('agent');
  const [proposalTitle, setProposalTitle] = useState('');
  const [proposalSummary, setProposalSummary] = useState('');
  const agentBundleInputRef = useRef<HTMLInputElement>(null);
  const proposalFormRef = useRef<HTMLFormElement>(null);

  const eligibleTemplates = useMemo(
    () => templates.filter((item) => item.mainnet_enabled === true && ['prototype', 'demo'].includes(item.capability_level) && !item.requires_external_credentials && Boolean(MANIFESTS[item.template_key])),
    [templates],
  );
  const eligibleAgents = useMemo(
    () => agents.filter((agent) => eligibleTemplates.some((template) => template.template_key === agent.template_key) && agent.status === 'active'),
    [agents, eligibleTemplates],
  );

  async function call(accessToken: string, action: string, payload: Record<string, unknown> = {}) {
    const response = await fetch('/api/agents/workbench', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + accessToken },
      body: JSON.stringify({ action, ...payload }),
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok || data.ok !== true) throw new Error(typeof data.error === 'string' ? data.error : 'Marketplace request failed.');
    return data;
  }

  async function refresh(accessToken = token) {
    if (!accessToken) return;
    setBusy('refresh');
    setError('');
    try {
      const [boot, market, mine] = await Promise.all([
        call(accessToken, 'bootstrap'),
        call(accessToken, 'marketplace_browse'),
        call(accessToken, 'marketplace_my_listings'),
      ]);
      setTemplates(boot.templates || []);
      setQuota(boot.limits || null);
      setProposals(boot.proposals || []);
      setAgents(boot.agents || []);
      setListings(market.listings || []);
      setOwnListings(mine.listings || []);
      try {
        const [economy, rentals] = await Promise.all([
          call(accessToken, 'micro_economy_wallet'),
          call(accessToken, 'marketplace_my_rentals'),
        ]);
        setWallet(economy.wallet || null);
        setMarketplaceSettlementEnabled(economy.marketplaceSettlementEnabled === true);
        setRentalReceipts(rentals.rentals || []);
        setEconomyAvailable(true);
        try {
          const savedPreviews = await call(accessToken, 'marketplace_my_rental_previews');
          const previewMap: Record<string, RentalPreview> = {};
          for (const preview of savedPreviews.previews || []) {
            if (typeof preview.listingId === 'string' && !previewMap[preview.listingId]) {
              previewMap[preview.listingId] = {
                id: String(preview.id),
                listingId: preview.listingId,
                title: typeof preview.title === 'string' ? preview.title : undefined,
                listingStatus: typeof preview.listingStatus === 'string' ? preview.listingStatus : undefined,
                version: Number(preview.version),
                status: String(preview.status),
                paymentState: String(preview.paymentState),
                entitlementGranted: preview.entitlementGranted === true,
                createdAt: String(preview.createdAt),
              };
            }
          }
          setRentalPreviews(previewMap);
        } catch {
          setRentalPreviews({});
        }
      } catch {
        setWallet(null);
        setMarketplaceSettlementEnabled(false);
        setRentalReceipts([]);
        setEconomyAvailable(false);
      }

      // The rights registry has its own migration lifecycle. If it is not live yet,
      // keep all existing creator marketplace functionality available.
      try {
        const rights = await call(accessToken, 'creator_assets_list');
        setCreatorAssets(rights.assets || []);
        setCreatorRightsAvailable(true);
      } catch {
        setCreatorAssets([]);
        setCreatorRightsAvailable(false);
      }
      if (!agentId && boot.agents?.[0]) setAgentId(boot.agents[0].id);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Could not load marketplace data.');
    } finally {
      setBusy('');
    }
  }

  useEffect(() => {
    let active = true;
    let attempts = 0;
    const timer = window.setInterval(() => {
      attempts += 1;
      if (!window.Pi) {
        if (attempts >= 40) {
          window.clearInterval(timer);
          if (active) setSdkError(t('piBrowserRequired', locale));
        }
        return;
      }
      window.clearInterval(timer);
      void initializePiSdk()
        .then(() => { if (active) setSdkReady(true); })
        .catch((reason: unknown) => { if (active) setSdkError(reason instanceof Error ? reason.message : 'Pi SDK could not initialize.'); });
    }, 250);
    return () => { active = false; window.clearInterval(timer); };
  }, [locale]);

  async function signIn() {
    const pi = window.Pi as (Window['Pi'] & { authenticate: (scopes: string[]) => Promise<AuthResult> }) | undefined;
    if (!pi || !sdkReady) return;
    setBusy('auth'); setError(''); setNotice('');
    try {
      const auth = await pi.authenticate(['username']);
      const verified = await fetch('/api/pi/auth', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + auth.accessToken },
        body: JSON.stringify({ accessToken: auth.accessToken }),
      });
      const identity = await verified.json();
      if (!verified.ok || identity.authenticated !== true) throw new Error(identity.error || 'Pi identity verification failed.');
      setToken(auth.accessToken);
      setUsername(identity.user?.username || 'Pi Pioneer');
      await refresh(auth.accessToken);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Pi authentication failed.');
    } finally {
      setBusy('');
    }
  }

  async function createAgent(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!token) return;
    setBusy('create'); setError(''); setNotice('');
    try {
      const result = await call(token, 'create_agent', { templateKey, name: agentName, mission, locale });
      setAgentName(''); setMission(''); setAgentId(result.agent.id);
      await refresh(token);
      setNotice(t('agentSavedNotice', locale));
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Agent creation failed.');
    } finally {
      setBusy('');
    }
  }

  async function publish(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!token || !agentId) return;
    const pricePfos = pricingMode === 'seller' ? parsePfos(price) : null;
    const salePricePfos = saleEnabled && salePricingMode === 'seller' ? parsePfos(salePrice) : null;
    const creatorShare = /^(?:0|[1-9][0-9]?)$/.test(creatorSharePercent) ? Number(creatorSharePercent) : NaN;
    if ((pricingMode === 'seller' && pricePfos === null) || (saleEnabled && salePricingMode === 'seller' && salePricePfos === null) || !Number.isInteger(creatorShare) || creatorShare < 0 || creatorShare > 100) {
      setError(t('emptyPrice', locale)); return;
    }
    if (!economyAvailable) {
      setError(t('economyUnavailable', locale)); return;
    }
    const agent = agents.find((item) => item.id === agentId);
    const manifest = agent ? MANIFESTS[agent.template_key] : null;
    if (!manifest) { setError(t('notReady', locale)); return; }
    setBusy('publish'); setError(''); setNotice('');
    try {
      await call(token, 'marketplace_publish', {
        agentId, title: publicTitle, summary: publicSummary, category,
        pricingMode, pricePfos, creatorSharePercent: creatorShare,
        saleEnabled, salePricingMode, salePricePfos,
        billingPeriod: period, license, capabilityManifest: manifest,
      });
      await refresh(token);
      setNotice(t('publishedNotice', locale));
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Could not publish the listing.');
    } finally {
      setBusy('');
    }
  }

  async function testAgent() {
    if (!token || !agentId) return;
    setBusy('test'); setError(''); setNotice(''); setRunResult(null);
    try {
      const result = await call(token, 'run_agent', { agentId, locale });
      setRunResult(result as AgentRunResult);
      if (result.limits) setQuota(result.limits as WorkbenchQuota);
      setNotice(t('simulationNotice', locale));
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Agent test failed.');
    } finally {
      setBusy('');
    }
  }

  async function downloadAgentBundle() {
    const selected = eligibleAgents.find((item) => item.id === agentId);
    if (!selected) {
      setError(locale === 'ar' ? 'اختر وكيلاً معتمداً لتصديره.' : 'Select an approved agent to export.');
      return;
    }
    try {
      const bundle = createAgentBundle(selected);
      const blob = new Blob([JSON.stringify(bundle, null, 2)], { type: 'application/json;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement('a');
      const safeName = selected.name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'agent';
      anchor.href = url;
      anchor.download = `foresight-agent-${safeName}.json`;
      anchor.rel = 'noopener';
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 1500);
      setError('');
      setNotice(locale === 'ar'
        ? 'تم تصدير حزمة الوكيل. الملف يتضمن مهمته؛ شاركه فقط مع من تثق به.'
        : 'Agent bundle exported. It includes the private mission; share it only with people you trust.');
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Agent export failed.');
    }
  }

  async function importAgentBundle(event: ChangeEvent<HTMLInputElement>) {
    const input = event.currentTarget;
    const file = input.files?.[0];
    if (!file) return;
    if (!token) {
      setError(locale === 'ar' ? 'سجّل الدخول باستخدام Pi قبل استيراد الوكيل.' : 'Sign in with Pi before importing an agent.');
      input.value = '';
      return;
    }
    if (file.size > MAX_AGENT_BUNDLE_BYTES) {
      setError(locale === 'ar' ? 'يجب ألا يتجاوز ملف الوكيل 64 كيلوبايت.' : 'Agent bundles must be 64 KB or smaller.');
      input.value = '';
      return;
    }

    setBusy('import');
    setError('');
    setNotice('');
    try {
      const profile = parseAgentBundle(await file.text());
      const approved = eligibleTemplates.some((item) =>
        item.template_key === profile.templateKey &&
        item.mainnet_enabled === true &&
        ['prototype', 'demo'].includes(item.capability_level) &&
        item.requires_external_credentials === false
      );
      if (!approved) {
        throw new Error(locale === 'ar'
          ? 'هذا القالب غير معتمد حالياً للتشغيل الآمن في مساحة العمل.'
          : 'This template is not currently approved for the safe workbench.');
      }
      const result = await call(token, 'create_agent', {
        templateKey: profile.templateKey,
        name: profile.name,
        mission: profile.mission,
        locale,
      });
      setAgentId(result.agent.id);
      await refresh(token);
      setAgentId(result.agent.id);
      setNotice(locale === 'ar'
        ? 'تم استيراد الوكيل إلى مساحة العمل الخاصة. سيعمل ضمن القالب المعتمد ومحاكاة القراءة فقط.'
        : 'Agent imported into your private workspace. It runs only through its approved template and read-only simulation.');
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Agent import failed.');
    } finally {
      setBusy('');
      input.value = '';
    }
  }

  async function registerCreatorAsset(selectedAgentId: string): Promise<void> {
    if (!token) throw new Error('Sign in with Pi before recording ownership.');
    if (!creatorRightsAvailable) throw new Error('The ownership registry migration is not available yet.');
    setBusy('creator:register');
    try {
      await call(token, 'creator_asset_register', { agentId: selectedAgentId });
      await refresh(token);
    } finally {
      setBusy('');
    }
  }

  async function withdrawCreatorAsset(assetId: string): Promise<void> {
    if (!token || !creatorRightsAvailable) throw new Error('Ownership registry is not available.');
    setBusy('creator:withdraw');
    try {
      await call(token, 'creator_asset_withdraw', { assetId });
      await refresh(token);
    } finally {
      setBusy('');
    }
  }

  async function updateCreatorPermission(assetId: string, scope: CreatorAssetPermissionScope, granted: boolean): Promise<void> {
    if (!token) throw new Error('Sign in with Pi before changing permissions.');
    setBusy('creator:permission');
    try {
      await call(token, 'creator_asset_permission_set', { assetId, scope, granted });
      await refresh(token);
    } finally {
      setBusy('');
    }
  }

  function reProposeProposal(proposal: Proposal) {
    setProposalKind(proposal.kind);
    setProposalTitle(("Revision: " + proposal.title).slice(0, 120));
    setProposalSummary(
      ("Revised version of proposal " + proposal.id + ". Original proposal: " + proposal.summary +
        "\n\nRevised scope, changes and rationale: ").slice(0, 1900),
    );
    proposalFormRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    setNotice(governanceText(locale, 'repropose'));
    setError('');
  }

  async function submitProposal(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!token) return;
    setBusy('proposal'); setError(''); setNotice('');
    try {
      await call(token, 'create_proposal', { kind: proposalKind, title: proposalTitle, summary: proposalSummary, riskLabel: 'unassessed' });
      setProposalTitle(''); setProposalSummary('');
      await refresh(token);
      setNotice(t('proposalNotice', locale));
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Proposal submission failed.');
    } finally { setBusy(''); }
  }

  async function voteProposal(proposalId: string, vote: 'for' | 'against') {
    if (!token) return;
    setBusy('vote:' + proposalId); setError(''); setNotice('');
    try {
      await call(token, 'vote', { proposalId, vote });
      await refresh(token);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Vote could not be recorded.');
    } finally { setBusy(''); }
  }

  async function saveRentalPreview(listing: Listing) {
    if (!token || listing.status !== 'published' || !listing.pricePfos || rentalPreviews[listing.id]) return;
    setBusy('preview:' + listing.id); setError(''); setNotice('');
    try {
      const result = await call(token, 'marketplace_rent_preview', {
        listingId: listing.id,
        idempotencyKey: crypto.randomUUID(),
      });
      if (!result.intent || result.intent.entitlementGranted !== false || result.intent.paymentState !== 'not_started') {
        throw new Error('The rental preview returned an unexpected payment or entitlement state.');
      }
      setRentalPreviews((current) => ({
        ...current,
        [listing.id]: {
          id: String(result.intent.id),
          listingId: String(result.intent.listingId),
          version: Number(result.intent.version),
          status: String(result.intent.status),
          paymentState: String(result.intent.paymentState),
          entitlementGranted: result.intent.entitlementGranted === true,
          createdAt: String(result.intent.createdAt),
        },
      }));
      setNotice(t('previewSavedStatus', locale));
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'The rental preview could not be saved.');
    } finally {
      setBusy('');
    }
  }

  async function rentWithPfos(listing: Listing) {
    if (!token || !economyAvailable || !marketplaceSettlementEnabled || !wallet || !listing.pricePfos) return;
    const balance = BigInt(wallet.pfos_balance || '0');
    const pricePfos = BigInt(listing.pricePfos);
    if (balance < pricePfos) {
      setError('Insufficient PFO balance. PFO top-up is not enabled yet.');
      return;
    }
    const creatorPercent = listing.creatorShareBps === null ? 70 : listing.creatorShareBps / 100;
    const confirmText = t('rentalConfirm', locale)
      .replace('{amount}', listing.pricePfos)
      .replace('{share}', String(creatorPercent));
    const confirmed = window.confirm(confirmText);
    if (!confirmed) return;
    setBusy('rent:' + listing.id); setError(''); setNotice('');
    try {
      const result = await call(token, 'marketplace_rent_pfos', {
        listingId: listing.id, idempotencyKey: crypto.randomUUID(),
      });
      if (result.settlement) {
        setRentalReceipts((current) => [{ ...result.settlement, title: listing.title }, ...current].slice(0, 10));
      }
      await refresh(token);
      setNotice('PFO points were burned and the creator received an internal PFO accounting credit. No on-chain mint or Pi transfer occurred.');
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'PFO rental failed.');
    } finally {
      setBusy('');
    }
  }


  async function purchaseWithPfos(listing: Listing) {
    if (!token || !economyAvailable || !marketplaceSettlementEnabled || !wallet || !listing.saleEnabled || !listing.salePricePfos) return;
    const balance = BigInt(wallet.pfos_balance || '0');
    const pricePfos = BigInt(listing.salePricePfos);
    if (balance < pricePfos) {
      setError('Insufficient PFO balance. PFO top-up is not enabled yet.');
      return;
    }
    const confirmText = t('saleConfirm', locale).replace('{amount}', listing.salePricePfos);
    if (!window.confirm(confirmText)) return;
    setBusy('buy:' + listing.id); setError(''); setNotice('');
    try {
      await call(token, 'marketplace_buy_pfos', {
        listingId: listing.id,
        idempotencyKey: crypto.randomUUID(),
      });
      await refresh(token);
      setNotice(t('saleNotice', locale));
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'PFO purchase failed.');
    } finally {
      setBusy('');
    }
  }


  async function runRentedAgent(receipt: RentalReceipt) {
    if (!token || !receipt.listing_id) return;
    setBusy('run-rental:' + receipt.listing_id);
    setError('');
    setNotice('');
    setRunResult(null);
    try {
      const result = await call(token, 'run_agent', { listingId: receipt.listing_id, locale });
      setRunResult(result as AgentRunResult);
      setNotice('Rented agent completed a read-only simulation using your active rental entitlement.');
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'The rented agent could not be run.');
    } finally {
      setBusy('');
    }
  }

  return (
    <section id="agent-marketplace" aria-labelledby="agent-marketplace-title" className="mx-4 my-4 rounded-2xl border border-violet-400/20 bg-[#0B1220] p-4 shadow-xl md:mx-6 md:p-6">
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-start gap-3">
          <span className="rounded-xl border border-violet-300/20 bg-violet-300/10 p-3 text-violet-200"><Store className="h-6 w-6" aria-hidden="true" /></span>
          <div><h2 id="agent-marketplace-title" className="text-lg font-bold text-white">{t('title', locale)}</h2><p className="mt-1 max-w-3xl text-sm leading-6 text-white/60">{t('subtitle', locale)}</p></div>
        </div>
        <button type="button" onClick={() => void refresh()} disabled={!token || Boolean(busy)} className="inline-flex items-center gap-2 rounded-lg border border-white/10 px-3 py-2 text-xs text-slate-200 disabled:opacity-40">
          <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />{t('refresh', locale)}
        </button>
      </header>
      <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-white/10 bg-white/[0.03] p-3">
        <div className="flex items-center gap-2 text-sm text-white/75"><LockKeyhole className="h-4 w-4 text-violet-200" aria-hidden="true" />{token ? t('connected', locale) + ' · ' + username : t('signIn', locale)}</div>
        {!token && <button type="button" onClick={() => void signIn()} disabled={!sdkReady || Boolean(busy)} className="rounded-lg bg-violet-500 px-4 py-2 text-xs font-bold text-white disabled:opacity-40">{busy === 'auth' ? (t('verifying', locale)) : t('signIn', locale)}</button>}
      </div>
      {sdkError && <p className="mt-3 text-xs text-amber-200/80">{sdkError}</p>}
      {error && <p role="alert" className="mt-3 rounded-lg border border-rose-400/20 bg-rose-400/5 p-3 text-sm text-rose-200"><AlertCircle className="mr-2 inline h-4 w-4" />{error}</p>}
      {notice && <p role="status" className="mt-3 rounded-lg border border-emerald-400/20 bg-emerald-400/5 p-3 text-sm text-emerald-100"><CheckCircle2 className="mr-2 inline h-4 w-4" />{notice}</p>}

      {token && <div className="mt-3 rounded-xl border border-white/10 bg-white/[0.03] p-3 text-xs text-slate-300">
        {economyAvailable && wallet ? <>
          <span>{t('walletBalance', locale)}: <strong className="text-white">{wallet.pfos_balance} PFOs</strong></span>
          <span className="mx-2 text-white/30">·</span>
          <span>{t('pfoAccrued', locale)}: <strong className="text-white">{wallet.pfo_accrued_earnings || '0'} PFO</strong></span>
          <p className="mt-1 text-[10px] text-amber-200/80">{t('noWithdrawals', locale)}</p>
          {!marketplaceSettlementEnabled && <p className="mt-1 text-[10px] text-amber-200/80">{t('pfoSettlementPaused', locale)}</p>}
        </> : <p className="text-amber-200/80">{t('economyUnavailable', locale)}</p>}
      </div>}
      <div className="mt-4 grid gap-4 xl:grid-cols-2">
        <div className="space-y-4">
          <div className="rounded-xl border border-white/10 bg-black/20 p-4">
            <div className="mb-3 flex items-center gap-2"><Bot className="h-4 w-4 text-cyan-200" /><h3 className="text-sm font-bold text-white">{t('create', locale)}</h3></div>
            <form onSubmit={createAgent} className="space-y-3">
              <div><FieldLabel>{t('template', locale)}</FieldLabel><select value={templateKey} onChange={(event) => { setTemplateKey(event.target.value); setCategory(CATEGORY_BY_TEMPLATE[event.target.value] || 'research'); }} disabled={!token || Boolean(busy)} className="w-full rounded-lg border border-white/10 bg-slate-950 px-3 py-2 text-xs text-white">
                {eligibleTemplates.map((item) => <option key={item.template_key} value={item.template_key}>{item.name} · {item.capability_level}</option>)}
              </select>{eligibleTemplates.length === 0 && <p className="mt-1 text-xs text-amber-200">{t('notReady', locale)}</p>}</div>
              <div><FieldLabel>{t('name', locale)}</FieldLabel><input required minLength={2} maxLength={80} value={agentName} onChange={(event) => setAgentName(event.target.value)} disabled={!token || Boolean(busy)} className="w-full rounded-lg border border-white/10 bg-slate-950 px-3 py-2 text-xs text-white" /></div>
              <div><FieldLabel>{t('mission', locale)}</FieldLabel><textarea required minLength={5} maxLength={1200} rows={3} value={mission} onChange={(event) => setMission(event.target.value)} disabled={!token || Boolean(busy)} className="w-full rounded-lg border border-white/10 bg-slate-950 px-3 py-2 text-xs text-white" /></div>
              <p className="text-[11px] leading-5 text-slate-400">{t('protected', locale)}</p>
              <button type="submit" disabled={!token || Boolean(busy) || !eligibleTemplates.some((item) => item.template_key === templateKey)} className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-cyan-600 px-3 py-2.5 text-xs font-semibold text-white disabled:opacity-40"><Plus className="h-4 w-4" />{busy === 'create' ? (t('saving', locale)) : t('create', locale)}</button>
            </form>
            <div className="mt-3 grid grid-cols-2 gap-2">
              <input
                ref={agentBundleInputRef}
                type="file"
                accept=".json,application/json"
                className="sr-only"
                aria-label={locale === 'ar' ? 'استيراد حزمة وكيل JSON' : 'Import agent JSON bundle'}
                onChange={(event) => void importAgentBundle(event)}
              />
              <button type="button" onClick={() => agentBundleInputRef.current?.click()} disabled={!token || Boolean(busy)} className="inline-flex items-center justify-center gap-2 rounded-lg border border-cyan-300/25 px-3 py-2 text-[11px] font-semibold text-cyan-100 disabled:opacity-40">
                <FileUp className="h-3.5 w-3.5" />{busy === 'import' ? (locale === 'ar' ? 'جارٍ الاستيراد…' : 'Importing…') : (locale === 'ar' ? 'استيراد JSON' : 'Import JSON')}
              </button>
              <button type="button" onClick={() => void downloadAgentBundle()} disabled={!token || !eligibleAgents.some((item) => item.id === agentId) || Boolean(busy)} className="inline-flex items-center justify-center gap-2 rounded-lg border border-violet-300/25 px-3 py-2 text-[11px] font-semibold text-violet-100 disabled:opacity-40">
                <Download className="h-3.5 w-3.5" />{locale === 'ar' ? 'تصدير الوكيل المحدد' : 'Export selected'}
              </button>
            </div>
            <p className="mt-2 text-[10px] leading-4 text-slate-400">
              {locale === 'ar'
                ? 'حزم JSON تنقل القالب المعتمد والاسم والمهمة فقط. لا تتضمن مفاتيح أو شيفرة قابلة للتنفيذ؛ والاستيراد يرفض القوالب غير المعتمدة. تتضمن الحزمة نص المهمة الخاصة.'
                : 'JSON bundles contain only an approved template key, name and mission. No keys or executable code are included; imports reject unapproved templates. The bundle includes the private mission text.'}
            </p>
          </div>

          <div className="rounded-xl border border-cyan-300/20 bg-cyan-300/[0.035] p-4">
            <div className="mb-2 flex items-center gap-2"><Bot className="h-4 w-4 text-cyan-200" /><h3 className="text-sm font-bold text-white">{runText(locale, 'title')}</h3></div>
            {quota && <div className="mb-3 grid gap-2 sm:grid-cols-2">
              <div className="rounded-lg border border-white/10 bg-black/25 p-2.5">
                <p className="text-[10px] text-slate-400">{runText(locale, 'daily')}</p>
                <p className="mt-1 text-sm font-semibold text-white tabular-nums">{quota.dailyRuns.used}/{quota.dailyRuns.limit}</p>
                <p className="text-[10px] text-cyan-100/75">{quota.dailyRuns.remaining} {runText(locale, 'remaining')}</p>
                {quota.dailyRuns.cooldownUntil && <p className="mt-1 text-[10px] text-slate-500">{runText(locale, 'cooldown')}: {new Date(quota.dailyRuns.cooldownUntil).toLocaleTimeString(locale)}</p>}
              </div>
              <div className="rounded-lg border border-white/10 bg-black/25 p-2.5">
                <p className="text-[10px] text-slate-400">{runText(locale, 'saved')}</p>
                <p className="mt-1 text-sm font-semibold text-white tabular-nums">{quota.savedAgents.used}/{quota.savedAgents.limit}</p>
                <p className="text-[10px] text-cyan-100/75">{quota.savedAgents.remaining} {runText(locale, 'remaining')}</p>
              </div>
            </div>}
            <label className="mb-2 block text-xs text-slate-300">{runText(locale, 'choose')}</label>
            <select value={agentId} onChange={(event) => { setAgentId(event.target.value); setRunResult(null); }} disabled={!token || Boolean(busy) || eligibleAgents.length === 0} className="w-full rounded-lg border border-white/10 bg-slate-950 px-3 py-2 text-xs text-white">
              {eligibleAgents.map((item) => <option key={item.id} value={item.id}>{item.name} · {item.template_key}</option>)}
            </select>
            {eligibleAgents.length === 0 && <p className="mt-2 text-xs text-amber-200">{runText(locale, 'empty')}</p>}
            <button type="button" onClick={() => void testAgent()} disabled={!token || !agentId || Boolean(busy) || eligibleAgents.length === 0} className="mt-3 w-full rounded-lg bg-cyan-700 px-3 py-2.5 text-xs font-semibold text-white disabled:opacity-40">{busy === 'test' ? (t('testing', locale)) : runText(locale, 'run')}</button>
            <p className="mt-2 text-[10px] leading-4 text-cyan-100/70">{runText(locale, 'safety')}</p>
            {runResult && <div className="mt-3 rounded-lg border border-white/10 bg-black/30 p-3 text-xs text-slate-200">
              <p className="font-semibold text-white">{runText(locale, 'result')}</p>
              <p className="mt-1">{runText(locale, 'status')}: {runResult.result?.status ?? runResult.run?.run_status ?? runText(locale, 'unavailable')}</p>
              <p>{runText(locale, 'findings')}: {Array.isArray(runResult.result?.findings) ? runResult.result.findings.length : 0}</p>
              <p>{runText(locale, 'risk')}: {typeof runResult.result?.riskScore === 'number' ? runResult.result.riskScore : runText(locale, 'unavailable')}</p>
              {runResult.result?.summary && <p className="mt-2 leading-5 text-slate-300">{runResult.result.summary}</p>}
              <p className="mt-2 text-[10px] text-slate-500">{runResult.run?.execution_mode ?? 'simulation'} · {runResult.run?.created_at ? new Date(runResult.run.created_at).toLocaleString(locale) : ''}</p>
            </div>}
          </div>

          <div className="rounded-xl border border-white/10 bg-black/20 p-4">
            <div className="mb-3 flex items-center gap-2"><Tag className="h-4 w-4 text-violet-200" /><h3 className="text-sm font-bold text-white">{t('publish', locale)}</h3></div>
            <form onSubmit={publish} className="space-y-3">
              <div><FieldLabel>{t('chooseAgent', locale)}</FieldLabel><select value={agentId} onChange={(event) => setAgentId(event.target.value)} disabled={!token || Boolean(busy) || eligibleAgents.length === 0} className="w-full rounded-lg border border-white/10 bg-slate-950 px-3 py-2 text-xs text-white">
                {eligibleAgents.map((item) => <option key={item.id} value={item.id}>{item.name} · {item.template_key}</option>)}
              </select>{eligibleAgents.length === 0 && <p className="mt-1 text-xs text-amber-200">{t('noAgents', locale)}</p>}</div>
              <div><FieldLabel>{t('publicTitle', locale)}</FieldLabel><input value={publicTitle} onChange={(event) => setPublicTitle(event.target.value)} required minLength={3} maxLength={80} disabled={!token || !agentId || Boolean(busy)} className="w-full rounded-lg border border-white/10 bg-slate-950 px-3 py-2 text-xs text-white" /></div>
              <div><FieldLabel>{t('summary', locale)}</FieldLabel><textarea value={publicSummary} onChange={(event) => setPublicSummary(event.target.value)} required minLength={20} maxLength={600} rows={3} disabled={!token || !agentId || Boolean(busy)} className="w-full rounded-lg border border-white/10 bg-slate-950 px-3 py-2 text-xs text-white" /></div>
              <div className="grid grid-cols-2 gap-2">
                <div><FieldLabel>{t('category', locale)}</FieldLabel><select value={category} onChange={(event) => setCategory(event.target.value)} disabled={!token || Boolean(busy)} className="w-full rounded-lg border border-white/10 bg-slate-950 px-2 py-2 text-xs text-white">{Object.entries(CATEGORY).map(([key]) => <option key={key} value={key}>{t('category_' + key, locale)}</option>)}</select></div>
                <div><FieldLabel>{locale === 'ar' ? 'طريقة التسعير' : 'Pricing mode'}</FieldLabel><select value={pricingMode} onChange={(event) => setPricingMode(event.target.value as 'algorithmic' | 'seller')} disabled={!token || Boolean(busy)} className="w-full rounded-lg border border-white/10 bg-slate-950 px-2 py-2 text-xs text-white"><option value="algorithmic">{t('algorithmicPricing', locale)}</option><option value="seller">{t('sellerPricing', locale)}</option></select></div>
              </div>
              {pricingMode === 'seller' && <div><FieldLabel>{t('pricePfos', locale)}</FieldLabel><input inputMode="numeric" value={price} onChange={(event) => setPrice(event.target.value)} disabled={!token || Boolean(busy)} className="w-full rounded-lg border border-white/10 bg-slate-950 px-2 py-2 text-xs text-white" /><p className="mt-1 text-[10px] text-slate-400">{locale === 'ar' ? 'يجب ألا يتجاوز السعر 115% من المرجع الخوارزمي الحالي.' : 'Effective price is auto-capped at 115% of the current reference.'}</p></div>}
              <div><FieldLabel>{t('creatorShare', locale)}</FieldLabel><input type="number" inputMode="numeric" min={0} max={100} step={1} value={creatorSharePercent} onChange={(event) => setCreatorSharePercent(event.target.value)} disabled={!token || Boolean(busy)} className="w-full rounded-lg border border-white/10 bg-slate-950 px-2 py-2 text-xs text-white" /></div>
              <div className="grid grid-cols-2 gap-2">
                <div><FieldLabel>{t('period', locale)}</FieldLabel><select value={period} onChange={(event) => setPeriod(event.target.value)} disabled={!token || Boolean(busy)} className="w-full rounded-lg border border-white/10 bg-slate-950 px-2 py-2 text-xs text-white"><option value="per_run">{t('perRun', locale)}</option><option value="weekly">{t('weeklyPreview', locale)}</option><option value="monthly">{t('monthlyPreview', locale)}</option></select></div>
                <div><FieldLabel>{t('license', locale)}</FieldLabel><select value={license} onChange={(event) => setLicense(event.target.value)} disabled={!token || Boolean(busy)} className="w-full rounded-lg border border-white/10 bg-slate-950 px-2 py-2 text-xs text-white"><option value="rental_access_only">{t('rentalLicense', locale)}</option><option value="personal_use_rental">{t('personalLicense', locale)}</option><option value="commercial_use_rental">{t('commercialLicense', locale)}</option></select></div>
              </div>
              <div className="rounded-lg border border-amber-300/15 bg-amber-300/[0.025] p-3">
                <label className="flex items-center gap-2 text-xs text-amber-100"><input type="checkbox" checked={saleEnabled} onChange={(event) => setSaleEnabled(event.target.checked)} disabled={!token || Boolean(busy)} />{t('saleEnabled', locale)}</label>
                <p className="mt-1 text-[10px] leading-4 text-slate-400">{t('saleConsentRequired', locale)}</p>
                {saleEnabled && <div className="mt-2 grid grid-cols-1 gap-2">
                  <div><FieldLabel>{t('salePricingMode', locale)}</FieldLabel><select value={salePricingMode} onChange={(event) => setSalePricingMode(event.target.value as 'algorithmic' | 'seller')} disabled={!token || Boolean(busy)} className="w-full rounded-lg border border-white/10 bg-slate-950 px-2 py-2 text-xs text-white"><option value="algorithmic">{t('algorithmicPricing', locale)}</option><option value="seller">{t('sellerPricing', locale)}</option></select></div>
                  {salePricingMode === 'seller' && <div><FieldLabel>{t('salePrice', locale)}</FieldLabel><input inputMode="numeric" value={salePrice} onChange={(event) => setSalePrice(event.target.value)} disabled={!token || Boolean(busy)} className="w-full rounded-lg border border-white/10 bg-slate-950 px-2 py-2 text-xs text-white" /><p className="mt-1 text-[10px] text-slate-400">{locale === 'ar' ? 'يُخفّض السعر تلقائياً إذا تجاوز 115% من المرجع.' : 'The effective price is automatically capped at 115% of the current system reference.'}</p></div>}
                </div>}
              </div>
              <p className="text-[10px] leading-4 text-white/40">{t('marketNote', locale)}</p>
              <button type="submit" disabled={!token || !economyAvailable || Boolean(busy) || !agentId || (pricingMode === 'seller' && parsePfos(price) === null) || (saleEnabled && salePricingMode === 'seller' && parsePfos(salePrice) === null) || !/^(?:0|[1-9][0-9]?)$/.test(creatorSharePercent) || Number(creatorSharePercent) > 100} className="w-full rounded-lg bg-violet-600 px-3 py-2.5 text-xs font-semibold text-white disabled:opacity-40">{busy === 'publish' ? (t('publishing', locale)) : t('publish', locale)}</button>
            </form>
          </div>
        </div>

        <div className="space-y-4">
          <div className="rounded-xl border border-white/10 bg-black/20 p-4">
            <div className="mb-3 flex items-center gap-2"><ShoppingBag className="h-4 w-4 text-emerald-200" /><h3 className="text-sm font-bold text-white">{t('catalogue', locale)}</h3></div>
            <p className="mb-3 text-[11px] text-slate-400">{t('protected', locale)} {t('listingMetadata', locale)}</p>
            <div className="space-y-3">
              {listings.map((item) => {
                const allocation = item.pricePfos
                  ? calculateRentalAllocation(item.pricePfos, item.creatorShareBps ?? 7000)
                  : null;
                const preview = rentalPreviews[item.id];
                return <article key={item.id} className="rounded-lg border border-white/10 bg-slate-950/80 p-3">
                  <div className="flex flex-wrap items-start justify-between gap-2"><div className="min-w-0"><h4 className="font-semibold text-white">{item.title}</h4><p className="mt-1 text-xs leading-5 text-slate-400">{item.summary}</p></div><span className="rounded-full border border-cyan-300/20 px-2 py-1 text-[10px] text-cyan-100">{item.capabilityLevel}</span></div>
                  <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-slate-300"><span><Wallet className="mr-1 inline h-3 w-3" />{item.pricePfos ? item.pricePfos + ' PFOs · ' + (item.pricingMode === 'algorithmic' ? t('algorithmicPricing', locale) : t('sellerPricing', locale)) + ' · ' + t('referencePrice', locale) + ': ' + (item.referencePricePfos || '—') : t('noPfoPrice', locale)}</span>{item.saleEnabled && item.salePricePfos && <span className="text-amber-100">{t('buyPfos', locale)}: {item.salePricePfos} PFOs</span>}<span><BadgeCheck className="mr-1 inline h-3 w-3" />{item.creatorLabel}</span><span>Creator {item.creatorShareBps === null ? '—' : (item.creatorShareBps / 100) + '%'}</span><span>{t('version', locale)} {item.version}</span><span>{t(item.billingPeriod === 'per_run' ? 'perRun' : item.billingPeriod === 'weekly' ? 'weeklyPreview' : 'monthlyPreview', locale)}</span></div>
                  {allocation && <div className="mt-3 rounded-lg border border-cyan-300/10 bg-cyan-300/[0.025] p-3">
                    <p className="text-[10px] font-semibold text-cyan-100">{t('rentalSplit', locale)} · {item.pricePfos} PFOs</p>
                    <div className="mt-2 grid grid-cols-2 gap-2 text-[11px] sm:grid-cols-4">
                      <div><p className="text-slate-500">{t('creatorAccrual', locale)}</p><p className="mt-1 font-semibold text-white">{formatPfos(allocation.creatorPfos)} PFOs</p></div>
                      <div><p className="text-slate-500">{t('platformAllocation', locale)}</p><p className="mt-1 font-semibold text-white">{formatPfos(allocation.platformFeePfos)} PFOs</p></div>
                      <div className="col-span-2"><p className="text-slate-500">{t('bucketEach', locale)}</p><p className="mt-1 font-semibold text-white">{formatPfos(allocation.treasuryBucketEachPfos)} PFOs × 4</p></div>
                    </div>
                    <p className="mt-2 text-[10px] leading-4 text-slate-500">{t('previewNoCharge', locale)}</p>
                  </div>}
                  <div className="mt-3 flex flex-wrap gap-2">
                    <button type="button" onClick={() => void saveRentalPreview(item)} disabled={!token || !item.pricePfos || Boolean(busy) || item.status !== 'published' || Boolean(preview)} className="rounded-md border border-cyan-300/25 bg-cyan-300/10 px-3 py-2 text-[11px] font-semibold text-cyan-100 disabled:opacity-40">{busy === 'preview:' + item.id ? t('loading', locale) : preview ? t('savedPreview', locale) : t('previewRental', locale)}</button>
                    <button type="button" onClick={() => void rentWithPfos(item)} disabled={!token || !economyAvailable || !marketplaceSettlementEnabled || !wallet || !item.pricePfos || BigInt(wallet.pfos_balance || '0') < BigInt(item.pricePfos || '0') || Boolean(busy) || item.status !== 'published'} className="rounded-md border border-emerald-300/25 bg-emerald-300/10 px-3 py-2 text-[11px] font-semibold text-emerald-100 disabled:opacity-40">{busy === 'rent:' + item.id ? t('loading', locale) : t('rentPfos', locale)}</button>
                    {item.saleEnabled && item.salePricePfos && <button type="button" onClick={() => void purchaseWithPfos(item)} disabled={!token || !economyAvailable || !marketplaceSettlementEnabled || !wallet || BigInt(wallet.pfos_balance || '0') < BigInt(item.salePricePfos) || Boolean(busy) || item.status !== 'published'} className="rounded-md border border-amber-300/25 bg-amber-300/10 px-3 py-2 text-[11px] font-semibold text-amber-100 disabled:opacity-40">{busy === 'buy:' + item.id ? t('loading', locale) : t('buyPfos', locale) + ' · ' + item.salePricePfos}</button>}
                  </div>
                  {preview && <p className="mt-2 text-[10px] leading-4 text-emerald-100/80">{t('previewSavedStatus', locale)} · {preview.status} · {preview.paymentState} · entitlement: {preview.entitlementGranted ? 'granted' : 'not granted'} · v{preview.version}</p>}
                </article>;
              })}
              {listings.length === 0 && <p className="text-xs text-slate-500">{t('noListings', locale)}</p>}
            </div>
          </div>

          <div className="rounded-xl border border-white/10 bg-black/20 p-4">
            <h3 className="mb-3 flex items-center gap-2 text-sm font-bold text-white"><Sparkles className="h-4 w-4 text-violet-200" />{t('mine', locale)}</h3>
            <div className="space-y-2">{ownListings.map((item) => <div key={item.id} className="rounded-lg border border-white/10 p-3"><div className="font-semibold text-white">{item.title}</div><p className="mt-1 text-[11px] text-slate-400">{item.agentName} · {t('version', locale)} {item.version} · {item.pricePfos ? item.pricePfos + ' PFOs' : t('noPfoPrice', locale)}</p></div>)}{ownListings.length === 0 && <p className="text-xs text-slate-500">{t('noMine', locale)}</p>}</div>
          </div>

          <CreatorRightsPanel
            locale={locale}
            token={token}
            agents={agents}
            assets={creatorAssets}
            registryAvailable={creatorRightsAvailable === true}
            registryChecked={creatorRightsAvailable !== null}
            busy={busy}
            onRegister={registerCreatorAsset}
            onWithdraw={withdrawCreatorAsset}
            onPermissionChange={updateCreatorPermission}
          />
          <div className="rounded-xl border border-violet-300/20 bg-violet-300/[0.035] p-4">
            <div className="mb-2 flex items-center gap-2"><Sparkles className="h-4 w-4 text-violet-200" /><h3 className="text-sm font-bold text-white">{governanceText(locale, 'title')}</h3></div>
            <p className="mb-3 text-[11px] leading-5 text-slate-400">{governanceText(locale, 'description')}</p>
            <form ref={proposalFormRef} onSubmit={submitProposal} className="space-y-2.5">
              <label className="block text-[11px] text-slate-300">{governanceText(locale, 'kind')}</label>
              <select value={proposalKind} onChange={(event) => setProposalKind(event.target.value as Proposal['kind'])} disabled={!token || Boolean(busy)} className="w-full rounded-lg border border-white/10 bg-slate-950 px-3 py-2 text-xs text-white">
                <option value="agent">{governanceText(locale, 'agent')}</option><option value="smart_contract">{governanceText(locale, 'smart_contract')}</option><option value="subscription">{governanceText(locale, 'subscription')}</option>
              </select>
              <input value={proposalTitle} onChange={(event) => setProposalTitle(event.target.value)} required minLength={3} maxLength={120} disabled={!token || Boolean(busy)} placeholder={governanceText(locale, 'proposalTitle')} className="w-full rounded-lg border border-white/10 bg-slate-950 px-3 py-2 text-xs text-white" />
              <textarea value={proposalSummary} onChange={(event) => setProposalSummary(event.target.value)} required minLength={10} maxLength={2000} rows={3} disabled={!token || Boolean(busy)} placeholder={governanceText(locale, 'summary')} className="w-full rounded-lg border border-white/10 bg-slate-950 px-3 py-2 text-xs text-white" />
              <button type="submit" disabled={!token || Boolean(busy)} className="w-full rounded-lg bg-violet-600 px-3 py-2.5 text-xs font-semibold text-white disabled:opacity-40">{busy === 'proposal' ? t('loading', locale) : governanceText(locale, 'submit')}</button>
            </form>
            <div className="mt-4 space-y-2.5">
              {proposals.map((proposal) => <article key={proposal.id} className="rounded-lg border border-white/10 bg-slate-950/70 p-3">
                <div className="flex flex-wrap items-center justify-between gap-2"><span className="text-[10px] uppercase tracking-wide text-violet-200">{governanceText(locale, proposal.kind)}</span><span className="text-[10px] text-slate-400">{governanceText(locale, proposal.status === 'open' ? 'open' : proposal.status)} · {governanceText(locale, 'risk')}: {proposal.risk_label}</span></div>
                <h4 className="mt-2 text-xs font-semibold text-white">{proposal.title}</h4><p className="mt-1 text-[11px] leading-5 text-slate-400">{proposal.summary}</p>
                <p className="mt-2 text-[10px] text-slate-300">{governanceText(locale, 'votes')}: {proposal.votesFor} / {proposal.votesAgainst}{proposal.myVote ? ' · ' + governanceText(locale, 'voted') + ': ' + governanceText(locale, proposal.myVote) : ''}</p>
                {proposal.status === 'open' && !proposal.myVote && <div className="mt-2 flex gap-2"><button type="button" onClick={() => void voteProposal(proposal.id, 'for')} disabled={!token || Boolean(busy)} className="flex-1 rounded-md border border-emerald-300/20 bg-emerald-300/10 px-2 py-1.5 text-[10px] text-emerald-100 disabled:opacity-40">{governanceText(locale, 'for')}</button><button type="button" onClick={() => void voteProposal(proposal.id, 'against')} disabled={!token || Boolean(busy)} className="flex-1 rounded-md border border-rose-300/20 bg-rose-300/10 px-2 py-1.5 text-[10px] text-rose-100 disabled:opacity-40">{governanceText(locale, 'against')}</button></div>}
                {proposal.status === 'rejected' && <button type="button" onClick={() => reProposeProposal(proposal)} disabled={!token || Boolean(busy)} className="mt-2 w-full rounded-md border border-cyan-300/20 bg-cyan-300/[0.06] px-3 py-2 text-[10px] font-semibold text-cyan-100 disabled:opacity-40">{governanceText(locale, 'repropose')}</button>}
                {proposal.status === 'approved' && <div className="mt-3 rounded-md border border-amber-300/15 bg-amber-300/[0.035] p-3">
                  <p className="text-[10px] font-semibold leading-5 text-amber-100">{governanceText(locale, 'approvedNotExecuted')}</p>
                  <ol className="mt-2 space-y-1.5 text-[10px] leading-5 text-slate-300">
                    <li>{governanceText(locale, 'ownerReview')}</li>
                    <li>{governanceText(locale, 'securityReview')}</li>
                    <li>{governanceText(locale, 'stagingValidation')}</li>
                    <li>{governanceText(locale, 'releaseApproval')}</li>
                  </ol>
                </div>}
              </article>)}
              {proposals.length === 0 && <p className="text-xs text-slate-500">{governanceText(locale, 'empty')}</p>}
            </div>
            <p className="mt-3 text-[10px] leading-4 text-amber-200/80">{governanceText(locale, 'advisory')}</p>
          </div>

          <div className="rounded-xl border border-amber-300/20 bg-amber-300/5 p-3"><p className="flex items-center gap-2 text-xs font-semibold text-amber-100"><Shield className="h-4 w-4" />{t('noPayment', locale)}</p></div>
          {rentalReceipts.map((item, index) => <div key={item.entitlement_id || item.id || item.listing_id || index} className="rounded-lg border border-white/10 bg-black/20 p-3 text-xs text-slate-300"><p className="font-semibold text-white">{item.title || 'Rented agent'} · {item.charged_pfos || '—'} PFOs</p><p className="mt-1">Creator claim: {item.creator_pfo_earnings || '—'} PFO · Platform allocation: {item.platform_fee_pfo || '—'} PFO</p><p className="mt-1 text-slate-400">{item.billing_period || 'rental'}{item.expires_at ? ' · until ' + new Date(item.expires_at).toLocaleString(locale) : ''}</p><p className="mt-1 text-amber-200/80">PFO/PFOs are internal app units; no blockchain asset, minting, or withdrawal exists.</p><button type="button" onClick={() => void runRentedAgent(item)} disabled={!token || !item.listing_id || Boolean(busy)} className="mt-2 rounded-md border border-cyan-300/25 bg-cyan-300/10 px-3 py-2 text-[11px] font-semibold text-cyan-100 disabled:opacity-40">{busy === 'run-rental:' + item.listing_id ? t('loading', locale) : t('runRented', locale)}</button></div>)}
        </div>
      </div>
    </section>
  );
}
