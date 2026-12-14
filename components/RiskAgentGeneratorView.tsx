'use client';

import React, { useMemo, useState } from 'react';
import {
  Cpu,
  Download,
  Copy,
  Check,
  Vote,
  Coins
} from 'lucide-react';
import {
  AppLocale,
  ForecastBranch,
  GovernanceProposal,
  LiveEvent,
  MathTrajectoryMetrics,
  PlatformImpactSummary,
  RiskScenarioInput,
  ScenarioProbabilities,
  TrajectoryGraph,
} from '@/lib/types';
import {
  INITIAL_GOVERNANCE_PROPOSALS,
  analyzeThreatAndGenerateBundle,
  computeFeeEconomicsStrategies,
} from '@/lib/pi-ecosystem-engine';
import { THREAT_PRESETS_I18N } from '@/lib/i18n-data';
import {
  getPlatformCopy,
  getThreatCopy,
  localizeGovernanceProposal,
} from '@/lib/i18n';
import TrajectoryMap from './TrajectoryMap';

interface RiskAgentGeneratorViewProps {
  locale: AppLocale;
  events: LiveEvent[];
  graph: TrajectoryGraph;
  probabilities: ScenarioProbabilities;
  mathMetrics: MathTrajectoryMetrics;
  forecasts: ForecastBranch[];
  platformMatrix: PlatformImpactSummary[];
  selectedEventId: string | null;
  onSelectEventOnMap: (eventId: string) => void;
  isStreaming: boolean;
  onToggleStream: () => void;
  onStepForward: () => void;
  onResetTimeline: () => void;
  onSimulateAiEvent: () => void;
  isSimulatingAi: boolean;
  hasMoreSeedEvents: boolean;
  showInternalAnalytics?: boolean;
}

type ArtifactTab = 'mcp' | 'soroban' | 'solohost' | 'subscription' | 'agents_md';

const RISK_GEN_UI: Record<
  AppLocale,
  {
    sectionHeading: string;
    scenarioDisclaimer: string;
    threatCatLabel: string;
    titleLabel: string;
    severityLabel: string;
    probLabel: string;
    depLabel: string;
    compositeRiskLabel: string;
    riskLevels: Record<'critical' | 'high' | 'moderate', string>;
    publishGovBtn: string;
    publishedPrefix: string;
    tabMcp: string;
    tabSoroban: string;
    tabSolohost: string;
    tabSubscription: string;
    tabAgentsMd: string;
    copiedText: string;
    copyText: string;
    exportText: string;
    feeHeading: string;
    govHeading: string;
    govSubtitle: string;
    statusStaged: string;
    statusSandbox: string;
    statusVoting: string;
    votesForLabel: string;
    quorumLabel: string;
    votesAgainstLabel: string;
    votedForBtn: string;
    voteForBtn: string;
    votedAgainstBtn: string;
    voteAgainstBtn: string;
    platformMatrixHeading: string;
    eventsWord: string;
  }
