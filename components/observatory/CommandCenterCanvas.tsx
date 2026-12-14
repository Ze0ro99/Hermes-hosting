'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { Download, FileText, LockKeyhole, RefreshCw } from 'lucide-react';
import type { AppLocale, GlobalSensedSignal, LiveEvent, ScenarioProbabilities, SelectedMapItem } from '@/lib/types';
import {
  deriveObservatoryTelemetry,
  exportToObsidianJsonCanvas,
  OBSERVATORY_NEWS_SOURCE_DOMAINS,
  OBSERVATORY_NEWS_SOURCE_REGISTRY_ALIASES,
  type ObservatorySourceKey,
  type ObservatorySourceStatus,
  type ObservatoryTelemetry,
} from '@/lib/obsidian/canvas-mapper';
import DynamicNeuralGraph from './DynamicNeuralGraph';
import Neural4DEngine from './Neural4DEngine';

type Props = {
  locale: AppLocale;
  events?: LiveEvent[];
  signals?: GlobalSensedSignal[];
  selectedItem?: SelectedMapItem | null;
  fullPage?: boolean;
  scenarioProbabilities?: ScenarioProbabilities;
  senseSourceStatus?: Record<string, string>;
  senseFetchedAtUtc?: string;
  senseCoverageNote?: string;
};

type UnknownRecord = Record<string, unknown>;
type OverviewState = {
  status: string;
  data: Record<string, UnknownRecord[]>;
  fetchedAtUtc?: string;
};

type PiMembershipState = {
  authenticated: boolean;
  active: boolean;
  status: string;
  expiresAt?: string | null;
};

type SenseState = {
  sourceStatus?: Record<string, string>;
  sources?: Record<string, number>;
  fetchedAtUtc?: string;
  coverageNote?: string;
};

const SOURCE_KEYS: ObservatorySourceKey[] = [
  'usgs', 'nasaEonet', 'nasaFirms', 'gdacs', 'gdelt', 'cisaKev', 'who', 'cneos',
];

const SOURCE_MATCHERS: Record<ObservatorySourceKey, string[]> = {
  usgs: ['usgs', 'earthquake'],
  nasaEonet: ['eonet', 'nasa eonet'],
  nasaFirms: ['firms', 'fire information for resource management'],
  gdacs: ['gdacs', 'global disaster alert'],
  gdelt: [...OBSERVATORY_NEWS_SOURCE_REGISTRY_ALIASES],
  cisaKev: ['cisa kev', 'known exploited vulnerabilities', 'cisa-kev'],
  who: ['who events', 'who health', 'who.int'],
  cneos: ['cneos', 'near earth object'],
};

