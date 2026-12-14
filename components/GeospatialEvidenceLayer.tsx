'use client';

import { useEffect, useMemo, useState } from 'react';
import type { FormEvent } from 'react';
import { Crosshair, Layers3, LoaderCircle, X } from 'lucide-react';
import type { AppLocale } from '@/lib/types';
import type { EvidenceMapPoint } from './MapLibreCanvas';

type ViewBox = { x: number; y: number; w: number; h: number };
type Match = { id: string; kind?: string; title: string; place: string; magnitude: number | null; occurredAt: string; distanceKm: number; url: string | null; coordinates: { lat: number; lng: number } };
type Article = { title: string; url: string; domain: string; observedAt: string | null };
type Result = {
  status: 'ok' | 'partial' | 'unavailable';
  location: { coordinates: { lat: number; lng: number } | null };
  evidence: {
    media: { grade: string; distinctPublisherDomains: number; articles: Article[] };
    geospatial: { grade: string; explanation: string; matches: Match[] };
  };
  sources: { acled: { status: string }; nasaEonet: { status: string }; nasaFirms: { status: string }; gdacs: { status: string } };
};
interface Props {
  locale: AppLocale;
  viewBox: ViewBox;
  renderSvgMarkers?: boolean;
  onMapPointsChange?: (points: EvidenceMapPoint[]) => void;
}

