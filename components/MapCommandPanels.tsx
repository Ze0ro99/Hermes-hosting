'use client';

import {
  Activity, AlertTriangle, Clock3, ExternalLink, Globe2, Layers3, MapPin, Radio, Signal, TrendingUp,
} from 'lucide-react';
import type { AppLocale, ForecastBranch, GlobalSensedSignal, LiveEvent, SelectedMapItem } from '@/lib/types';

type Props = {
  side: 'zone' | 'inspector';
  locale: AppLocale;
  events: LiveEvent[];
  forecasts: ForecastBranch[];
  signals: GlobalSensedSignal[];
  sourceStatus?: Record<string, string> | null;
  lastSenseUtc: string | null;
  selectedItem: SelectedMapItem | null;
  onSelectItem: (item: SelectedMapItem) => void;
};

type PanelCopy = {
  zoneEyebrow: string;
  zoneTitle: string;
  overview: string;
  signals: string;
  events: string;
  branches: string;
  coverage: string;
  responding: string;
  workspaceEvents: string;
  alertEyebrow: string;
  alertTitle: string;
  latestSignals: string;
  selected: string;
  selectHint: string;
  source: string;
  category: string;
  observed: string;
  location: string;
  sourceSeverity: string;
  evidenceTier: string;
  reliability: string;
  horizon: string;
  modelWeight: string;
  heuristic: string;
  trigger: string;
  openSource: string;
  noEvents: string;
  noSignals: string;
  live: string;
  cached: string;
  unavailable: string;
  unknown: string;
  categories: Record<string, string>;
};