const COPY: Record<AppLocale, {
  eyebrow: string; title: string; subtitle: string; refresh: string; export: string; exportMarkdown: string;
  signedIn: string; premium: string; active: string; inactive: string; signInToView: string;
  hermes: string; hermesStatusBelow: string; localCompute: string; localComputeNote: string;
  pfoBalance: string; readOnlyUnavailable: string;
  focus: string; coverage: string; noCoverage: string; records: string; evidence: string;
  documented: string; disputed: string; symbolic: string; analysisLabel: string;
  saved: string; exportFailed: string; loading: string; localNotice: string;
}> = {
  ar: {
    eyebrow: 'Foresight Paths / مركز القيادة', title: 'مركز القيادة العصبي',
    subtitle: 'مشهد موحد للمصادر والأحداث والبوابات، مع مؤشرات قابلة لإعادة الإنتاج وحفظ محلي بصيغة Obsidian Canvas.',
    refresh: 'تحديث البيانات', export: 'تصدير .canvas', exportMarkdown: 'تصدير Markdown', signedIn: 'حساب Pi مسجل',
    premium: 'عضوية Premium', active: 'نشطة', inactive: 'غير نشطة أو غير مثبتة',
    signInToView: 'سجّل الدخول عبر Pi لعرض حالة العضوية الخاصة بك.',
    hermes: 'Hermes المحلي', hermesStatusBelow: 'تظهر حالة الاقتران من نبض الجهاز الموقّع في محرك 4D أدناه.', localCompute: 'المعالجة المحلية',
    pfoBalance: 'رصيد PFO', readOnlyUnavailable: 'غير متاح للقراءة الموثوقة حالياً',
    localComputeNote: 'المؤشرات مشتقة داخل المتصفح. لا يتم إرسال محتوى الرسم إلى نموذج خارجي.',
    focus: 'التركيز على حدث الخريطة', coverage: 'تغطية البيانات',
    noCoverage: 'لم ترد ملاحظة تغطية إضافية.', records: 'سجلات متاحة',
    evidence: 'تصنيف الأدلة', documented: 'موثقة', disputed: 'متنازع عليها',
    symbolic: 'رمزية', analysisLabel: 'سجلات مساحة التحليل',
    saved: 'تم تجهيز ملف Canvas محلياً.', exportFailed: 'تعذر إنشاء ملف التصدير.',
    loading: 'جارٍ قراءة بيانات المرصد...', localNotice: 'المصادر التي لا تقدم سجلات مؤكدة تظهر بحالة غير متاحة أو غير معروفة؛ لا يتم توليد أرقام بديلة.',
  },
  en: {
    eyebrow: 'Foresight Paths / Command Center', title: 'Neural Command Center',
    subtitle: 'A unified view of sources, events and gateways, with reproducible indicators and local Obsidian Canvas export.',
    refresh: 'Refresh data', export: 'Export .canvas', exportMarkdown: 'Export Markdown', signedIn: 'Pi account signed in',
    premium: 'Premium membership', active: 'Active', inactive: 'Inactive or unverified',
    signInToView: 'Sign in with Pi to view your private membership status.',
    hermes: 'Local Hermes', hermesStatusBelow: 'Verified pairing status is shown below after a signed device heartbeat.', localCompute: 'Local computation',
    pfoBalance: 'PFO balance', readOnlyUnavailable: 'No verified read-only source is connected',
    localComputeNote: 'Indicators are derived in the browser. Graph content is not sent to an external model.',
    focus: 'Focus on Map Event', coverage: 'Data coverage',
    noCoverage: 'No additional coverage note was returned.', records: 'Available records',
    evidence: 'Evidence classification', documented: 'Documented', disputed: 'Disputed',
    symbolic: 'Symbolic', analysisLabel: 'Workspace analysis records',
    saved: 'Canvas file prepared locally.', exportFailed: 'The export file could not be created.',
    loading: 'Reading observatory data...', localNotice: 'Sources without verified records are marked unavailable or unknown; no substitute counts are generated.',
  },
  fr: {
    eyebrow: 'Foresight Paths / Centre de commandement', title: 'Centre de commandement neuronal',
    subtitle: 'Vue unifiée des sources, événements et portails, avec indicateurs reproductibles et export local Obsidian Canvas.',
    refresh: 'Actualiser', export: 'Exporter .canvas', exportMarkdown: 'Exporter Markdown', signedIn: 'Compte Pi connecté',
    premium: 'Adhésion Premium', active: 'Active', inactive: 'Inactive ou non vérifiée',
    signInToView: 'Connectez-vous avec Pi pour consulter votre statut privé.',
    hermes: 'Hermes local', hermesStatusBelow: 'Le statut de connexion vérifié apparaît ci-dessous après un heartbeat signé.', localCompute: 'Calcul local',
    pfoBalance: 'Solde PFO', readOnlyUnavailable: 'Aucune source en lecture seule vérifiée',
    localComputeNote: 'Les indicateurs sont calculés dans le navigateur, sans modèle externe.',
    focus: 'Centrer sur l’événement', coverage: 'Couverture des données',
    noCoverage: 'Aucune note de couverture supplémentaire.', records: 'Enregistrements disponibles',
    evidence: 'Classification des preuves', documented: 'Documentées', disputed: 'Contestées',
    symbolic: 'Symboliques', analysisLabel: 'Dossiers de l’espace de travail',
    saved: 'Fichier Canvas préparé localement.', exportFailed: 'Impossible de créer le fichier.',
    loading: 'Lecture des données...', localNotice: 'Les sources sans données vérifiées sont marquées comme indisponibles ou inconnues.',
  },
  id: {
    eyebrow: 'Foresight Paths / Pusat Komando', title: 'Pusat Komando Neural',
    subtitle: 'Tampilan terpadu sumber, peristiwa, dan portal dengan indikator yang dapat direproduksi serta ekspor Obsidian Canvas lokal.',
    refresh: 'Perbarui data', export: 'Ekspor .canvas', exportMarkdown: 'Ekspor Markdown', signedIn: 'Akun Pi masuk',
    premium: 'Keanggotaan Premium', active: 'Aktif', inactive: 'Tidak aktif atau belum diverifikasi',
    signInToView: 'Masuk dengan Pi untuk melihat status keanggotaan pribadi.',
    hermes: 'Hermes lokal', hermesStatusBelow: 'Status pasangan terverifikasi muncul di bawah setelah heartbeat perangkat yang ditandatangani.', localCompute: 'Komputasi lokal',
    pfoBalance: 'Saldo PFO', readOnlyUnavailable: 'Sumber baca-saja terverifikasi belum tersedia',
    localComputeNote: 'Indikator dihitung di browser tanpa model eksternal.',
    focus: 'Fokus pada peristiwa peta', coverage: 'Cakupan data',
    noCoverage: 'Tidak ada catatan cakupan tambahan.', records: 'Catatan tersedia',
    evidence: 'Klasifikasi bukti', documented: 'Terdokumentasi', disputed: 'Diperdebatkan',
    symbolic: 'Simbolis', analysisLabel: 'Catatan analisis ruang kerja',
    saved: 'File Canvas disiapkan secara lokal.', exportFailed: 'File ekspor gagal dibuat.',
    loading: 'Membaca data observatorium...', localNotice: 'Sumber tanpa data terverifikasi ditandai tidak tersedia atau tidak diketahui.',
  },
  vi: {
    eyebrow: 'Foresight Paths / Trung tâm chỉ huy', title: 'Trung tâm chỉ huy Neural',
    subtitle: 'Tổng quan thống nhất về nguồn, sự kiện và cổng, với chỉ số có thể tái tạo và xuất Obsidian Canvas cục bộ.',
    refresh: 'Làm mới dữ liệu', export: 'Xuất .canvas', exportMarkdown: 'Xuất Markdown', signedIn: 'Đã đăng nhập Pi',
    premium: 'Thành viên Premium', active: 'Đang hoạt động', inactive: 'Không hoạt động hoặc chưa xác minh',
    signInToView: 'Đăng nhập Pi để xem trạng thái thành viên riêng tư.',
    hermes: 'Hermes cục bộ', hermesStatusBelow: 'Trạng thái ghép nối đã xác minh hiển thị bên dưới sau heartbeat thiết bị có chữ ký.', localCompute: 'Tính toán cục bộ',
    pfoBalance: 'Số dư PFO', readOnlyUnavailable: 'Chưa có nguồn chỉ đọc đã xác minh',
    localComputeNote: 'Chỉ số được tính trong trình duyệt, không gửi tới mô hình bên ngoài.',
    focus: 'Tập trung sự kiện bản đồ', coverage: 'Phạm vi dữ liệu',
    noCoverage: 'Không có ghi chú phạm vi bổ sung.', records: 'Bản ghi khả dụng',
    evidence: 'Phân loại bằng chứng', documented: 'Đã ghi nhận', disputed: 'Tranh chấp',
    symbolic: 'Biểu tượng', analysisLabel: 'Bản ghi phân tích không gian làm việc',
    saved: 'Tệp Canvas đã được chuẩn bị cục bộ.', exportFailed: 'Không thể tạo tệp xuất.',
    loading: 'Đang đọc dữ liệu quan sát...', localNotice: 'Nguồn không có dữ liệu xác minh được đánh dấu không khả dụng hoặc chưa rõ.',
  },
};