const COPY: Record<AppLocale, Record<string, string>> = {
  en: { verify:'Geospatial verification', matches:'spatial matches', tool:'Geospatial verification tool', heading:'Spatial evidence check', close:'Close', headline:'Report headline', headlinePlaceholder:'Reported earthquake near Amman', place:'Reported place', placePlaceholder:'Amman, Jordan', eventType:'Event type', earthquake:'Earthquake', flood:'Flood', fire:'Fire', storm:'Storm', cyber:'Cyber incident', other:'Other', latitude:'Latitude (optional)', longitude:'Longitude (optional)', coordinateNote:'Place names are not geocoded automatically. Supplied coordinates remain unverified unless an independent source supports a specific observation.', checking:'Checking sources…', submit:'Verify and plot results', sourceStatus:'Source status', available:'Available', partial:'Partial', unavailable:'Unavailable', publishers:'publisher domains', nearby:'nearby matches', showMap:'Show results on map', openSource:'Open source record', notConfigured:'Not configured', evidenceNote:'A nearby match documents a source-specific observation; it does not prove every detail of the report, attribution, or causation.', rateLimit:'Rate limit reached. Try again shortly.', verifyFailed:'Source verification failed.', unexpected:'Unexpected error.', coordinatesPair:'Enter both coordinates, or leave both blank.', invalidCoordinates:'Coordinates are outside the valid range.' },
  ar: { verify:'التحقق الجغرافي', matches:'مطابقة مكانية', tool:'أداة التحقق الجغرافي', heading:'فحص الأدلة المكانية', close:'إغلاق', headline:'عنوان البلاغ', headlinePlaceholder:'زلزال مبلغ عنه قرب عمّان', place:'الموقع المذكور', placePlaceholder:'عمّان، الأردن', eventType:'نوع الحدث', earthquake:'زلزال', flood:'فيضان', fire:'حريق', storm:'عاصفة', cyber:'حادث سيبراني', other:'أخرى', latitude:'خط العرض (اختياري)', longitude:'خط الطول (اختياري)', coordinateNote:'لا يتم تحويل أسماء المدن إلى إحداثيات تلقائيًا. الإحداثيات المدخلة تبقى غير متحققة حتى يدعمها مصدر مستقل.', checking:'جارٍ فحص المصادر…', submit:'تحقق وارسم النتائج', sourceStatus:'حالة المصادر', available:'متاح', partial:'جزئي', unavailable:'غير متاح', publishers:'نطاقات ناشرين', nearby:'مطابقات قريبة', showMap:'إظهار النتائج على الخريطة', openSource:'فتح سجل المصدر', notConfigured:'غير مهيأ', evidenceNote:'المطابقة القريبة توثق رصدًا محددًا من المصدر ولا تثبت جميع تفاصيل البلاغ أو الجهة المسؤولة أو السببية.', rateLimit:'تم بلوغ حد الطلبات. حاول لاحقًا.', verifyFailed:'تعذر إكمال التحقق من المصادر.', unexpected:'حدث خطأ غير متوقع.', coordinatesPair:'أدخل خط العرض والطول معًا.', invalidCoordinates:'الإحداثيات خارج النطاق الصحيح.' },
  fr: { verify:'Vérification géospatiale', matches:'correspondances spatiales', tool:'Outil de vérification géospatiale', heading:'Vérification des preuves spatiales', close:'Fermer', headline:'Titre du signalement', headlinePlaceholder:'Séisme signalé près d’Amman', place:'Lieu signalé', placePlaceholder:'Amman, Jordanie', eventType:'Type d’événement', earthquake:'Séisme', flood:'Inondation', fire:'Incendie', storm:'Tempête', cyber:'Incident cyber', other:'Autre', latitude:'Latitude (facultatif)', longitude:'Longitude (facultatif)', coordinateNote:'Les noms de lieux ne sont pas géocodés automatiquement. Les coordonnées fournies restent non vérifiées sans observation indépendante.', checking:'Vérification des sources…', submit:'Vérifier et afficher', sourceStatus:'État des sources', available:'Disponible', partial:'Partiel', unavailable:'Indisponible', publishers:'domaines éditeurs', nearby:'correspondances proches', showMap:'Afficher sur la carte', openSource:'Ouvrir la source', notConfigured:'Non configuré', evidenceNote:'Une correspondance proche documente une observation propre à la source; elle ne prouve pas tous les détails, l’attribution ou la causalité.', rateLimit:'Limite de requêtes atteinte. Réessayez bientôt.', verifyFailed:'Échec de la vérification des sources.', unexpected:'Une erreur inattendue est survenue.', coordinatesPair:'Saisissez les deux coordonnées ou laissez les deux champs vides.', invalidCoordinates:'Les coordonnées sont hors limites.' },
  id: { verify:'Verifikasi geospasial', matches:'kecocokan spasial', tool:'Alat verifikasi geospasial', heading:'Pemeriksaan bukti spasial', close:'Tutup', headline:'Judul laporan', headlinePlaceholder:'Gempa dilaporkan dekat Amman', place:'Lokasi yang dilaporkan', placePlaceholder:'Amman, Yordania', eventType:'Jenis peristiwa', earthquake:'Gempa bumi', flood:'Banjir', fire:'Kebakaran', storm:'Badai', cyber:'Insiden siber', other:'Lainnya', latitude:'Lintang (opsional)', longitude:'Bujur (opsional)', coordinateNote:'Nama tempat tidak otomatis diubah menjadi koordinat. Koordinat yang diberikan tetap belum terverifikasi tanpa dukungan sumber independen.', checking:'Memeriksa sumber…', submit:'Verifikasi dan tampilkan', sourceStatus:'Status sumber', available:'Tersedia', partial:'Sebagian', unavailable:'Tidak tersedia', publishers:'domain penerbit', nearby:'kecocokan terdekat', showMap:'Tampilkan di peta', openSource:'Buka catatan sumber', notConfigured:'Belum dikonfigurasi', evidenceNote:'Kecocokan terdekat mendokumentasikan pengamatan spesifik sumber; hal itu tidak membuktikan seluruh detail, atribusi, atau sebab-akibat laporan.', rateLimit:'Batas permintaan tercapai. Coba lagi nanti.', verifyFailed:'Verifikasi sumber gagal.', unexpected:'Terjadi kesalahan tak terduga.', coordinatesPair:'Masukkan kedua koordinat atau kosongkan keduanya.', invalidCoordinates:'Koordinat berada di luar rentang yang valid.' },
  vi: { verify:'Xác minh địa không gian', matches:'kết quả khớp không gian', tool:'Công cụ xác minh địa không gian', heading:'Kiểm tra bằng chứng không gian', close:'Đóng', headline:'Tiêu đề báo cáo', headlinePlaceholder:'Báo cáo động đất gần Amman', place:'Địa điểm được báo cáo', placePlaceholder:'Amman, Jordan', eventType:'Loại sự kiện', earthquake:'Động đất', flood:'Lũ lụt', fire:'Cháy', storm:'Bão', cyber:'Sự cố mạng', other:'Khác', latitude:'Vĩ độ (không bắt buộc)', longitude:'Kinh độ (không bắt buộc)', coordinateNote:'Tên địa điểm không được tự động chuyển thành tọa độ. Tọa độ cung cấp vẫn chưa được xác minh nếu không có nguồn độc lập hỗ trợ.', checking:'Đang kiểm tra nguồn…', submit:'Xác minh và hiển thị', sourceStatus:'Trạng thái nguồn', available:'Khả dụng', partial:'Một phần', unavailable:'Không khả dụng', publishers:'miền nhà xuất bản', nearby:'kết quả gần đó', showMap:'Hiển thị trên bản đồ', openSource:'Mở hồ sơ nguồn', notConfigured:'Chưa cấu hình', evidenceNote:'Kết quả gần đó ghi nhận một quan sát cụ thể từ nguồn; không chứng minh mọi chi tiết, quy kết hoặc quan hệ nhân quả của báo cáo.', rateLimit:'Đã đạt giới hạn yêu cầu. Vui lòng thử lại sau.', verifyFailed:'Không thể xác minh nguồn.', unexpected:'Đã xảy ra lỗi không mong muốn.', coordinatesPair:'Nhập cả hai tọa độ hoặc để trống cả hai.', invalidCoordinates:'Tọa độ nằm ngoài phạm vi hợp lệ.' },
};