> = {
  ar: {
    sectionHeading: 'محاكي سيناريوهات المخاطر ومولّد مسودات الوكلاء والعقود',
    scenarioDisclaimer: 'مدخلات السيناريو · افتراضات يدوية فقط؛ لا يوجد أوراكل مباشر أو إجراء على الشبكة',
    threatCatLabel: 'فئة التهديد المستقبلي',
    titleLabel: 'وصف سيناريو الخطر المستهدف',
    severityLabel: 'الشدة (1-10)',
    probLabel: 'احتمال السيناريو المفترض %',
    depLabel: 'الاعتمادية',
    compositeRiskLabel: 'درجة مخاطر إرشادية وليست احتمالًا معايرًا',
    riskLevels: { critical: 'حرج', high: 'مرتفع', moderate: 'متوسط' },
    publishGovBtn: 'إضافة المسودة إلى معاينة مراجعة محلية',
    publishedPrefix: 'حزمة حماية:',
    tabMcp: 'مسودة وكيل MCP (تكامل x402 غير موصول)',
    tabSoroban: 'مسودة عقد Soroban مجتمعية',
    tabSolohost: 'حزمة SoloHost',
    tabSubscription: 'معاينة خطة اشتراك (عقد Mainnet غير متاح بعد)',
    tabAgentsMd: 'Hermes Build Brief (AGENTS.md)',
    copiedText: 'تم النسخ',
    copyText: 'نسخ',
    exportText: 'تصدير',
    feeHeading: 'حالة تكامل الاشتراكات والرسوم (دون افتراض رسم ثابت)',
    govHeading: 'معاينة مقترحات محلية غير ملزمة وغير دائمة',
    govSubtitle: 'عرض محلي توضيحي؛ استخدم مساحة الوكلاء لحفظ المقترحات والتصويت خارج السلسلة',
    statusStaged: 'اكتمل حد المعاينة المحلية فقط؛ لا يوجد نشر',
    statusSandbox: 'اكتمل حساب السيناريو؛ ليس تدقيقًا أمنيًا',
    statusVoting: 'أصوات محلية تجريبية',
    votesForLabel: 'المؤيدون:',
    quorumLabel: 'النصاب',
    votesAgainstLabel: 'المعارضون:',
    votedForBtn: 'سُجّل محليًا (تجريبي)',
    voteForBtn: 'تأييد (تجريبي)',
    votedAgainstBtn: 'اعتراض (تجريبي)',
    voteAgainstBtn: 'تسجيل ملاحظة (تجريبي)',
    platformMatrixHeading: 'مصفوفة إجهاد المنصات الخمس (الواجهة الخلفية)',
    eventsWord: 'أحداث',
  },
  en: {
    sectionHeading: 'Agent & Contract Studio — Hermes, SoloHost and Soroban Drafts',
    scenarioDisclaimer: 'Scenario inputs · manual assumptions only; no live oracle or network action',
    threatCatLabel: 'Threat Category',
    titleLabel: 'Target Risk Scenario Description',
    severityLabel: 'Severity (1–10)',
    probLabel: 'Assumed Event Likelihood (%)',
    depLabel: 'Dependency',
    compositeRiskLabel: 'Heuristic Risk Score (not calibrated probability)',
    riskLevels: { critical: 'Critical', high: 'High', moderate: 'Moderate' },
    publishGovBtn: 'Save local draft (preview only)',
    publishedPrefix: 'Guard Bundle:',
    tabMcp: 'MCP Agent Draft (not deployed)',
    tabSoroban: 'Soroban Contract Draft (not deployed)',
    tabSolohost: 'SoloHost Package Manifest (requires public image)',
    tabSubscription: 'Subscription Plan Preview (Mainnet contract pending)',
    tabAgentsMd: 'Hermes Build Brief (AGENTS.md)',
    copiedText: 'Copied',
    copyText: 'Copy',
    exportText: 'Export',
    feeHeading: 'Mainnet Fee & Subscription Status (no charges in this release)',
    govHeading: 'Internal local proposal preview',
    govSubtitle: 'Local demo only; use Agent Workbench for persisted off-chain proposals and votes',
    statusStaged: 'Local preview threshold reached; no deployment',
    statusSandbox: 'Scenario calculation complete; not a security audit',
    statusVoting: 'Local demo votes',
    votesForLabel: 'For:',
    quorumLabel: 'Quorum',
    votesAgainstLabel: 'Against:',
    votedForBtn: 'Recorded locally (demo)',
    voteForBtn: 'Vote for (demo)',
    votedAgainstBtn: 'Against (demo)',
    voteAgainstBtn: 'Record concern (demo)',
    platformMatrixHeading: 'Five-Platform Stress Matrix (Backend Analytics)',
    eventsWord: 'events',
  },
  fr: {
    sectionHeading: 'Simulateur de scénarios de risque et générateur de plans d’agents/contrats',
    scenarioDisclaimer: 'Entrées du scénario · hypothèses manuelles uniquement ; aucun oracle en direct ni action réseau',
    threatCatLabel: 'Catégorie de menace',
    titleLabel: 'Scénario de risque ciblé',
    severityLabel: 'Sévérité (1–10)',
    probLabel: 'Vraisemblance supposée (%)',
    depLabel: 'Dépendance',
    compositeRiskLabel: 'Score heuristique (non calibré)',
    riskLevels: { critical: 'Critique', high: 'Élevé', moderate: 'Modéré' },
    publishGovBtn: 'Ajouter le brouillon à l’aperçu local',
    publishedPrefix: 'Module Défense :',
    tabMcp: 'Modèle MCP (x402 non connecté)',
    tabSoroban: 'Modèle de contrat Soroban communautaire',
    tabSolohost: 'Manifeste SoloHost',
    tabSubscription: 'Aperçu du forfait (contrat Mainnet en attente)',
    tabAgentsMd: 'Hermes Build Brief (AGENTS.md)',
    copiedText: 'Copié',
    copyText: 'Copier',
    exportText: 'Exporter',
    feeHeading: 'État des abonnements et règlements Pi (sans frais fixes supposés)',
    govHeading: 'Aperçu local des propositions (non contraignant et non persistant)',
    govSubtitle: 'Démo locale; utilisez Agent Workbench pour les propositions et votes enregistrés',
    statusStaged: 'Seuil de démo locale atteint; aucun déploiement',
    statusSandbox: 'Calcul du scénario terminé; pas un audit de sécurité',
    statusVoting: 'Votes de démonstration locaux',
    votesForLabel: 'Pour :',
    quorumLabel: 'Quorum',
    votesAgainstLabel: 'Contre :',
    votedForBtn: 'Enregistré localement (démo)',
    voteForBtn: 'Voter pour (démo)',
    votedAgainstBtn: 'Contre (démo)',
    voteAgainstBtn: 'Signaler une réserve (démo)',
    platformMatrixHeading: 'Matrice de Tension des Cinq Plateformes',
    eventsWord: 'faits',
  },
  id: {
    sectionHeading: 'Simulator Skenario Risiko & Generator Rancangan Agen/Kontrak',
    scenarioDisclaimer: 'Input skenario · hanya asumsi manual; tidak ada oracle langsung atau tindakan jaringan',
    threatCatLabel: 'Kategori Ancaman',
    titleLabel: 'Deskripsi Skenario Risiko Target',
    severityLabel: 'Keparahan (1–10)',
    probLabel: 'Kemungkinan Skenario Asumsi (%)',
    depLabel: 'Ketergantungan',
    compositeRiskLabel: 'Skor heuristik (bukan probabilitas terkalibrasi)',
    riskLevels: { critical: 'Kritis', high: 'Tinggi', moderate: 'Sedang' },
    publishGovBtn: 'Tambahkan Draf ke Pratinjau Lokal',
    publishedPrefix: 'Paket Proteksi:',
    tabMcp: 'Kerangka Agen MCP (x402 belum terhubung)',
    tabSoroban: 'Kerangka Kontrak Soroban Komunitas',
    tabSolohost: 'Manifes SoloHost',
    tabSubscription: 'Pratinjau Paket Langganan (kontrak Mainnet belum tersedia)',
    tabAgentsMd: 'Hermes Build Brief (AGENTS.md)',
    copiedText: 'Disalin',
    copyText: 'Salin',
    exportText: 'Ekspor',
    feeHeading: 'Status Langganan dan Penyelesaian Pi (tanpa asumsi biaya tetap)',
    govHeading: 'Pratinjau Proposal Lokal (tidak mengikat dan tidak tersimpan)',
    govSubtitle: 'Demo lokal; gunakan Agent Workbench untuk proposal dan voting tersimpan',
    statusStaged: 'Ambang pratinjau lokal tercapai; tidak ada deployment',
    statusSandbox: 'Perhitungan skenario selesai; bukan audit keamanan',
    statusVoting: 'Voting demo lokal',
    votesForLabel: 'Setuju:',
    quorumLabel: 'Kuorum',
    votesAgainstLabel: 'Menolak:',
    votedForBtn: 'Tercatat lokal (demo)',
    voteForBtn: 'Setuju (demo)',
    votedAgainstBtn: 'Menolak (demo)',
    voteAgainstBtn: 'Catat catatan (demo)',
    platformMatrixHeading: 'Matriks Tekanan Lima Lapisan Platform',
    eventsWord: 'kejadian',
  },
  vi: {
    sectionHeading: 'Mô Phỏng Rủi Ro & Tạo Bản Thiết Kế Tác Nhân/Hợp Đồng',
    scenarioDisclaimer: 'Dữ liệu kịch bản · chỉ giả định thủ công; không có oracle trực tiếp hoặc thao tác mạng',
    threatCatLabel: 'Nhóm Mối Đe Dọa',
    titleLabel: 'Mô Tả Kịch Bản Rủi Ro Mục Tiêu',
    severityLabel: 'Mức Độ (1–10)',
    probLabel: 'Khả Năng Giả Định (%)',
    depLabel: 'Phụ Thuộc',
    compositeRiskLabel: 'Điểm rủi ro heuristic (không phải xác suất hiệu chuẩn)',
    riskLevels: { critical: 'Nghiêm Trọng', high: 'Cao', moderate: 'Trung Bình' },
    publishGovBtn: 'Thêm bản nháp vào bản xem trước cục bộ',
    publishedPrefix: 'Gói Bảo Vệ:',
    tabMcp: 'Khung MCP (x402 chưa kết nối)',
    tabSoroban: 'Khung Hợp Đồng Soroban Cộng Đồng',
    tabSolohost: 'SoloHost Manifest',
    tabSubscription: 'Bản xem trước gói đăng ký (hợp đồng Mainnet đang chờ)',
    tabAgentsMd: 'Hermes Build Brief (AGENTS.md)',
    copiedText: 'Đã Chép',
    copyText: 'Sao Chép',
    exportText: 'Xuất Tệp',
    feeHeading: 'Trạng thái đăng ký và thanh toán Pi (không giả định phí cố định)',
    govHeading: 'Bản xem trước đề xuất cục bộ (không ràng buộc, không lưu)',
    govSubtitle: 'Chỉ là demo cục bộ; dùng Agent Workbench để lưu đề xuất và phiếu bầu',
    statusStaged: 'Đạt ngưỡng demo cục bộ; không triển khai',
    statusSandbox: 'Đã tính kịch bản; không phải kiểm toán bảo mật',
    statusVoting: 'Phiếu demo cục bộ',
    votesForLabel: 'Ủng Hộ:',
    quorumLabel: 'Ngưỡng',
    votesAgainstLabel: 'Phản Đối:',
    votedForBtn: 'Đã ghi nhận cục bộ (demo)',
    voteForBtn: 'Ủng hộ (demo)',
    votedAgainstBtn: 'Phản đối (demo)',
    voteAgainstBtn: 'Ghi nhận quan ngại (demo)',
    platformMatrixHeading: 'Ma Trận Áp Lực 5 Tầng Nền Tảng (Hậu Trường)',
    eventsWord: 'sự kiện',
  },
};