function asRecord(value: unknown): UnknownRecord {
  return value && typeof value === 'object' && !Array.isArray(value) ? value as UnknownRecord : {};
}

function asRecords(value: unknown): UnknownRecord[] {
  return Array.isArray(value) ? value.map(asRecord) : [];
}

function finite(value: unknown, fallback = 0): number {
  return typeof value === 'number' && Number.isFinite(value) ? value : fallback;
}

function bounded(value: number, min = 0, max = 100): number {
  return Math.max(min, Math.min(max, value));
}

function percent(value: unknown): number {
  const number = finite(value);
  return bounded(number <= 1 ? number * 100 : number);
}

function matchesSource(row: UnknownRecord, key: ObservatorySourceKey): boolean {
  const haystack = [row.source_key, row.display_name, row.source_type, row.name]
    .filter((value): value is string => typeof value === 'string')
    .join(' ').toLowerCase();
  return SOURCE_MATCHERS[key].some((needle) => haystack.includes(needle));
}

function countAttributedRows(rows: UnknownRecord[], domains: string[]): number {
  return rows.filter((row) => {
    const candidates = [row.source_domain, row.source, row.source_url, row.canonical_url, row.url];
    return candidates.some((candidate) => typeof candidate === 'string' &&
      domains.some((domain) => {
        try {
          const host = new URL(candidate.startsWith('http') ? candidate : 'https://' + candidate).hostname.toLowerCase();
          return host === domain || host.endsWith('.' + domain);
        } catch {
          return candidate.toLowerCase().includes(domain);
        }
      }));
  }).length;
}