const MAP_W = 1200;
const MAP_H = 580;
function project(lat: number, lng: number) {
  return {
    x: ((Math.max(-180, Math.min(180, lng)) + 180) / 360) * MAP_W,
    y: ((90 - Math.max(-78, Math.min(78, lat))) / 180) * MAP_H,
  };
}

export default function GeospatialEvidenceLayer({ locale, viewBox, renderSvgMarkers = true, onMapPointsChange }: Props) {
  const [open, setOpen] = useState(false);
  const [title, setTitle] = useState('');
  const [location, setLocation] = useState('');
  const [eventType, setEventType] = useState('earthquake');
  const [latitude, setLatitude] = useState('');
  const [longitude, setLongitude] = useState('');
  const [result, setResult] = useState<Result | null>(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [showOnMap, setShowOnMap] = useState(true);
  const ar = locale === 'ar';
  const copy = COPY[locale] ?? COPY.en;

  const markers = useMemo(() => {
    if (!result || !showOnMap) return [];
    const points: Array<{ id: string; lat: number; lng: number; verified: boolean; label: string }> = [];
    if (result.location.coordinates) points.push({
      id: 'reported', lat: result.location.coordinates.lat, lng: result.location.coordinates.lng,
      verified: false, label: ar ? 'موقع مبلغ عنه — غير متحقق' : 'Reported location — unverified',
    });
    result.evidence.geospatial.matches.forEach((match) => points.push({
      id: match.id, lat: match.coordinates.lat, lng: match.coordinates.lng,
      verified: true, label: match.title || match.place,
    }));
    return points;
  }, [result, showOnMap, ar]);

  const mapPoints = useMemo<EvidenceMapPoint[]>(() => {
    if (!result || !showOnMap) return [];
    const points: EvidenceMapPoint[] = [];
    if (result.location.coordinates) {
      points.push({
        id: 'reported-location',
        lat: result.location.coordinates.lat,
        lng: result.location.coordinates.lng,
        title: ar ? 'الموقع المبلّغ عنه' : 'Reported location',
        status: 'reported',
        source: ar ? 'إحداثيات مقدّمة من المستخدم' : 'User-supplied coordinates',
        detail: ar ? 'إحداثيات البلاغ — غير متحققة بصورة مستقلة' : 'Reported coordinates — not independently verified',
      });
    }
    result.evidence.geospatial.matches.forEach((match) => {
      let source = 'Independent geospatial source';
      if (match.url) {
        try { source = new URL(match.url).hostname; } catch { /* Keep the neutral source label. */ }
      }
      points.push({
        id: match.id,
        lat: match.coordinates.lat,
        lng: match.coordinates.lng,
        title: match.title || match.place,
        status: 'verified',
        source,
        detail: (ar ? 'مطابقة مصدرية قريبة · ' : 'Nearby source match · ') +
          match.distanceKm + ' km · ' +
          (match.magnitude === null ? 'M —' : 'M ' + match.magnitude),
        url: match.url,
        observedAt: match.occurredAt,
      });
    });
    return points;
  }, [result, showOnMap, ar]);

  useEffect(() => {
    onMapPointsChange?.(mapPoints);
  }, [mapPoints, onMapPointsChange]);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError('');
    setResult(null);
    if ((latitude.trim() && !longitude.trim()) || (!latitude.trim() && longitude.trim())) {
      setError(copy.coordinatesPair);
      return;
    }
    const lat = latitude.trim() ? Number(latitude) : undefined;
    const lng = longitude.trim() ? Number(longitude) : undefined;
    if (lat !== undefined && (!Number.isFinite(lat) || lat < -90 || lat > 90 || !Number.isFinite(lng) || (lng as number) < -180 || (lng as number) > 180)) {
      setError(copy.invalidCoordinates);
      return;
    }
    setLoading(true);
    try {
      const response = await fetch('/api/geospatial/verify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ title: title.trim(), location: location.trim(), eventType,
          ...(lat !== undefined ? { latitude: lat, longitude: lng } : {}) }),
      });
      const payload = await response.json();
      if (!response.ok) {
        throw new Error(payload?.error === 'RATE_LIMITED'
          ? (copy.rateLimit)
          : (copy.verifyFailed));
      }
      setResult(payload as Result);
      setShowOnMap(true);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : (copy.unexpected));
    } finally {
      setLoading(false);
    }
  }

  const statusLabel = (value: string) => value === 'ok' ? (copy.available)
    : value === 'partial' ? (copy.partial)
    : value === 'unavailable' ? (copy.unavailable) : value;

  return (
    <div className="pointer-events-none absolute inset-0 z-30">
      {renderSvgMarkers && markers.length > 0 && (
        <svg aria-label={ar ? 'طبقة نتائج التحقق الجغرافي' : 'Geospatial verification result layer'}
          viewBox={[viewBox.x, viewBox.y, viewBox.w, viewBox.h].join(' ')}
          preserveAspectRatio="none" className="pointer-events-none absolute inset-0 h-full w-full">
          {markers.map((marker) => {
            const point = project(marker.lat, marker.lng);
            return <g key={marker.id}><title>{marker.label}</title>
              {marker.verified && <circle cx={point.x} cy={point.y} r="11" fill="#22D3EE" fillOpacity="0.14" stroke="#22D3EE" strokeWidth="1.5" />}
              <circle cx={point.x} cy={point.y} r={marker.verified ? 4.5 : 5.5} fill={marker.verified ? '#22D3EE' : '#F59E0B'} stroke="#07070B" strokeWidth="2" />
            </g>;
          })}
        </svg>
      )}
      <div className="pointer-events-auto absolute right-3 top-3 flex max-w-[min(94vw,390px)] flex-col items-end gap-2 sm:right-5 sm:top-5">
        <button type="button" onClick={() => setOpen((value) => !value)} aria-expanded={open}
          className="inline-flex items-center gap-2 rounded-lg border border-cyan-400/40 bg-[#07131B]/95 px-3 py-2 text-xs font-semibold text-cyan-100 shadow-xl backdrop-blur hover:border-cyan-300">
          <Crosshair className="h-4 w-4" />{copy.verify}
          {result && <span className="rounded bg-cyan-950 px-1.5 py-0.5 text-[10px]">{result.evidence.geospatial.matches.length} {copy.matches}</span>}
        </button>
        {open && (
          <section aria-label={copy.tool}
            className="max-h-[min(76vh,680px)] w-[min(94vw,390px)] overflow-y-auto rounded-xl border border-cyan-400/25 bg-[#080D16]/[.97] p-3 text-left text-xs text-slate-100 shadow-2xl backdrop-blur-xl">
            <div className="mb-3 flex items-center justify-between gap-2">
              <div><h2 className="text-sm font-bold text-white">{copy.heading}</h2>
                <p className="mt-0.5 text-[10px] text-slate-400">GDELT · USGS · NASA EONET · FIRMS</p></div>
              <button type="button" onClick={() => setOpen(false)} aria-label={copy.close} className="rounded p-1 text-slate-400 hover:bg-white/10"><X className="h-4 w-4" /></button>
            </div>
            <form onSubmit={submit} className="space-y-2.5">
              <label className="block"><span className="mb-1 block text-[10px] font-semibold text-slate-300">{copy.headline}</span>
                <input required minLength={4} maxLength={180} value={title} onChange={(e) => setTitle(e.target.value)} placeholder={copy.headlinePlaceholder} className="w-full rounded-md border border-slate-700 bg-[#0D1522] px-2.5 py-2 text-xs text-white outline-none focus:border-cyan-400" /></label>
              <label className="block"><span className="mb-1 block text-[10px] font-semibold text-slate-300">{copy.place}</span>
                <input required minLength={2} maxLength={120} value={location} onChange={(e) => setLocation(e.target.value)} placeholder={copy.placePlaceholder} className="w-full rounded-md border border-slate-700 bg-[#0D1522] px-2.5 py-2 text-xs text-white outline-none focus:border-cyan-400" /></label>
              <label className="block"><span className="mb-1 block text-[10px] font-semibold text-slate-300">{copy.eventType}</span>
                <select value={eventType} onChange={(e) => setEventType(e.target.value)} className="w-full rounded-md border border-slate-700 bg-[#0D1522] px-2 py-2 text-xs text-white">
                  <option value="earthquake">{copy.earthquake}</option><option value="flood">{copy.flood}</option>
                  <option value="fire">{copy.fire}</option><option value="storm">{copy.storm}</option>
                  <option value="cyber">{copy.cyber}</option><option value="other">{copy.other}</option>
                </select></label>
              <div className="grid grid-cols-2 gap-2">
                <label className="block"><span className="mb-1 block text-[10px] text-slate-400">{copy.latitude}</span>
                  <input inputMode="decimal" value={latitude} onChange={(e) => setLatitude(e.target.value)} placeholder="31.95" className="w-full rounded-md border border-slate-700 bg-[#0D1522] px-2.5 py-2 font-mono text-xs text-white" /></label>
                <label className="block"><span className="mb-1 block text-[10px] text-slate-400">{copy.longitude}</span>
                  <input inputMode="decimal" value={longitude} onChange={(e) => setLongitude(e.target.value)} placeholder="35.91" className="w-full rounded-md border border-slate-700 bg-[#0D1522] px-2.5 py-2 font-mono text-xs text-white" /></label>
              </div>
              <p className="text-[10px] leading-relaxed text-slate-500">{copy.coordinateNote}</p>
              <button type="submit" disabled={loading} className="flex w-full items-center justify-center gap-2 rounded-md bg-cyan-700 px-3 py-2.5 font-semibold text-white hover:bg-cyan-600 disabled:opacity-60">
                {loading ? <LoaderCircle className="h-4 w-4 animate-spin" /> : <Crosshair className="h-4 w-4" />}
                {loading ? (copy.checking) : (copy.submit)}
              </button>
            </form>
            {error && <p role="alert" className="mt-3 rounded-md border border-rose-500/30 bg-rose-950/30 p-2 text-[11px] text-rose-200">{error}</p>}
            {result && <div className="mt-3 space-y-3 border-t border-white/10 pt-3">
              <div className="flex items-center justify-between"><span className="font-semibold">{copy.sourceStatus}</span>
                <span className={result.status === 'ok' ? 'rounded bg-emerald-950 px-2 py-1 text-[10px] text-emerald-300' : result.status === 'partial' ? 'rounded bg-amber-950 px-2 py-1 text-[10px] text-amber-200' : 'rounded bg-rose-950 px-2 py-1 text-[10px] text-rose-200'}>{statusLabel(result.status)}</span></div>
              <div className="grid grid-cols-2 gap-2">
                <div className="rounded-md border border-white/10 bg-white/[.03] p-2"><div className="text-[10px] text-slate-400">GDELT</div><div className="mt-1 font-semibold">{result.evidence.media.grade}</div><div className="text-[10px] text-slate-400">{result.evidence.media.distinctPublisherDomains} {copy.publishers}</div></div>
                <div className="rounded-md border border-white/10 bg-white/[.03] p-2"><div className="text-[10px] text-slate-400">{ar ? 'الأدلة المكانية' : 'Geospatial feeds'}</div><div className="mt-1 font-semibold">{result.evidence.geospatial.grade}</div><div className="text-[10px] text-slate-400">{result.evidence.geospatial.matches.length} {copy.nearby}</div></div>
              </div>
              <p className="text-[10px] leading-relaxed text-slate-300">{result.evidence.geospatial.explanation}</p>
              <label className="flex items-center justify-between rounded-md border border-white/10 px-2 py-2 text-[10px] text-slate-300">
                <span className="inline-flex items-center gap-1.5"><Layers3 className="h-3.5 w-3.5" />{copy.showMap}</span>
                <input type="checkbox" checked={showOnMap} onChange={(e) => setShowOnMap(e.target.checked)} className="h-4 w-4 accent-cyan-400" />
              </label>
              {result.evidence.geospatial.matches.map((match) => <div key={match.id} className="rounded-md border border-cyan-400/20 bg-cyan-950/20 p-2">
                <div className="font-semibold text-white">{match.title || match.place}</div>
                <div className="mt-1 text-[10px] text-slate-300">{match.distanceKm} km · {match.magnitude === null ? 'M —' : 'M ' + match.magnitude}</div>
                {match.url && <a href={match.url} target="_blank" rel="noreferrer" className="mt-1 inline-block text-[10px] text-cyan-300 underline">{ar ? 'سجل المصدر' : 'Open USGS record'}</a>}
              </div>)}
              {result.evidence.media.articles.slice(0, 5).map((article) => <a key={article.url} href={article.url} target="_blank" rel="noreferrer" className="block rounded-md border border-white/10 p-2 text-[10px] text-slate-200 hover:border-amber-300/50"><span className="font-semibold">{article.title}</span><span className="mt-0.5 block text-slate-500">{article.domain}</span></a>)}
              <div className="text-[10px] text-slate-500">{copy.notConfigured}: ACLED {statusLabel(result.sources.acled.status)} · EONET {statusLabel(result.sources.nasaEonet.status)} · FIRMS {statusLabel(result.sources.nasaFirms.status)} · GDACS {statusLabel(result.sources.gdacs.status)}</div>
              <p className="text-[10px] leading-relaxed text-amber-200/80">{copy.evidenceNote}</p>
            </div>}
          </section>
        )}
      </div>
    </div>
  );
}