const COPY: Record<AppLocale, PanelCopy> = {
  en: {
    zoneEyebrow: 'SITUATION ROOM', zoneTitle: 'Zone monitor', overview: 'Workspace overview',
    signals: 'Source signals', events: 'Workspace events', branches: 'Scenario branches',
    coverage: 'Source coverage', responding: 'Responding', workspaceEvents: 'Research timeline',
    alertEyebrow: 'SIGNAL MONITOR', alertTitle: 'Incoming signals', latestSignals: 'Latest observations',
    selected: 'Selected intelligence', selectHint: 'Select a marker or signal to inspect its source, location and evidence context.',
    source: 'Source', category: 'Signal family', observed: 'Observed (UTC)', location: 'Location',
    sourceSeverity: 'Source severity', evidenceTier: 'Evidence tier', reliability: 'Reliability label',
    horizon: 'Scenario horizon', modelWeight: 'Model weight', heuristic: 'Heuristic only · not a calibrated probability',
    trigger: 'Trigger condition', openSource: 'Open source record', noEvents: 'No workspace events are available in the current view.',
    noSignals: 'No valid source observations are available yet.', live: 'Responding', cached: 'Cached',
    unavailable: 'Unavailable', unknown: 'Not reported',
    categories: { seismic: 'Seismic', natural_hazard: 'Natural hazards', cyber_infra: 'Cyber / infrastructure', maritime: 'Maritime' },
  },
  ar: {
    zoneEyebrow: 'غرفة الموقف', zoneTitle: 'مراقبة النطاق', overview: 'نظرة عامة على مساحة العمل',
    signals: 'إشارات المصادر', events: 'أحداث مساحة العمل', branches: 'فروع السيناريوهات',
    coverage: 'تغطية المصادر', responding: 'يستجيب', workspaceEvents: 'التسلسل البحثي',
    alertEyebrow: 'مراقبة الإشارات', alertTitle: 'الإشارات الواردة', latestSignals: 'أحدث الملاحظات',
    selected: 'الاستخبارات المحددة', selectHint: 'اختر علامة على الخريطة أو إشارة لفحص المصدر والموقع وسياق الأدلة.',
    source: 'المصدر', category: 'عائلة الإشارة', observed: 'وقت الرصد (UTC)', location: 'الموقع',
    sourceSeverity: 'شدة المصدر', evidenceTier: 'درجة الأدلة', reliability: 'تصنيف الموثوقية',
    horizon: 'أفق السيناريو', modelWeight: 'وزن النموذج', heuristic: 'استدلالي فقط · ليس احتمالًا معايرًا',
    trigger: 'شرط التفعيل', openSource: 'فتح سجل المصدر', noEvents: 'لا توجد أحداث لمساحة العمل في العرض الحالي.',
    noSignals: 'لا توجد ملاحظات صالحة من المصادر حتى الآن.', live: 'يستجيب', cached: 'مخزن مؤقتًا',
    unavailable: 'غير متاح', unknown: 'غير محدد',
    categories: { seismic: 'زلازل', natural_hazard: 'كوارث طبيعية', cyber_infra: 'سيبراني / بنية تحتية', maritime: 'ملاحة وبحار' },
  },
  fr: {
    zoneEyebrow: 'SALLE DE SITUATION', zoneTitle: 'Surveillance des zones', overview: 'Vue de l’espace de travail',
    signals: 'Signaux des sources', events: 'Événements de travail', branches: 'Branches de scénario',
    coverage: 'Couverture des sources', responding: 'Disponible', workspaceEvents: 'Chronologie de recherche',
    alertEyebrow: 'MONITEUR DE SIGNAUX', alertTitle: 'Signaux entrants', latestSignals: 'Dernières observations',
    selected: 'Renseignement sélectionné', selectHint: 'Sélectionnez un marqueur ou un signal pour examiner sa source, son lieu et ses preuves.',
    source: 'Source', category: 'Famille du signal', observed: 'Observé (UTC)', location: 'Lieu',
    sourceSeverity: 'Gravité source', evidenceTier: 'Niveau de preuve', reliability: 'Indice de fiabilité',
    horizon: 'Horizon du scénario', modelWeight: 'Poids du modèle', heuristic: 'Heuristique uniquement · probabilité non calibrée',
    trigger: 'Condition de déclenchement', openSource: 'Ouvrir la source', noEvents: 'Aucun événement de travail dans la vue actuelle.',
    noSignals: 'Aucune observation valide disponible pour le moment.', live: 'Disponible', cached: 'En cache',
    unavailable: 'Indisponible', unknown: 'Non indiqué',
    categories: { seismic: 'Sismique', natural_hazard: 'Aléas naturels', cyber_infra: 'Cyber / infrastructure', maritime: 'Maritime' },
  },
  id: {
    zoneEyebrow: 'RUANG SITUASI', zoneTitle: 'Monitor zona', overview: 'Ikhtisar ruang kerja',
    signals: 'Sinyal sumber', events: 'Peristiwa ruang kerja', branches: 'Cabang skenario',
    coverage: 'Cakupan sumber', responding: 'Merespons', workspaceEvents: 'Linimasa riset',
    alertEyebrow: 'MONITOR SINYAL', alertTitle: 'Sinyal masuk', latestSignals: 'Observasi terbaru',
    selected: 'Intelijen terpilih', selectHint: 'Pilih penanda atau sinyal untuk memeriksa sumber, lokasi, dan konteks bukti.',
    source: 'Sumber', category: 'Kelompok sinyal', observed: 'Diamati (UTC)', location: 'Lokasi',
    sourceSeverity: 'Tingkat sumber', evidenceTier: 'Tingkat bukti', reliability: 'Label keandalan',
    horizon: 'Horizon skenario', modelWeight: 'Bobot model', heuristic: 'Heuristik saja · bukan probabilitas terkalibrasi',
    trigger: 'Kondisi pemicu', openSource: 'Buka sumber', noEvents: 'Tidak ada peristiwa ruang kerja dalam tampilan ini.',
    noSignals: 'Belum ada observasi sumber yang valid.', live: 'Merespons', cached: 'Tersimpan',
    unavailable: 'Tidak tersedia', unknown: 'Tidak dilaporkan',
    categories: { seismic: 'Seismik', natural_hazard: 'Bahaya alam', cyber_infra: 'Siber / infrastruktur', maritime: 'Maritim' },
  },
  vi: {
    zoneEyebrow: 'PHÒNG TÌNH HUỐNG', zoneTitle: 'Giám sát khu vực', overview: 'Tổng quan không gian làm việc',
    signals: 'Tín hiệu nguồn', events: 'Sự kiện không gian làm việc', branches: 'Nhánh kịch bản',
    coverage: 'Mức độ bao phủ nguồn', responding: 'Đang phản hồi', workspaceEvents: 'Dòng thời gian nghiên cứu',
    alertEyebrow: 'GIÁM SÁT TÍN HIỆU', alertTitle: 'Tín hiệu đến', latestSignals: 'Quan sát mới nhất',
    selected: 'Thông tin đã chọn', selectHint: 'Chọn điểm đánh dấu hoặc tín hiệu để xem nguồn, vị trí và ngữ cảnh bằng chứng.',
    source: 'Nguồn', category: 'Nhóm tín hiệu', observed: 'Thời điểm quan sát (UTC)', location: 'Vị trí',
    sourceSeverity: 'Mức độ từ nguồn', evidenceTier: 'Cấp độ bằng chứng', reliability: 'Nhãn độ tin cậy',
    horizon: 'Khung thời gian kịch bản', modelWeight: 'Trọng số mô hình', heuristic: 'Chỉ mang tính heuristic · không phải xác suất đã hiệu chỉnh',
    trigger: 'Điều kiện kích hoạt', openSource: 'Mở bản ghi nguồn', noEvents: 'Không có sự kiện không gian làm việc trong chế độ xem hiện tại.',
    noSignals: 'Chưa có quan sát nguồn hợp lệ.', live: 'Đang phản hồi', cached: 'Đã lưu đệm',
    unavailable: 'Không khả dụng', unknown: 'Chưa báo cáo',
    categories: { seismic: 'Địa chấn', natural_hazard: 'Thiên tai', cyber_infra: 'Mạng / hạ tầng', maritime: 'Hàng hải' },
  },
};