function classifyEvidence(value: unknown): 'documented' | 'disputed' | 'symbolic' | null {
  if (value === 'documented') return 'documented';
  if (value === 'disputed') return 'disputed';
  if (value === 'symbolic') return 'symbolic';
  return null;
}

function mapFocusForSelection(
  selected: SelectedMapItem | null | undefined,
  events: LiveEvent[],
  signals: GlobalSensedSignal[],
): ObservatoryTelemetry['mapFocus'] {
  if (!selected) return undefined;
  if (selected.kind === 'event') {
    const event = events.find((item) => item.id === selected.id);
    if (!event) return undefined;
    return {
      lat: event.coordinates?.lat,
      lng: event.coordinates?.lng,
      eventId: event.id,
      region: event.coordinates?.city || event.coordinates?.regionCode,
    };
  }
  if (selected.kind === 'global_signal') {
    const signal = signals.find((item) => item.id === selected.id);
    return signal ? {
      lat: signal.lat,
      lng: signal.lng,
      eventId: signal.id,
      region: signal.locationName,
    } : undefined;
  }
  return undefined;
}

function createTelemetry(
  events: LiveEvent[],
  signals: GlobalSensedSignal[],
  overview: OverviewState | null,
  sense: SenseState | null,
  pi: { sdkConnected: boolean; premiumActive: boolean },
  selectedItem: SelectedMapItem | null | undefined,
  scenarioProbabilities?: ScenarioProbabilities,
): ObservatoryTelemetry {
  const registry = asRecords(overview?.data.sources);
  const news = asRecords(overview?.data.news);
  const hazards = asRecords(overview?.data.hazards);
  const risks = asRecords(overview?.data.risks);
  const newsDomains = [...OBSERVATORY_NEWS_SOURCE_DOMAINS];
  const domainBySource: Partial<Record<ObservatorySourceKey, string[]>> = {
    nasaFirms: ['firms.modaps.eosdis.nasa.gov'],
    gdacs: ['gdacs.org'],
    cisaKev: ['cisa.gov'],
    who: ['who.int'],
    cneos: ['cneos.jpl.nasa.gov', 'ssd.jpl.nasa.gov'],
  };
  const domainCount: Partial<Record<ObservatorySourceKey, number>> = {};
  for (const key of Object.keys(domainBySource) as ObservatorySourceKey[]) {
    domainCount[key] = countAttributedRows(
      key === 'gdelt' ? news : hazards,
      key === 'gdelt' ? newsDomains : domainBySource[key] || [],
    );
  }
  const sourceCounts: Record<ObservatorySourceKey, number> = {
    usgs: signals.filter((signal) => signal.source === 'USGS_Seismic').length,
    nasaEonet: signals.filter((signal) => signal.source === 'NASA_EONET').length,
    nasaFirms: domainCount.nasaFirms || 0,
    gdacs: signals.filter((signal) => signal.source === 'GDACS').length,
    gdelt: countAttributedRows(news, newsDomains),
    cisaKev: domainCount.cisaKev || 0,
    who: domainCount.who || 0,
    cneos: domainCount.cneos || 0,
  };

  const sourceStatus = {} as Record<ObservatorySourceKey, ObservatorySourceStatus>;
  for (const key of SOURCE_KEYS) {
    const apiStatus = sense?.sourceStatus?.[key === 'nasaEonet' ? 'nasaEonet' : key];
    const registryEntry = registry.find((row) => matchesSource(row, key));
    const registryPresent = Boolean(registryEntry && registryEntry.enabled !== false);
    if (key === 'usgs' || key === 'nasaEonet' || key === 'gdacs') {
      sourceStatus[key] = apiStatus === 'ok'
        ? 'live'
        : apiStatus === 'cached'
          ? 'cached'
        : apiStatus === 'unavailable'
          ? 'unavailable'
          : sourceCounts[key] > 0 ? 'live' : registryPresent ? 'registered' : 'unknown';
    } else if (sourceCounts[key] > 0) {
      sourceStatus[key] = 'live';
    } else {
      sourceStatus[key] = registryPresent ? 'registered' : 'unknown';
    }
  }

  const evidence = [
    ...events.map((event) => event.epistemicTier),
    ...signals.map((signal) => signal.epistemicTier),
    ...risks.map((risk) => risk.evidence_class),
    ...news.map((item) => item.evidence_class),
  ].map(classifyEvidence).filter((value): value is 'documented' | 'disputed' | 'symbolic' => value !== null);

  const now = Date.now();
  const recentSignalCount = signals.filter((signal) => {
    const timestamp = Date.parse(signal.publishedAtIso);
    return Number.isFinite(timestamp) && now - timestamp >= 0 && now - timestamp <= 24 * 60 * 60 * 1000;
  }).length;
  const disinfoPeak = events.reduce((max, event) => Math.max(max, finite(event.disinfoVelocity)), 0);
  const impactBps = events.reduce((sum, event) => sum + finite(event.marketImpactBps), 0);
  return deriveObservatoryTelemetry({
    sources: sourceCounts,
    sourceStatus,
    piNetwork: {
      sdkConnected: pi.sdkConnected,
      premiumActive: pi.premiumActive,
      hermesPaired: null,
      localModel: 'Client-side deterministic analysis',
    },
    metrics: {
      analysisRecords: events.length + risks.length,
      evidenceDocumented: evidence.filter((item) => item === 'documented').length,
      evidenceDisputed: evidence.filter((item) => item === 'disputed').length,
      evidenceSymbolic: evidence.filter((item) => item === 'symbolic').length,
      disinfoPeak,
      impactBps,
      resilienceScore: scenarioProbabilities ? percent(scenarioProbabilities.resilienceIndex) : 0,
      activeAgents: 0,
      draftContracts: 0,
      pfoBalanceReadOnly: 0,
    },
    metricAvailability: {
      activeAgents: 'unknown',
      draftContracts: 'unknown',
      pfoBalanceReadOnly: 'unknown',
    },
    scenarios: {
      chronicFragility: scenarioProbabilities ? percent(scenarioProbabilities.fragility) : null,
      digitalFragmentation: scenarioProbabilities ? percent(scenarioProbabilities.fragmentation) : null,
      structuralAdaptation: scenarioProbabilities ? percent(scenarioProbabilities.adaptation) : null,
      cyberEscalation: null,
    },
    mapFocus: mapFocusForSelection(selectedItem, events, signals),
    fetchedAtUtc: sense?.fetchedAtUtc || overview?.fetchedAtUtc,
    coverageNote: sense?.coverageNote || undefined,
    recentSignalCount,
  });
}

