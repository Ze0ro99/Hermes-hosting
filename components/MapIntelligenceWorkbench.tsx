'use client';

import { useEffect, useMemo, useState } from 'react';
import { Activity, AlertTriangle, Clock3, Globe2, Radio, TrendingUp } from 'lucide-react';
import type { AppLocale, ForecastBranch, GlobalSensedSignal, SelectedMapItem } from '@/lib/types';
import { buildMapIntelligenceSnapshot } from '@/lib/map-intelligence-workbench.mjs';

type DeskTab = 'observations' | 'forecasts' | 'risk';
type Props = {
  locale: AppLocale;
  signals: GlobalSensedSignal[];
  forecasts: ForecastBranch[];
  lastSenseUtc: string | null;
  sourceStatus?: Record<string, string> | null;
  coverageNote?: string | null;
  onSelectItem: (item: SelectedMapItem) => void;
};

const COPY: Record<AppLocale, {
  eyebrow: string; title: string; subtitle: string; observations: string; forecasts: string; risk: string;
  fresh: string; stale: string; cached: string; unavailable: string; refreshed: string; poll: string;
  emptySignals: string; emptyForecasts: string; source: string; observed: string; severity: string;
  horizon: string; modelWeight: string; complement: string; disclaimer: string;
  categories: Record<string, string>; sources: Record<string, string>;
  noFearIndex: string; healthCaveat: string; sourceCoverage: string; partial: string; connected: string; observationCountLabel: string;
}> = {
  en: {
    eyebrow: 'LIVE MAP INTELLIGENCE', title: 'Map signal desk',
    subtitle: 'Source-attributed observations, scenario branches and coverage controls linked to the map.',
    observations: 'Observations', forecasts: 'Forecasts', risk: 'Risk families',
    fresh: 'Fresh feed response', stale: 'Feed response is stale', cached: 'Cached observation (not live)', unavailable: 'No successful refresh recorded',
    refreshed: 'Last fetch (UTC)', poll: 'Refresh target: 90 seconds · upstream timing varies',
    emptySignals: 'No valid geolocated observations are available from the connected feeds.',
    emptyForecasts: 'No scenario branches are available for the current source set.',
    source: 'Source', observed: 'Observed', severity: 'Source severity',
    horizon: 'Horizon', modelWeight: 'Model weight', complement: 'Complementary weight',
    disclaimer: 'Scenario weights are heuristic and uncalibrated. The complementary value is the remainder of the model weight, not a calibrated real-world probability.',
    categories: { seismic: 'Seismic', natural_hazard: 'Natural hazards', cyber_infra: 'Cyber / infrastructure', maritime: 'Maritime' },
    sources: { USGS_Seismic: 'USGS', NASA_EONET: 'NASA EONET', GDACS: 'GDACS', OSINT_Relay: 'OSINT relay' },
    noFearIndex: 'No verified global fear/sentiment index is connected. This desk shows observed signal counts, not an invented fear score.',
    healthCaveat: 'Public-health coverage currently comes through categorized news; no dedicated, validated outbreak-alert feed is represented in this map snapshot.',
    sourceCoverage: 'Source coverage', partial: 'Partial', connected: 'Connected', observationCountLabel: 'observations',
  },
  ar: {
    eyebrow: 'استخبارات الخريطة المباشرة', title: 'مركز إشارات الخريطة',
    subtitle: 'رصد منسوب إلى مصادره، وفروع سيناريوهات، ومتابعة التغطية المرتبطة بالخريطة.',
    observations: 'الرصد', forecasts: 'التنبؤات', risk: 'عائلات المخاطر',
    fresh: 'استجابة المصادر حديثة', stale: 'استجابة المصادر قديمة', cached: 'بيانات مخزنة (ليست مباشرة)', unavailable: 'لا يوجد تحديث ناجح مسجل',
    refreshed: 'آخر جلب (UTC)', poll: 'التحديث المستهدف: 90 ثانية · توقيت المصادر يختلف',
    emptySignals: 'لا توجد حاليًا ملاحظات جغرافية صالحة من المصادر المتصلة.',
    emptyForecasts: 'لا توجد فروع سيناريوهات لمجموعة المصادر الحالية.',
    source: 'المصدر', observed: 'وقت الرصد', severity: 'شدة المصدر',
    horizon: 'الأفق الزمني', modelWeight: 'وزن النموذج', complement: 'الوزن المكمل',
    disclaimer: 'أوزان السيناريوهات استدلالية وغير معايرة. القيمة المكملة هي بقية وزن النموذج وليست احتمالًا واقعيًا معايرًا.',
    categories: { seismic: 'زلازل', natural_hazard: 'كوارث طبيعية', cyber_infra: 'سيبراني / بنية تحتية', maritime: 'ملاحة وبحار' },
    sources: { USGS_Seismic: 'USGS', NASA_EONET: 'NASA EONET', GDACS: 'GDACS', OSINT_Relay: 'OSINT' },
    noFearIndex: 'لا يوجد مؤشر خوف أو معنويات عالمي موثق متصل حاليًا. يعرض المركز أعداد الإشارات المرصودة ولا يخترع مؤشر خوف.',
    healthCaveat: 'تغطية الصحة العامة تأتي حاليًا عبر تصنيفات الأخبار؛ لا يمثل هذا العرض موجزًا متخصصًا ومتحققًا لتنبيهات تفشي الأمراض.',
    sourceCoverage: 'تغطية المصادر', partial: 'جزئية', connected: 'متصل', observationCountLabel: 'إشارات مرصودة',
  },
  fr: {
    eyebrow: 'INTELLIGENCE CARTOGRAPHIQUE', title: 'Centre des signaux',
    subtitle: 'Observations attribuées aux sources, scénarios et état de couverture liés à la carte.',
    observations: 'Observations', forecasts: 'Prévisions', risk: 'Familles de risques',
    fresh: 'Flux récent', stale: 'Flux obsolète', cached: 'Observation en cache (non directe)', unavailable: 'Aucune actualisation réussie',
    refreshed: 'Dernière lecture (UTC)', poll: 'Actualisation cible : 90 s · délais amont variables',
    emptySignals: 'Aucune observation géolocalisée valide provenant des flux connectés.',
    emptyForecasts: 'Aucun scénario disponible pour les sources actuelles.',
    source: 'Source', observed: 'Observé', severity: 'Gravité source',
    horizon: 'Horizon', modelWeight: 'Poids du modèle', complement: 'Poids complémentaire',
    disclaimer: 'Les poids sont heuristiques et non calibrés. Le complément est le reste du poids du modèle, pas une probabilité réelle calibrée.',
    categories: { seismic: 'Sismique', natural_hazard: 'Aléas naturels', cyber_infra: 'Cyber / infrastructure', maritime: 'Maritime' },
    sources: { USGS_Seismic: 'USGS', NASA_EONET: 'NASA EONET', GDACS: 'GDACS', OSINT_Relay: 'Relais OSINT' },
    noFearIndex: 'Aucun indice mondial vérifié de peur/sentiment n’est connecté. Seuls les nombres de signaux observés sont affichés.',
    healthCaveat: 'La santé publique est actuellement couverte par les catégories de nouvelles ; aucun flux dédié et validé d’alertes épidémiques n’est représenté ici.',
    sourceCoverage: 'Couverture des sources', partial: 'Partielle', connected: 'Connecté', observationCountLabel: 'observations',
  },
  id: {
    eyebrow: 'INTELIJEN PETA LANGSUNG', title: 'Pusat sinyal peta',
    subtitle: 'Observasi bersumber, cabang skenario, dan cakupan data yang terhubung ke peta.',
    observations: 'Observasi', forecasts: 'Prakiraan', risk: 'Kelompok risiko',
    fresh: 'Umpan terbaru', stale: 'Umpan kedaluwarsa', cached: 'Observasi cache (bukan langsung)', unavailable: 'Belum ada pembaruan berhasil',
    refreshed: 'Pengambilan terakhir (UTC)', poll: 'Target pembaruan: 90 detik · waktu sumber bervariasi',
    emptySignals: 'Tidak ada observasi berkoordinat valid dari umpan yang terhubung.',
    emptyForecasts: 'Tidak ada cabang skenario untuk kumpulan sumber saat ini.',
    source: 'Sumber', observed: 'Diamati', severity: 'Tingkat sumber',
    horizon: 'Horizon', modelWeight: 'Bobot model', complement: 'Bobot pelengkap',
    disclaimer: 'Bobot skenario bersifat heuristik dan belum terkalibrasi. Nilai pelengkap adalah sisa bobot model, bukan probabilitas dunia nyata yang terkalibrasi.',
    categories: { seismic: 'Seismik', natural_hazard: 'Bahaya alam', cyber_infra: 'Siber / infrastruktur', maritime: 'Maritim' },
    sources: { USGS_Seismic: 'USGS', NASA_EONET: 'NASA EONET', GDACS: 'GDACS', OSINT_Relay: 'Relay OSINT' },
    noFearIndex: 'Belum ada indeks ketakutan/sentimen global terverifikasi yang terhubung. Panel menampilkan jumlah sinyal, bukan skor rekaan.',
    healthCaveat: 'Cakupan kesehatan publik saat ini berasal dari kategori berita; belum ada umpan peringatan wabah khusus yang tervalidasi.',
    sourceCoverage: 'Cakupan sumber', partial: 'Parsial', connected: 'Terhubung', observationCountLabel: 'observasi',
  },
  vi: {
    eyebrow: 'TRÍ TUỆ BẢN ĐỒ TRỰC TIẾP', title: 'Trung tâm tín hiệu bản đồ',
    subtitle: 'Quan sát có nguồn, nhánh kịch bản và tình trạng bao phủ dữ liệu liên kết với bản đồ.',
    observations: 'Quan sát', forecasts: 'Dự báo', risk: 'Nhóm rủi ro',
    fresh: 'Nguồn dữ liệu mới', stale: 'Nguồn dữ liệu đã cũ', cached: 'Quan sát đã lưu đệm (không trực tiếp)', unavailable: 'Chưa ghi nhận lần cập nhật thành công',
    refreshed: 'Lần lấy dữ liệu cuối (UTC)', poll: 'Mục tiêu làm mới: 90 giây · thời gian nguồn thay đổi',
    emptySignals: 'Không có quan sát địa lý hợp lệ từ các nguồn đã kết nối.',
    emptyForecasts: 'Không có nhánh kịch bản cho tập nguồn hiện tại.',
    source: 'Nguồn', observed: 'Thời điểm quan sát', severity: 'Mức độ từ nguồn',
    horizon: 'Khung thời gian', modelWeight: 'Trọng số mô hình', complement: 'Trọng số bổ sung',
    disclaimer: 'Trọng số kịch bản mang tính heuristic và chưa được hiệu chỉnh. Giá trị bổ sung là phần còn lại của trọng số mô hình, không phải xác suất thực tế đã hiệu chỉnh.',
    categories: { seismic: 'Địa chấn', natural_hazard: 'Thiên tai', cyber_infra: 'An ninh mạng / hạ tầng', maritime: 'Hàng hải' },
    sources: { USGS_Seismic: 'USGS', NASA_EONET: 'NASA EONET', GDACS: 'GDACS', OSINT_Relay: 'OSINT relay' },
    noFearIndex: 'Chưa có chỉ số sợ hãi/tâm lý toàn cầu đã xác minh được kết nối. Bảng chỉ hiển thị số tín hiệu quan sát.',
    healthCaveat: 'Y tế công cộng hiện được bao phủ qua danh mục tin tức; bản đồ chưa có nguồn cảnh báo bùng phát dịch chuyên biệt đã xác thực.',
    sourceCoverage: 'Độ bao phủ nguồn', partial: 'Một phần', connected: 'Đã kết nối', observationCountLabel: 'tín hiệu quan sát',
  },
};