const SOURCES = [
  { id: 'USGS_Seismic', statusKey: 'usgs', label: 'USGS' },
  { id: 'NASA_EONET', statusKey: 'nasaEonet', label: 'NASA EONET' },
  { id: 'GDACS', statusKey: 'gdacs', label: 'GDACS' },
  { id: 'OSINT_Relay', statusKey: 'osint', label: 'OSINT relay' },
] as const;

function formatUtc(value: string | null | undefined, locale: AppLocale) {
  if (!value) return '—';
  const timestamp = Date.parse(value);
  if (!Number.isFinite(timestamp)) return '—';
  return new Intl.DateTimeFormat(locale, {
    timeZone: 'UTC', month: 'short', day: '2-digit', hour: '2-digit', minute: '2-digit', hour12: false,
  }).format(timestamp);
}

function statusLabel(status: string | undefined, copy: PanelCopy) {
  if (status === 'ok') return copy.live;
  if (status === 'cached') return copy.cached;
  if (status === 'unavailable') return copy.unavailable;
  return copy.unknown;
}

function statusTone(status: string | undefined) {
  if (status === 'ok') return 'bg-emerald-300';
  if (status === 'cached') return 'bg-amber-300';
  if (status === 'unavailable') return 'bg-rose-300';
  return 'bg-slate-500';
}