export default function RiskAgentGeneratorView({
  locale,
  events,
  graph,
  probabilities,
  mathMetrics,
  forecasts,
  platformMatrix,
  selectedEventId,
  onSelectEventOnMap,
  isStreaming,
  onToggleStream,
  onStepForward,
  onResetTimeline,
  onSimulateAiEvent,
  isSimulatingAi,
  hasMoreSeedEvents,
  showInternalAnalytics = false,
}: RiskAgentGeneratorViewProps) {
  const ui = RISK_GEN_UI[locale];
  const threatPresets = THREAT_PRESETS_I18N[locale];

  const [threatCategory, setThreatCategory] =
    useState<RiskScenarioInput['threatCategory']>('web_exploit');
  const [customTitle, setCustomTitle] = useState('');
  const [titleEdited, setTitleEdited] = useState(false);
  const [severity, setSeverity] = useState(8);
  const [probabilityPct, setProbabilityPct] = useState(72);
  const [dependencyFactor, setDependencyFactor] = useState(7);
  const [artifactTab, setArtifactTab] = useState<ArtifactTab>('mcp');
  const [copied, setCopied] = useState(false);

  const [proposals, setProposals] = useState<GovernanceProposal[]>(
    INITIAL_GOVERNANCE_PROPOSALS
  );
  const [votedIds, setVotedIds] = useState<Record<string, 'for' | 'against'>>({});

  const effectiveTitle = titleEdited
    ? customTitle
    : threatPresets[threatCategory].defaultTitle;

  const bundle = useMemo(
    () =>
      analyzeThreatAndGenerateBundle(
        {
          title: effectiveTitle,
          threatCategory,
          severity,
          probabilityPct,
          dependencyFactor,
        },
        locale
      ),
    [
      effectiveTitle,
      threatCategory,
      severity,
      probabilityPct,
      dependencyFactor,
      locale,
    ]
  );

  const feeStrategies = useMemo(
    () => computeFeeEconomicsStrategies(locale),
    [locale]
  );

  const localizedProposals = useMemo(
    () => proposals.map((p) => localizeGovernanceProposal(p, locale)),
    [proposals, locale]
  );

  const activeArtifactContent =
    artifactTab === 'mcp'
      ? bundle.mcpAgentCode
      : artifactTab === 'soroban'
      ? bundle.sorobanContractCode
      : artifactTab === 'solohost'
      ? bundle.soloHostManifest
      : artifactTab === 'subscription'
      ? bundle.subscriptionSpecJson
      : bundle.agentsMarkdown;

  const activeArtifactFilename =
    artifactTab === 'mcp'
      ? 'mcp-server.ts'
      : artifactTab === 'soroban'
      ? 'pirc2_subscription.rs'
      : artifactTab === 'solohost'
      ? 'solohost-manifest.json'
      : artifactTab === 'subscription'
      ? 'pirc2-x402-spec.json'
      : 'AGENTS.md';

  const handleCopyArtifact = async () => {
    try {
      await navigator.clipboard.writeText(activeArtifactContent);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Fallback ignored cleanly in headless contexts
    }
  };

  const handleDownloadArtifact = () => {
    const blob = new Blob([activeArtifactContent], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = activeArtifactFilename;
    a.click();
    URL.revokeObjectURL(url);
  };


  const handleCastVote = (proposalId: string, dir: 'for' | 'against') => {
    if (votedIds[proposalId]) return;
    setVotedIds((prev) => ({ ...prev, [proposalId]: dir }));
    setProposals((prev) =>
      prev.map((p) => {
        if (p.id !== proposalId) return p;
        const votesFor = p.votesFor + (dir === 'for' ? 1 : 0);
        const votesAgainst = p.votesAgainst + (dir === 'against' ? 1 : 0);
        return {
          ...p,
          votesFor,
          votesAgainst,
          status: votesFor >= p.quorumRequired ? 'staged_rollout' : p.status,
        };
      })
    );
  };

  return (
    <div className="space-y-6">
      {/* 1. Risk Simulator & Code Generator (MCP / SoloHost / Soroban PiRC2) */}
      <section className="rounded-lg border border-[#2B2856] bg-[#101124] p-5">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#2B2856] pb-3.5">
          <div className="flex items-center gap-2">
            <Cpu className="h-5 w-5 text-[#C084FC]" aria-hidden="true" />
            <h3 className="text-base font-bold text-white">{ui.sectionHeading}</h3>
          </div>
          <span className="font-latin-math text-xs text-[#A5B4FC]">{ui.scenarioDisclaimer}</span>
        </div>

        <div className="mt-4 grid grid-cols-1 gap-5 lg:grid-cols-12">
          {/* Scenario Controls */}
          <div className="lg:col-span-5 space-y-3 text-xs">
            <div>
              <label htmlFor="risk-cat" className="block font-semibold text-white">
                {ui.threatCatLabel}
              </label>
              <select
                id="risk-cat"
                value={threatCategory}
                onChange={(e) => {
                  const cat = e.target.value as RiskScenarioInput['threatCategory'];
                  setThreatCategory(cat);
                  setTitleEdited(false);
                }}
                className="mt-1 w-full rounded border border-[#312E81] bg-[#0C0D16] px-3 py-2 text-xs text-white"
              >
                {Object.entries(threatPresets).map(([k, v]) => (
                  <option key={k} value={k}>
                    {v.label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="risk-title" className="block font-semibold text-white">
                {ui.titleLabel}
              </label>
              <input
                id="risk-title"
                type="text"
                value={effectiveTitle}
                onChange={(e) => {
                  setCustomTitle(e.target.value);
                  setTitleEdited(true);
                }}
                className="mt-1 w-full rounded border border-[#312E81] bg-[#0C0D16] px-3 py-2 text-xs text-white"
              />
            </div>

            {/* Precautionary Output Summary */}
            <div className="rounded border border-[#2B2856] bg-[#0C0D16] p-3.5 space-y-2">
              <div className="flex items-center justify-between">
                <span className="font-semibold text-white">{ui.compositeRiskLabel}</span>
                <span className="font-latin-math text-base font-bold text-[#E11D48] tabular-nums">
                  {bundle.riskScorePct}% ({ui.riskLevels[bundle.riskLevel]})
                </span>
              </div>
              <ul className="mt-2 space-y-1 border-t border-[#1E1B4B] pt-2 text-[#CBD5E1]">
                {bundle.precautionarySteps.map((step, idx) => (
                  <li key={idx}>• {step}</li>
                ))}
              </ul>
            </div>

          </div>

          {/* Code Export Tabs */}
          <div className="lg:col-span-7 flex flex-col rounded-md border border-[#2B2856] bg-[#0C0D16] overflow-hidden">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#1E1B4B] bg-[#121329] px-3 py-2">
              <div className="flex flex-wrap gap-1">
                {(
                  [
                    { id: 'mcp', label: ui.tabMcp },
                    { id: 'soroban', label: ui.tabSoroban },
                    { id: 'solohost', label: ui.tabSolohost },
                    { id: 'subscription', label: ui.tabSubscription },
                    { id: 'agents_md', label: ui.tabAgentsMd },
                  ] as { id: ArtifactTab; label: string }[]
                ).map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setArtifactTab(t.id)}
                    className={`rounded px-2.5 py-1 text-[11px] font-semibold transition-colors ${
                      artifactTab === t.id
                        ? 'bg-[#7C3AED] text-white'
                        : 'text-[#A5B4FC] hover:text-white'
                    }`}
                  >
                    {t.label}
                  </button>
                ))}
              </div>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={handleCopyArtifact}
                  className="inline-flex items-center gap-1 rounded border border-[#312E81] px-2.5 py-1 text-[11px] text-[#E0E7FF] hover:border-[#C084FC]"
                >
                  {copied ? (
                    <Check className="h-3 w-3 text-[#4ADE80]" aria-hidden="true" />
                  ) : (
                    <Copy className="h-3 w-3" aria-hidden="true" />
                  )}
                  <span>{copied ? ui.copiedText : ui.copyText}</span>
                </button>
                <button
                  type="button"
                  onClick={handleDownloadArtifact}
                  className="inline-flex items-center gap-1 rounded border border-[#312E81] px-2.5 py-1 text-[11px] text-[#E0E7FF] hover:border-[#C084FC]"
                >
                  <Download className="h-3 w-3" aria-hidden="true" />
                  <span>{ui.exportText}</span>
                </button>
              </div>
            </div>
            <pre
              dir="ltr"
              className="flex-1 overflow-auto p-3.5 font-latin-math text-[11px] leading-relaxed text-[#E0E7FF] max-h-[380px]"
            >
              {activeArtifactContent}
            </pre>
          </div>
        </div>
      </section>

      {showInternalAnalytics ? (
        <>
      {/* 2. Pi subscription and fee capability status; no fixed fee assumptions */}
      <section className="rounded-lg border border-[#2B2856] bg-[#101124] p-5">
        <div className="flex items-center gap-2 border-b border-[#2B2856] pb-3">
          <Coins className="h-5 w-5 text-[#C084FC]" aria-hidden="true" />
          <h3 className="text-base font-bold text-white">{ui.feeHeading}</h3>
        </div>
        <div className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-5">
          {feeStrategies.map((st) => (
            <div
              key={st.id}
              className={`rounded border p-3 text-xs ${
                st.effectiveGasRatioPct !== null && st.effectiveGasRatioPct >= 90
                  ? 'border-[#E11D48]/60 bg-[#2D0A18]/40'
                  : 'border-[#1E1B4B] bg-[#0C0D16]'
              }`}
            >
              <div className="font-bold text-white">{st.nameAr}</div>
              <div className="mt-1 font-latin-math text-[11px] font-semibold text-[#C084FC]">
                {st.gasMultiplierLabel}
              </div>
              <p className="mt-1.5 leading-relaxed text-[#CBD5E1]">
                {st.mechanismAr}
              </p>
              <div className="mt-2 border-t border-[#1E1B4B] pt-1.5 text-[11px] text-[#A5B4FC]">
                {st.readinessStatusAr}
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* 3. Local proposal preview; not persisted, binding, or executable */}
      <section className="rounded-lg border border-[#2B2856] bg-[#101124] p-5">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#2B2856] pb-3">
          <div className="flex items-center gap-2">
            <Vote className="h-5 w-5 text-[#16A34A]" aria-hidden="true" />
            <h3 className="text-base font-bold text-white">{ui.govHeading}</h3>
          </div>
          <span className="text-xs text-[#A5B4FC]">{ui.govSubtitle}</span>
        </div>

        <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-2">
          {localizedProposals.map((prop) => {
            const pct = Math.min(
              100,
              Math.round((prop.votesFor / prop.quorumRequired) * 100)
            );
            const myVote = votedIds[prop.id];
            return (
              <div
                key={prop.id}
                className="rounded border border-[#1E1B4B] bg-[#0C0D16] p-4 text-xs space-y-2.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-bold text-white">{prop.title}</span>
                  <span className="font-latin-math text-[11px] font-semibold text-[#4ADE80]">
                    {prop.status === 'staged_rollout'
                      ? ui.statusStaged
                      : prop.status === 'sandbox_passed'
                      ? ui.statusSandbox
                      : ui.statusVoting}
                  </span>
                </div>
                <p className="text-[#CBD5E1]">{prop.summary}</p>
                <div
                  dir="ltr"
                  className="rounded bg-[#121329] px-2.5 py-1.5 font-latin-math text-[11px] text-[#C084FC] truncate"
                >
                  {prop.artifactSnippet}
                </div>
                <div className="flex items-center justify-between text-[11px] text-[#A5B4FC] tabular-nums">
                  <span>
                    {ui.votesForLabel} <strong className="text-white">{prop.votesFor}</strong> /{' '}
                    {ui.quorumLabel} {prop.quorumRequired} ({pct}%)
                  </span>
                  <span>
                    {ui.votesAgainstLabel}{' '}
                    <strong className="text-[#FDA4AF]">{prop.votesAgainst}</strong>
                  </span>
                </div>
                <div className="flex items-center gap-2 pt-1">
                  <button
                    type="button"
                    disabled={Boolean(myVote)}
                    onClick={() => handleCastVote(prop.id, 'for')}
                    className="rounded border border-[#16A34A]/60 bg-[#16A34A]/15 px-3 py-1.5 font-semibold text-[#4ADE80] hover:bg-[#16A34A]/25 disabled:opacity-50"
                  >
                    {myVote === 'for' ? ui.votedForBtn : ui.voteForBtn}
                  </button>
                  <button
                    type="button"
                    disabled={Boolean(myVote)}
                    onClick={() => handleCastVote(prop.id, 'against')}
                    className="rounded border border-[#E11D48]/50 bg-[#2D0A18] px-3 py-1.5 font-semibold text-[#FDA4AF] hover:bg-[#E11D48]/25 disabled:opacity-50"
                  >
                    {myVote === 'against' ? ui.votedAgainstBtn : ui.voteAgainstBtn}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* 4. Causal Trajectory Graph & 5-Layer Platform Matrix */}
      <TrajectoryMap
        locale={locale}
        events={events}
        graph={graph}
        probabilities={probabilities}
        mathMetrics={mathMetrics}
        forecasts={forecasts}
        selectedEventId={selectedEventId}
        onSelectEvent={onSelectEventOnMap}
        isStreaming={isStreaming}
        onToggleStream={onToggleStream}
        onStepForward={onStepForward}
        onResetTimeline={onResetTimeline}
        onSimulateAiEvent={onSimulateAiEvent}
        isSimulatingAi={isSimulatingAi}
        hasMoreSeedEvents={hasMoreSeedEvents}
      />

      <section className="rounded-lg border border-[#2B2856] bg-[#101124] p-5">
        <h3 className="text-base font-bold text-white">{ui.platformMatrixHeading}</h3>
        <div className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-5">
          {platformMatrix.map((layer) => (
            <div
              key={layer.id}
              className="rounded border border-[#1E1B4B] bg-[#0C0D16] p-3 text-xs"
            >
              <div className="font-semibold text-white">
                {getPlatformCopy(layer.id, locale).shortLabel}
              </div>
              <div className="mt-1 font-latin-math text-lg font-bold text-[#FDA4AF] tabular-nums">
                {layer.pressurePct}%
              </div>
              <div className="mt-1 text-[11px] text-[#A5B4FC]">
                {getThreatCopy(layer.dominantThreat, locale).shortLabel} ·{' '}
                {layer.eventCount} {ui.eventsWord}
              </div>
            </div>
          ))}
        </div>
      </section>
        </>
      ) : null}
    </div>
  );
}