const CATEGORY_ICONS = {
  seismic: Activity,
  natural_hazard: AlertTriangle,
  cyber_infra: Globe2,
  maritime: Radio,
} as const;

function dateLabel(value: string | null, locale: AppLocale) {
  if (!value) return '—';
  const date = new Date(value);
  return Number.isFinite(date.getTime())
    ? date.toLocaleString(locale === 'ar' ? 'ar-JO' : locale, { dateStyle: 'medium', timeStyle: 'short', timeZone: 'UTC' })
    : '—';
}

function numberLabel(value: number, locale: AppLocale, digits = 0) {
  return new Intl.NumberFormat(locale === 'ar' ? 'ar-JO' : locale, {
    maximumFractionDigits: digits,
    minimumFractionDigits: digits,
  }).format(value);
}

function sourceStateLabel(value: string, copy: typeof COPY[AppLocale]) {
  if (value === 'ok') return copy.connected;
  if (value === 'cached') return copy.cached;
  if (value === 'unavailable') return copy.unavailable;
  return '—';
}

export default function MapIntelligenceWorkbench({
  locale, signals, forecasts, lastSenseUtc, sourceStatus, coverageNote, onSelectItem,
}: Props) {
  const [tab, setTab] = useState<DeskTab>('observations');
  const [clockNow, setClockNow] = useState(() => Date.now());
  const copy = COPY[locale];

  useEffect(() => {
    const refreshClock = () => setClockNow(Date.now());
    const interval = window.setInterval(() => {
      if (document.visibilityState === 'visible') refreshClock();
    }, 30_000);
    const onVisibilityChange = () => {
      if (document.visibilityState === 'visible') refreshClock();
    };
    document.addEventListener('visibilitychange', onVisibilityChange);
    window.addEventListener('focus', refreshClock);
    return () => {
      window.clearInterval(interval);
      document.removeEventListener('visibilitychange', onVisibilityChange);
      window.removeEventListener('focus', refreshClock);
    };
  }, []);
  const snapshot = useMemo(() => buildMapIntelligenceSnapshot({
    signals, forecasts, sourceStatus: sourceStatus ?? {}, lastSenseUtc, now: clockNow,
  }), [signals, forecasts, sourceStatus, lastSenseUtc, clockNow]);
  const dir = locale === 'ar' ? 'rtl' : 'ltr';
  const freshnessText = snapshot.freshness === 'fresh'
    ? copy.fresh
    : snapshot.freshness === 'stale'
      ? copy.stale
      : copy.unavailable;
  const freshnessTone = snapshot.freshness === 'fresh'
    ? 'border-emerald-300/30 bg-emerald-300/10 text-emerald-100'
    : snapshot.freshness === 'stale'
      ? 'border-amber-300/30 bg-amber-300/10 text-amber-100'
      : 'border-slate-300/20 bg-slate-300/[0.06] text-slate-300';

  return (
    <section dir={dir} aria-labelledby="map-intelligence-title" className="mx-4 my-4 overflow-hidden rounded-2xl border border-violet-300/20 bg-[#0B0B14] shadow-[0_16px_48px_rgba(0,0,0,0.18)] md:mx-6">
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 px-4 py-4 md:px-5">
        <div className="min-w-0">
          <p className="text-[10px] font-semibold tracking-[0.18em] text-violet-200/80">{copy.eyebrow}</p>
          <h2 id="map-intelligence-title" className="mt-1 text-base font-bold text-white">{copy.title}</h2>
          <p className="mt-1 max-w-3xl text-xs leading-5 text-slate-400">{copy.subtitle}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <span className={`inline-flex min-h-9 items-center gap-1.5 rounded-lg border px-3 py-2 text-[11px] font-semibold ${freshnessTone}`}>
            <span className="h-2 w-2 rounded-full bg-current motion-safe:animate-pulse motion-reduce:animate-none" aria-hidden="true" />
            {freshnessText}
          </span>
          <span className="inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-white/10 bg-white/[0.03] px-3 py-2 text-[11px] text-slate-300">
            <Clock3 className="h-3.5 w-3.5" aria-hidden="true" />
            {snapshot.lastSenseUtc ? dateLabel(snapshot.lastSenseUtc, locale) : '—'}
          </span>
        </div>
      </header>

      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 px-4 py-3">
        <div className="flex flex-wrap gap-2" role="tablist" aria-label={copy.title}>
          {([
            ['observations', copy.observations, Activity],
            ['forecasts', copy.forecasts, TrendingUp],
            ['risk', copy.risk, AlertTriangle],
          ] as const).map(([key, label, Icon]) => (
            <button key={key} type="button" role="tab" aria-selected={tab === key} onClick={() => setTab(key)}
              className={`inline-flex min-h-11 items-center gap-2 rounded-lg border px-3 py-2 text-xs font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violet-300 ${tab === key ? 'border-violet-300/40 bg-violet-300/15 text-white' : 'border-white/10 bg-white/[0.02] text-slate-300 hover:border-violet-300/30'}`}>
              <Icon className="h-4 w-4" aria-hidden="true" />{label}
            </button>
          ))}
        </div>
        <p className="text-[10px] text-slate-500">{copy.poll}</p>
      </div>

      <div className="p-4 md:p-5" role="tabpanel">
        {tab === 'observations' && (
          snapshot.signals.length === 0 ? (
            <p className="rounded-xl border border-white/10 bg-white/[0.02] p-5 text-sm text-slate-400">{copy.emptySignals}</p>
          ) : (
            <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
              {snapshot.signals.slice(0, 6).map((signal) => (
                <button key={signal.id} type="button" onClick={() => onSelectItem({ kind: 'global_signal', id: signal.id })}
                  className="min-h-28 rounded-xl border border-white/10 bg-white/[0.025] p-3 text-start transition hover:border-cyan-300/40 hover:bg-cyan-300/[0.04] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-300">
                  <div className="flex items-center justify-between gap-2 text-[10px] text-slate-400">
                    <span>{copy.sources[signal.source] || signal.source}</span>
                    <span className="truncate">{dateLabel(signal.observationTimestamp, locale)}</span>
                  </div>
                  <p className="mt-2 line-clamp-2 text-sm font-semibold text-white">{signal.title}</p>
                  <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-[10px] text-slate-400">
                    <span>{signal.locationName}</span>
                    <span>{copy.severity}: {signal.severityLabel || '—'}</span>
                  </div>
                </button>
              ))}
            </div>
          )
        )}

        {tab === 'forecasts' && (
          snapshot.forecasts.length === 0 ? (
            <p className="rounded-xl border border-white/10 bg-white/[0.02] p-5 text-sm text-slate-400">{copy.emptyForecasts}</p>
          ) : (
            <div className="grid gap-3 md:grid-cols-2">
              {snapshot.forecasts.slice(0, 6).map((forecast) => (
                <button key={forecast.id} type="button" onClick={() => onSelectItem({ kind: 'forecast', id: forecast.id })}
                  className="min-h-32 rounded-xl border border-violet-300/15 bg-violet-300/[0.035] p-3 text-start transition hover:border-violet-300/40 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violet-300">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-[10px] font-semibold text-violet-200">{forecast.horizonLabel || '—'}</span>
                    <span className="text-[10px] text-slate-500">{copy.modelWeight}: ≈{numberLabel(forecast.modelWeightPct, locale, 1)}%</span>
                  </div>
                  <p className="mt-2 text-sm font-semibold text-white">{forecast.title}</p>
                  <div className="mt-3 grid grid-cols-2 gap-2">
                    <div className="rounded-lg bg-white/[0.04] p-2">
                      <p className="text-[9px] text-slate-400">{copy.modelWeight}</p>
                      <p className="mt-1 font-mono text-sm font-bold text-violet-100">≈{numberLabel(forecast.modelWeightPct, locale, 1)}%</p>
                    </div>
                    <div className="rounded-lg bg-white/[0.04] p-2">
                      <p className="text-[9px] text-slate-400">{copy.complement}</p>
                      <p className="mt-1 font-mono text-sm font-bold text-slate-200">≈{numberLabel(forecast.complementaryModelWeightPct, locale, 1)}%</p>
                    </div>
                  </div>
                  {forecast.triggerCondition && <p className="mt-2 line-clamp-2 text-[10px] leading-4 text-slate-400">{forecast.triggerCondition}</p>}
                </button>
              ))}
            </div>
          )
        )}

        {tab === 'risk' && (
          <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
            {Object.entries(snapshot.categoryCounts).map(([category, count]) => {
              const Icon = CATEGORY_ICONS[category as keyof typeof CATEGORY_ICONS];
              return (
                <div key={category} className="rounded-xl border border-white/10 bg-white/[0.025] p-3">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-white">{copy.categories[category] || category}</span>
                    <Icon className="h-4 w-4 text-violet-200" aria-hidden="true" />
                  </div>
                  <p className="mt-2 font-mono text-2xl font-bold tabular-nums text-white">{numberLabel(count, locale)}</p>
                  <p className="mt-1 text-[10px] text-slate-500">{copy.observationCountLabel}</p>
                </div>
              );
            })}
          </div>
        )}

        {tab === 'risk' && (
          <div className="mt-3 grid gap-3 lg:grid-cols-2">
            <div className="rounded-xl border border-amber-300/15 bg-amber-300/[0.035] p-3 text-xs leading-5 text-amber-100">{copy.noFearIndex}</div>
            <div className="rounded-xl border border-white/10 bg-white/[0.025] p-3 text-xs leading-5 text-slate-300">{copy.healthCaveat}</div>
          </div>
        )}

        <div className="mt-4 border-t border-white/10 pt-3">
          <div className="flex flex-wrap items-center gap-2">
            {Object.entries(snapshot.sourceStatus).map(([source, status]) => (
              <span key={source} className="rounded-md border border-white/10 bg-white/[0.025] px-2 py-1 text-[10px] text-slate-300">
                {copy.sources[source] || source}: {sourceStateLabel(status, copy)}
              </span>
            ))}
          </div>
          {coverageNote && <p className="mt-2 text-[10px] leading-5 text-slate-500">{coverageNote}</p>}
          <p className="mt-2 flex items-start gap-2 text-[10px] leading-5 text-slate-500">
            <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            {copy.disclaimer}
          </p>
        </div>
      </div>
    </section>
  );
}