export default function CommandCenterCanvas({
  locale,
  events = [],
  signals: suppliedSignals,
  selectedItem = null,
  fullPage = false,
  scenarioProbabilities,
  senseSourceStatus,
  senseFetchedAtUtc,
  senseCoverageNote,
}: Props) {
  const copy = COPY[locale];
  const [fetchedSignals, setFetchedSignals] = useState<GlobalSensedSignal[]>([]);
  const signals = suppliedSignals ?? fetchedSignals;
  const [fetchedSense, setFetchedSense] = useState<SenseState | null>(null);
  const sense = useMemo<SenseState | null>(() => {
    if (senseSourceStatus || senseFetchedAtUtc || senseCoverageNote) {
      return { sourceStatus: senseSourceStatus, fetchedAtUtc: senseFetchedAtUtc, coverageNote: senseCoverageNote };
    }
    return fetchedSense;
  }, [senseSourceStatus, senseFetchedAtUtc, senseCoverageNote, fetchedSense]);
  const [overview, setOverview] = useState<OverviewState | null>(null);
  const [piState, setPiState] = useState({ sdkConnected: false, premiumActive: false });
  const [membership, setMembership] = useState<PiMembershipState | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [message, setMessage] = useState('');

  const readObservatory = useCallback(async () => {
    setRefreshing(true);
    try {
      const response = await fetch('/api/intelligence/overview', {
        credentials: 'same-origin',
        cache: 'no-store',
        signal: AbortSignal.timeout(9000),
      });
      if (response.ok) {
        const payload = await response.json() as UnknownRecord;
        setOverview({
          status: typeof payload.status === 'string' ? payload.status : 'unknown',
          data: Object.fromEntries(
            Object.entries(asRecord(payload.data)).map(([key, value]) => [key, asRecords(value)]),
          ),
          fetchedAtUtc: typeof payload.fetchedAtUtc === 'string' ? payload.fetchedAtUtc : undefined,
        });
      }
    } catch {
      setMessage(locale === 'ar' ? 'تعذر تحديث بعض السجلات؛ تُعرض البيانات المتاحة فقط.' : 'Some records could not be refreshed; only available data is shown.');
    } finally {
      setRefreshing(false);
      setLoading(false);
    }
  }, [locale]);

  useEffect(() => {
    const start = () => { void readObservatory(); };
    queueMicrotask(start);
  }, [readObservatory]);

  useEffect(() => {
    if (suppliedSignals !== undefined) return;
    let cancelled = false;
    fetch('/api/global-sense', {
      credentials: 'same-origin',
      cache: 'no-store',
      signal: AbortSignal.timeout(9000),
    }).then(async (response) => {
      const payload = await response.json() as UnknownRecord;
      if (cancelled || !Array.isArray(payload.signals)) return;
      setFetchedSignals(payload.signals as GlobalSensedSignal[]);
      setFetchedSense({
        sourceStatus: asRecord(payload.sourceStatus) as Record<string, string>,
        sources: asRecord(payload.sources) as Record<string, number>,
        fetchedAtUtc: typeof payload.fetchedAtUtc === 'string' ? payload.fetchedAtUtc : undefined,
        coverageNote: typeof payload.coverageNote === 'string' ? payload.coverageNote : undefined,
      });
    }).catch(() => {
      if (!cancelled) setMessage(locale === 'ar' ? 'تعذر الوصول إلى بعض إشارات المرصد.' : 'Some observatory signals are currently unavailable.');
    });
    return () => { cancelled = true; };
  }, [suppliedSignals, locale]);

  useEffect(() => {
    let cancelled = false;
    const sdkConnected = typeof window !== 'undefined' && Boolean(window.Pi);
    if (sdkConnected) queueMicrotask(() => { if (!cancelled) setPiState((current) => ({ ...current, sdkConnected: true })); });
    if (!sdkConnected) return;
    fetch('/api/pi/subscriptions/status', {
      credentials: 'same-origin',
      cache: 'no-store',
      signal: AbortSignal.timeout(7000),
    }).then(async (response) => {
      const payload = await response.json() as UnknownRecord;
      if (cancelled) return;
      const authenticated = payload.authenticated === true;
      const active = authenticated && payload.active === true;
      setMembership({
        authenticated,
        active,
        status: typeof payload.status === 'string' ? payload.status : 'unknown',
        expiresAt: typeof payload.expiresAt === 'string' ? payload.expiresAt : null,
      });
      setPiState({ sdkConnected: true, premiumActive: active });
    }).catch(() => {
      if (!cancelled) setMembership(null);
    });
    return () => { cancelled = true; };
  }, []);

  const telemetry = useMemo(
    () => createTelemetry(events, signals, overview, sense, piState, selectedItem, scenarioProbabilities),
    [events, signals, overview, sense, piState, selectedItem, scenarioProbabilities],
  );

  const focusMap = useCallback(() => {
    const map = document.getElementById('global-intelligence');
    if (map) {
      map.scrollIntoView({ behavior: 'smooth', block: 'start' });
    } else {
      window.location.assign('/#global-intelligence');
    }
  }, []);

  const exportCanvas = useCallback(() => {
    try {
      const canvas = exportToObsidianJsonCanvas(telemetry);
      const body = JSON.stringify(canvas, null, 2);
      const blob = new Blob([body], { type: 'application/json;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement('a');
      anchor.href = url;
      anchor.download = 'foresight-paths-command-center.canvas';
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      URL.revokeObjectURL(url);
      setMessage(copy.saved);
    } catch {
      setMessage(copy.exportFailed);
    }
  }, [copy.exportFailed, copy.saved, telemetry]);

  const exportMarkdown = useCallback(() => {
    try {
      const rows = SOURCE_KEYS.map((key) =>
        '- ' + key + ': ' + telemetry.sources[key] + ' — ' + telemetry.sourceStatus[key]
      );
      const lines = [
        '# Foresight Paths — Command Center',
        '',
        'Generated locally from the observations currently available to this browser.',
        '',
        '## Source coverage',
        ...rows,
        '',
        '## Derived indicators',
        '- Φπ: ' + telemetry.metrics.phiPi.toFixed(4) + ' rad (0–π)',
        '- Hπ: ' + telemetry.metrics.entropyHpi.toFixed(4) + ' (normalized Shannon entropy)',
        '- Rnext: ' + (telemetry.metrics.rNext * 100).toFixed(2) + '% (heuristic index)',
        '- Workspace analysis records: ' + telemetry.metrics.analysisRecords,
        '',
        '## Evidence classification',
        '- Documented: ' + telemetry.metrics.evidenceDocumented,
        '- Disputed: ' + telemetry.metrics.evidenceDisputed,
        '- Symbolic: ' + telemetry.metrics.evidenceSymbolic,
        '',
        '## Selected map context',
        telemetry.mapFocus
          ? '- ' + [telemetry.mapFocus.eventId, telemetry.mapFocus.region, telemetry.mapFocus.lat, telemetry.mapFocus.lng].filter((value) => value !== undefined && value !== null).join(' · ')
          : 'No map event selected.',
        '',
        '## Review boundaries',
        '- These indicators are deterministic exploratory heuristics, not calibrated probabilities or proof of causation.',
        '- Unavailable source counts are not replaced with synthetic records.',
        '- No agent, contract, payment, transfer, or reward action is authorized by this export.',
        '- Private Pioneer identifiers, access tokens, payment records, and server credentials are not included.',
      ];
      const blob = new Blob([lines.join('\n')], { type: 'text/markdown;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement('a');
      anchor.href = url;
      anchor.download = 'foresight-paths-command-center.md';
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      URL.revokeObjectURL(url);
      setMessage(copy.saved);
    } catch {
      setMessage(copy.exportFailed);
    }
  }, [copy.exportFailed, copy.saved, telemetry]);

  const evidenceTotal = telemetry.metrics.evidenceDocumented
    + telemetry.metrics.evidenceDisputed
    + telemetry.metrics.evidenceSymbolic;
  const statusLine = loading
    ? copy.loading
    : telemetry.metrics.analysisRecords + ' ' + copy.analysisLabel.toLowerCase();

  return (
    <section
      aria-labelledby="command-center-heading"
      dir={locale === 'ar' ? 'rtl' : 'ltr'}
      className={(fullPage ? 'min-h-[calc(100vh-8rem)] px-3 py-5 md:px-6' : 'mx-4 my-5 md:mx-6')}
    >
      <div className="mx-auto max-w-[1600px]">
        <div className="mb-4 flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-[10px] font-bold uppercase tracking-[0.22em] text-amber-200/80">{copy.eyebrow}</p>
            <h1 id="command-center-heading" className="mt-1 text-xl font-bold text-white md:text-2xl">{copy.title}</h1>
            <p className="mt-2 max-w-3xl text-xs leading-6 text-slate-400">{copy.subtitle}</p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => void readObservatory()}
              disabled={refreshing}
              className="inline-flex min-h-10 items-center gap-2 rounded-lg border border-white/15 bg-white/[0.04] px-3 py-2 text-xs font-semibold text-slate-200 transition hover:bg-white/10 disabled:opacity-50"
            >
              <RefreshCw className={'h-4 w-4 ' + (refreshing ? 'animate-spin' : '')} aria-hidden="true" />
              {copy.refresh}
            </button>
            <button
              type="button"
              onClick={exportCanvas}
              className="inline-flex min-h-10 items-center gap-2 rounded-lg bg-violet-600 px-4 py-2 text-xs font-bold text-white shadow-lg shadow-violet-950/30 transition hover:bg-violet-500 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violet-300"
            >
              <Download className="h-4 w-4" aria-hidden="true" />
              {copy.export}
            </button>
            <button
              type="button"
              onClick={exportMarkdown}
              className="inline-flex min-h-10 items-center gap-2 rounded-lg border border-violet-300/25 bg-violet-300/[0.06] px-3 py-2 text-xs font-semibold text-violet-100 transition hover:bg-violet-300/10"
            >
              <FileText className="h-4 w-4" aria-hidden="true" />
              {copy.exportMarkdown}
            </button>
          </div>
        </div>

        <div className="mb-4 grid gap-3 md:grid-cols-3">
          <article className="rounded-xl border border-violet-300/20 bg-violet-300/[0.055] p-4">
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs font-semibold text-violet-100">{copy.localCompute}</p>
              <FileText className="h-4 w-4 text-violet-200" aria-hidden="true" />
            </div>
            <p className="mt-2 text-sm font-semibold text-white">{copy.localComputeNote}</p>
          </article>
          <article className="rounded-xl border border-violet-300/20 bg-white/[0.025] p-4">
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs font-semibold text-slate-200">{copy.hermes}</p>
              <LockKeyhole className="h-4 w-4 text-slate-400" aria-hidden="true" />
            </div>
            <p className="mt-2 text-sm font-semibold text-amber-100">{copy.hermesStatusBelow}</p>
          </article>
          {membership?.authenticated === true && (
            <article className="rounded-xl border border-amber-300/20 bg-amber-300/[0.045] p-4">
              <p className="text-xs font-semibold text-amber-100">{copy.premium}</p>
              <p className="mt-2 text-sm font-bold text-white">{membership.active ? copy.active : copy.inactive}</p>
              {membership.expiresAt && <p className="mt-1 text-[10px] text-slate-400">{new Date(membership.expiresAt).toLocaleDateString(locale)}</p>}
              <p className="mt-2 text-[10px] text-amber-100/80">{copy.pfoBalance}: {copy.readOnlyUnavailable}</p>
              <p className="mt-1 text-[10px] text-amber-100/60">{copy.signedIn}</p>
            </article>
          )}
          {(!membership || membership.authenticated !== true) && piState.sdkConnected && (
            <article className="rounded-xl border border-white/10 bg-white/[0.025] p-4">
              <p className="text-xs font-semibold text-slate-200">{copy.premium}</p>
              <p className="mt-2 text-xs leading-5 text-slate-400">{copy.signInToView}</p>
            </article>
          )}
        </div>

        <DynamicNeuralGraph telemetry={telemetry} locale={locale} onFocusMapEvent={telemetry.mapFocus ? focusMap : undefined} />

        <Neural4DEngine telemetry={telemetry} />

        <div className="mt-4 grid gap-3 lg:grid-cols-[1.2fr_1fr]">
          <article className="rounded-xl border border-white/10 bg-[#0B111D] p-4">
            <h3 className="text-sm font-bold text-white">{copy.evidence}</h3>
            <div className="mt-3 grid grid-cols-3 gap-2">
              <div className="rounded-lg bg-white/[0.04] p-3"><p className="text-[10px] text-slate-400">{copy.documented}</p><p className="mt-1 text-xl font-bold tabular-nums text-emerald-200">{telemetry.metrics.evidenceDocumented}</p></div>
              <div className="rounded-lg bg-white/[0.04] p-3"><p className="text-[10px] text-slate-400">{copy.disputed}</p><p className="mt-1 text-xl font-bold tabular-nums text-amber-200">{telemetry.metrics.evidenceDisputed}</p></div>
              <div className="rounded-lg bg-white/[0.04] p-3"><p className="text-[10px] text-slate-400">{copy.symbolic}</p><p className="mt-1 text-xl font-bold tabular-nums text-violet-200">{telemetry.metrics.evidenceSymbolic}</p></div>
            </div>
            <p className="mt-3 text-[10px] leading-5 text-slate-500">
              {copy.records}: {telemetry.metrics.analysisRecords} · {copy.evidence}: {evidenceTotal}
            </p>
          </article>
          <article className="rounded-xl border border-white/10 bg-[#0B111D] p-4">
            <h3 className="text-sm font-bold text-white">{copy.coverage}</h3>
            <p className="mt-2 text-xs leading-6 text-slate-400">{telemetry.coverageNote || copy.noCoverage}</p>
            {telemetry.fetchedAtUtc && <p className="mt-2 text-[10px] text-slate-500">{new Date(telemetry.fetchedAtUtc).toLocaleString(locale)}</p>}
            <p className="mt-2 text-[10px] leading-5 text-slate-500">{copy.localNotice}</p>
          </article>
        </div>

        {message && <p role="status" className="mt-3 rounded-lg border border-violet-300/15 bg-violet-300/[0.04] px-3 py-2 text-xs text-violet-100">{message}</p>}
        {statusLine && loading && <p role="status" className="mt-2 text-[10px] text-slate-500">{statusLine}</p>}
      </div>
    </section>
  );
}