export default function MapCommandPanels({
  side, locale, events, forecasts, signals, sourceStatus, lastSenseUtc, selectedItem, onSelectItem,
}: Props) {
  const copy = COPY[locale];
  const isZone = side === 'zone';
  const recentEvents = events.slice().sort((a, b) => Date.parse(b.timestamp) - Date.parse(a.timestamp)).slice(0, 4);
  const recentSignals = signals.slice().sort((a, b) => {
    const aTime = Date.parse(a.observedAtIso || a.occurredAtIso || a.publishedAtIso);
    const bTime = Date.parse(b.observedAtIso || b.occurredAtIso || b.publishedAtIso);
    return bTime - aTime;
  }).slice(0, 6);

  const selectedEvent = selectedItem?.kind === 'event' ? events.find((item) => item.id === selectedItem.id) : undefined;
  const selectedSignal = selectedItem?.kind === 'global_signal' ? signals.find((item) => item.id === selectedItem.id) : undefined;
  const selectedForecast = selectedItem?.kind === 'forecast' ? forecasts.find((item) => item.id === selectedItem.id) : undefined;
  const selectedTitle = selectedEvent?.title || selectedSignal?.title || selectedForecast?.title;
  const selectedTime = selectedSignal
    ? selectedSignal.observedAtIso || selectedSignal.occurredAtIso || selectedSignal.publishedAtIso
    : selectedEvent?.timestamp;

  return (
    <aside
      dir={locale === 'ar' ? 'rtl' : 'ltr'}
      aria-label={isZone ? copy.zoneTitle : copy.alertTitle}
      className={'hidden lg:flex h-full min-h-0 shrink-0 flex-col overflow-hidden bg-[#090B14]/95 backdrop-blur-xl ' + (
        isZone ? 'w-[250px] border-e border-[#29264D]' : 'w-[292px] border-s border-[#29264D]'
      )}
    >
      {isZone ? (
        <>
          <header className="border-b border-white/[0.08] px-3.5 py-3">
            <div className="flex items-center justify-between gap-2">
              <p className="text-[9px] font-bold tracking-[0.2em] text-cyan-200/75">{copy.zoneEyebrow}</p>
              <span className="inline-flex items-center gap-1.5 rounded-full border border-cyan-300/20 bg-cyan-300/[0.06] px-2 py-1 text-[9px] font-semibold text-cyan-100">
                <Globe2 className="h-3 w-3" aria-hidden="true" />{formatUtc(lastSenseUtc, locale)}
              </span>
            </div>
            <h2 className="mt-2 text-sm font-bold text-white">{copy.zoneTitle}</h2>
            <p className="mt-1 text-[10px] text-slate-500">{copy.overview}</p>
          </header>

          <div className="grid grid-cols-3 gap-1.5 border-b border-white/[0.08] p-2.5">
            {[
              { label: copy.signals, value: signals.length, icon: Radio, tone: 'text-cyan-200' },
              { label: copy.events, value: events.length, icon: Activity, tone: 'text-rose-200' },
              { label: copy.branches, value: forecasts.length, icon: TrendingUp, tone: 'text-violet-200' },
            ].map((metric) => (
              <div key={metric.label} className="min-w-0 rounded-lg border border-white/[0.07] bg-white/[0.025] px-2 py-2">
                <metric.icon className={'h-3.5 w-3.5 ' + metric.tone} aria-hidden="true" />
                <p className="mt-2 font-mono text-lg font-bold tabular-nums text-white">{metric.value}</p>
                <p className="mt-0.5 line-clamp-2 text-[9px] leading-3 text-slate-500">{metric.label}</p>
              </div>
            ))}
          </div>

          <section className="border-b border-white/[0.08] px-3.5 py-3">
            <div className="mb-2 flex items-center justify-between gap-2">
              <h3 className="text-[10px] font-bold uppercase tracking-[0.12em] text-slate-300">{copy.coverage}</h3>
              <span className="text-[9px] text-slate-500">{copy.responding}: {SOURCES.filter((row) => sourceStatus?.[row.statusKey] === 'ok').length}/4</span>
            </div>
            <div className="space-y-2">
              {SOURCES.map((row) => {
                const status = sourceStatus?.[row.statusKey];
                const count = signals.filter((signal) => signal.source === row.id).length;
                return (
                  <div key={row.id} className="flex items-center justify-between gap-2 text-[10px]">
                    <span className="flex min-w-0 items-center gap-2 text-slate-300">
                      <span className={'h-1.5 w-1.5 shrink-0 rounded-full ' + statusTone(status)} aria-hidden="true" />
                      <span className="truncate">{row.label}</span>
                    </span>
                    <span className="shrink-0 font-mono tabular-nums text-slate-400">{count} · {statusLabel(status, copy)}</span>
                  </div>
                );
              })}
            </div>
          </section>

          <section className="min-h-0 flex-1 overflow-y-auto px-3.5 py-3">
            <div className="mb-2 flex items-center gap-2">
              <Layers3 className="h-3.5 w-3.5 text-violet-200" aria-hidden="true" />
              <h3 className="text-[10px] font-bold uppercase tracking-[0.12em] text-slate-300">{copy.workspaceEvents}</h3>
            </div>
            {recentEvents.length ? (
              <div className="space-y-1.5">
                {recentEvents.map((event) => {
                  const active = selectedItem?.kind === 'event' && selectedItem.id === event.id;
                  return (
                    <button key={event.id} type="button" onClick={() => onSelectItem({ kind: 'event', id: event.id })} aria-pressed={active}
                      className={'w-full rounded-lg border px-2.5 py-2 text-start transition ' + (
                        active ? 'border-rose-300/40 bg-rose-300/[0.08]' : 'border-white/[0.06] bg-white/[0.02] hover:border-violet-300/30'
                      )}>
                      <span className="flex items-center justify-between gap-2 text-[9px] text-slate-500">
                        <span className="truncate">{event.sourceName}</span>
                        <span className="shrink-0 font-mono">{formatUtc(event.timestamp, locale)}</span>
                      </span>
                      <span className="mt-1 block line-clamp-2 text-[11px] font-semibold leading-4 text-slate-100">{event.title}</span>
                      <span className="mt-1 block truncate text-[9px] text-slate-500">{event.coordinates.city} · {event.reliabilityGrade}</span>
                    </button>
                  );
                })}
              </div>
            ) : <p className="rounded-lg border border-dashed border-white/10 p-3 text-[10px] leading-4 text-slate-500">{copy.noEvents}</p>}
          </section>
        </>
      ) : (
        <>
          <header className="border-b border-white/[0.08] px-3.5 py-3">
            <p className="text-[9px] font-bold tracking-[0.2em] text-rose-200/75">{copy.alertEyebrow}</p>
            <div className="mt-1 flex items-center justify-between gap-2">
              <h2 className="text-sm font-bold text-white">{copy.alertTitle}</h2>
              <span className="inline-flex items-center gap-1 rounded-full border border-rose-300/20 bg-rose-300/[0.06] px-2 py-1 font-mono text-[10px] font-bold tabular-nums text-rose-100">
                <Signal className="h-3 w-3" aria-hidden="true" />{signals.length}
              </span>
            </div>
            <p className="mt-1 text-[10px] text-slate-500">{copy.latestSignals} · {formatUtc(lastSenseUtc, locale)}</p>
          </header>

          <section className="max-h-[48%] min-h-[150px] overflow-y-auto border-b border-white/[0.08] p-2.5">
            {recentSignals.length ? (
              <div className="space-y-1.5">
                {recentSignals.map((signal) => {
                  const active = selectedItem?.kind === 'global_signal' && selectedItem.id === signal.id;
                  return (
                    <button key={signal.id} type="button" onClick={() => onSelectItem({ kind: 'global_signal', id: signal.id })} aria-pressed={active}
                      className={'w-full rounded-lg border px-2.5 py-2 text-start transition ' + (
                        active ? 'border-cyan-300/45 bg-cyan-300/[0.08]' : 'border-white/[0.06] bg-white/[0.02] hover:border-cyan-300/25'
                      )}>
                      <span className="flex items-center justify-between gap-2 text-[9px]">
                        <span className="font-semibold text-cyan-100/80">{signal.source}</span>
                        <span className="truncate text-slate-500">{formatUtc(signal.observedAtIso || signal.occurredAtIso || signal.publishedAtIso, locale)}</span>
                      </span>
                      <span className="mt-1 block line-clamp-2 text-[11px] font-semibold leading-4 text-slate-100">{signal.title}</span>
                      <span className="mt-1 flex items-center justify-between gap-2 text-[9px] text-slate-500">
                        <span className="flex min-w-0 items-center gap-1 truncate"><MapPin className="h-2.5 w-2.5 shrink-0" aria-hidden="true" />{signal.locationName}</span>
                        <span className="shrink-0 font-mono text-amber-200/80">{signal.severityLabel}</span>
                      </span>
                    </button>
                  );
                })}
              </div>
            ) : <p className="rounded-lg border border-dashed border-white/10 p-3 text-[10px] leading-4 text-slate-500">{copy.noSignals}</p>}
          </section>

          <section className="min-h-0 flex-1 overflow-y-auto px-3.5 py-3">
            <div className="mb-2 flex items-center gap-2">
              <AlertTriangle className="h-3.5 w-3.5 text-violet-200" aria-hidden="true" />
              <h3 className="text-[10px] font-bold uppercase tracking-[0.12em] text-slate-300">{copy.selected}</h3>
            </div>

            {selectedItem && (selectedTitle || selectedItem.kind === 'encrypted_node') ? (
              <div className="rounded-xl border border-violet-300/20 bg-gradient-to-b from-violet-300/[0.07] to-transparent p-3">
                <p className="text-[9px] font-semibold uppercase tracking-[0.1em] text-violet-200/80">{selectedItem.kind.replace('_', ' ')}</p>
                <h3 className="mt-1 text-xs font-bold leading-5 text-white">{selectedTitle || selectedItem.id}</h3>

                {selectedSignal && (
                  <div className="mt-3 space-y-2 text-[10px]">
                    <Detail label={copy.source} value={selectedSignal.source} />
                    <Detail label={copy.category} value={copy.categories[selectedSignal.category] || selectedSignal.category} />
                    <Detail label={copy.location} value={selectedSignal.locationName} />
                    <Detail label={copy.sourceSeverity} value={selectedSignal.severityLabel} />
                    <Detail label={copy.observed} value={formatUtc(selectedTime, locale)} />
                    <Detail label="Coordinates" value={selectedSignal.lat.toFixed(3) + ', ' + selectedSignal.lng.toFixed(3)} />
                    {selectedSignal.url && <a href={selectedSignal.url} target="_blank" rel="noreferrer" className="mt-2 inline-flex items-center gap-1.5 rounded-md border border-cyan-300/20 px-2.5 py-2 text-[10px] font-semibold text-cyan-100 hover:bg-cyan-300/[0.07]">
                      {copy.openSource}<ExternalLink className="h-3 w-3" aria-hidden="true" />
                    </a>}
                  </div>
                )}

                {selectedEvent && (
                  <div className="mt-3 space-y-2 text-[10px]">
                    <Detail label={copy.source} value={selectedEvent.sourceName} />
                    <Detail label={copy.location} value={selectedEvent.coordinates.city} />
                    <Detail label={copy.reliability} value={selectedEvent.reliabilityGrade} />
                    <Detail label={copy.evidenceTier} value={selectedEvent.epistemicTier || 'unclassified'} />
                    <p className="border-t border-white/10 pt-2 leading-5 text-slate-300">{selectedEvent.summary}</p>
                  </div>
                )}

                {selectedForecast && (
                  <div className="mt-3 space-y-2 text-[10px]">
                    <Detail label={copy.horizon} value={selectedForecast.horizonLabel} />
                    <Detail label={copy.location} value={selectedForecast.projectedCoords.city} />
                    <Detail label={copy.modelWeight} value={'≈' + selectedForecast.probability + '%'} />
                    <p className="text-[9px] leading-4 text-amber-200/80">{copy.heuristic}</p>
                    <div className="border-t border-white/10 pt-2">
                      <p className="text-[9px] font-semibold text-slate-400">{copy.trigger}</p>
                      <p className="mt-1 leading-5 text-slate-300">{selectedForecast.triggerCondition}</p>
                    </div>
                  </div>
                )}

                {selectedItem.kind === 'encrypted_node' && <p className="mt-2 text-[10px] leading-5 text-slate-400">Reference ID: <span className="font-mono text-slate-300">{selectedItem.id}</span></p>}
              </div>
            ) : (
              <div className="rounded-xl border border-dashed border-white/10 bg-white/[0.02] p-3 text-[10px] leading-5 text-slate-500">
                <Clock3 className="mb-2 h-4 w-4 text-violet-200/70" aria-hidden="true" />{copy.selectHint}
              </div>
            )}
          </section>
        </>
      )}
    </aside>
  );
}

function Detail({ label, value }: { label: string; value: string }) {
  return <div className="flex items-start justify-between gap-3 border-b border-white/[0.05] pb-1.5 last:border-0">
    <span className="shrink-0 text-slate-500">{label}</span>
    <span className="min-w-0 text-end font-medium text-slate-200">{value}</span>
  </div>;
}
