'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { NASA_GIBS_IMAGERY } from '@/lib/nasa-gibs-imagery.mjs';
import { hasOpenMapTilesVectorSource, WORLD_BOUNDARY_LAYERS } from '@/lib/world-boundary-style.mjs';
import type {
  AppLocale,
  ChokepointNode,
  EncryptedMapNode,
  ForecastBranch,
  GlobalSensedSignal,
  LiveEvent,
  SelectedMapItem,
  SubseaCableSpan,
} from '@/lib/types';

export interface EvidenceMapPoint {
  id: string;
  lat: number;
  lng: number;
  title: string;
  status: 'reported' | 'verified';
  source: string;
  detail: string;
  url?: string | null;
  observedAt?: string;
}

type FeatureKind =
  | 'event'
  | 'forecast'
  | 'signal'
  | 'encrypted_node'
  | 'reported'
  | 'verified'
  | 'chokepoint';

interface PointProperties {
  id: string;
  kind: FeatureKind;
  title: string;
  detail: string;
  source: string;
  tier: string;
  timestamp: string;
  url: string;
  selectedKind: string;
}

interface PointFeature {
  type: 'Feature';
  geometry: { type: 'Point'; coordinates: [number, number] };
  properties: PointProperties;
}

interface LineFeature {
  type: 'Feature';
  geometry: { type: 'LineString'; coordinates: [number, number][] };
  properties: { id: string; name: string; status: string; capacityTbps: number };
}

interface FeatureCollection<TFeature> {
  type: 'FeatureCollection';
  features: TFeature[];
}

interface MapLibreEvent {
  features?: Array<{
    properties?: Record<string, unknown>;
    geometry?: { coordinates?: number[] };
  }>;
  lngLat?: { lng: number; lat: number };
}

interface GeoJsonSourceLike {
  setData(data: FeatureCollection<PointFeature> | FeatureCollection<LineFeature>): void;
  getClusterExpansionZoom?(
    clusterId: number,
    callback: (error: Error | null, zoom?: number) => void,
  ): void;
}

interface MapLibrePopupLike {
  setLngLat(coordinates: [number, number]): MapLibrePopupLike;
  setDOMContent(element: Node): MapLibrePopupLike;
  addTo(map: MapLibreMapLike): MapLibrePopupLike;
}

interface MapLibreMapLike {
  addControl(control: unknown, position?: string): void;
  addSource(id: string, source: Record<string, unknown>): void;
  addLayer(layer: Record<string, unknown>, beforeId?: string): void;
  getStyle(): {
    layers?: Array<{ id: string; type: string }>;
    sources?: Record<string, { type?: string }>;
  };
  getSource(id: string): GeoJsonSourceLike | undefined;
  setLayoutProperty(layerId: string, name: string, value: unknown): void;
  easeTo(options: { center: [number, number]; zoom: number; duration?: number }): void;
  on(
    type: string,
    layerOrHandler: string | ((event: MapLibreEvent) => void),
    handler?: (event: MapLibreEvent) => void,
  ): void;
  remove(): void;
}

interface MapLibreRuntime {
  Map: new (options: Record<string, unknown>) => MapLibreMapLike;
  NavigationControl: new (options?: Record<string, unknown>) => unknown;
  ScaleControl: new (options?: Record<string, unknown>) => unknown;
  Popup: new (options?: Record<string, unknown>) => MapLibrePopupLike;
}

declare global {
  interface Window {
    __foresightMapLibre?: MapLibreRuntime;
  }
}

interface Props {
  locale: AppLocale;
  events: LiveEvent[];
  forecasts: ForecastBranch[];
  signals: GlobalSensedSignal[];
  encryptedNodes: EncryptedMapNode[];
  subseaCables: SubseaCableSpan[];
  chokepoints: ChokepointNode[];
  evidencePoints: EvidenceMapPoint[];
  showSatelliteImagery: boolean;
  showEvents: boolean;
  showSignals: boolean;
  showInfrastructure: boolean;
  showSymbolic: boolean;
  filterMode: 'all' | 'events' | 'forecasts';
  center: [number, number];
  zoom: number;
  onSelectItem: (item: SelectedMapItem) => void;
  onUseClassic: () => void;
}

function emptyPointCollection(): FeatureCollection<PointFeature> {
  return { type: 'FeatureCollection', features: [] };
}

function emptyLineCollection(): FeatureCollection<LineFeature> {
  return { type: 'FeatureCollection', features: [] };
}

function loadMapLibreRuntime(): Promise<MapLibreRuntime> {
  if (window.__foresightMapLibre) return Promise.resolve(window.__foresightMapLibre);

  return new Promise((resolve, reject) => {
    let script = document.querySelector<HTMLScriptElement>('script[data-maplibre-runtime]');
    const onLoad = () => {
      if (window.__foresightMapLibre) resolve(window.__foresightMapLibre);
      else reject(new Error('MapLibre runtime loaded without exposing its module.'));
    };
    const onError = () => reject(new Error('Unable to load the MapLibre runtime.'));

    if (!script) {
      script = document.createElement('script');
      script.type = 'module';
      script.src = '/maplibre-runtime.js';
      script.dataset.maplibreRuntime = 'true';
    }

    script.addEventListener('load', onLoad, { once: true });
    script.addEventListener('error', onError, { once: true });
    if (!script.isConnected) document.head.appendChild(script);
  });
}

function ensureMapLibreCss() {
  if (document.querySelector('link[data-maplibre-css]')) return;
  const link = document.createElement('link');
  link.rel = 'stylesheet';
  link.href = 'https://unpkg.com/maplibre-gl@6.20.0/dist/maplibre-gl.css';
  link.dataset.maplibreCss = 'true';
  document.head.appendChild(link);
}

function safeExternalUrl(value: string): string | null {
  try {
    const url = new URL(value, window.location.origin);
    return url.protocol === 'https:' ? url.toString() : null;
  } catch {
    return null;
  }
}

export default function MapLibreCanvas({
  locale,
  events,
  forecasts,
  signals,
  encryptedNodes,
  subseaCables,
  chokepoints,
  evidencePoints,
  showSatelliteImagery,
  showEvents,
  showSignals,
  showInfrastructure,
  showSymbolic,
  filterMode,
  center,
  zoom,
  onSelectItem,
  onUseClassic,
}: Props) {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<MapLibreMapLike | null>(null);
  const onSelectItemRef = useRef(onSelectItem);
  const onUseClassicRef = useRef(onUseClassic);
  const localeRef = useRef(locale);
  const pointsRef = useRef<FeatureCollection<PointFeature>>(emptyPointCollection());
  const linesRef = useRef<FeatureCollection<LineFeature>>(emptyLineCollection());
  const satelliteImageryRef = useRef(showSatelliteImagery);
  const hasLoadedRef = useRef(false);
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading');
  const [tileWarning, setTileWarning] = useState(false);
  const [countryBoundaryStatus, setCountryBoundaryStatus] = useState<'ready' | 'fallback'>('fallback');
  const ar = locale === 'ar';

  const points = useMemo<FeatureCollection<PointFeature>>(() => {
    const features: PointFeature[] = [];
    const pushPoint = (
      id: string,
      kind: FeatureKind,
      lat: number,
      lng: number,
      title: string,
      detail: string,
      source: string,
      tier: string,
      timestamp = '',
      url = '',
      selectedKind = '',
    ) => {
      if (!Number.isFinite(lat) || !Number.isFinite(lng) || lat < -90 || lat > 90 || lng < -180 || lng > 180) return;
      features.push({
        type: 'Feature',
        geometry: { type: 'Point', coordinates: [lng, lat] },
        properties: { id, kind, title, detail, source, tier, timestamp, url, selectedKind },
      });
    };

    if (showEvents) {
      if (filterMode === 'all' || filterMode === 'events') {
        events.forEach((event) => pushPoint(
          event.id,
          'event',
          event.coordinates.lat,
          event.coordinates.lng,
          event.title,
          event.summary,
          event.sourceName || 'Source not recorded',
          event.epistemicTier || 'not_recorded',
          event.timestamp,
          '',
          'event',
        ));
      }
      if (filterMode === 'all' || filterMode === 'forecasts') {
        forecasts.forEach((forecast) => pushPoint(
          forecast.id,
          'forecast',
          forecast.projectedCoords.lat,
          forecast.projectedCoords.lng,
          forecast.title,
          forecast.triggerCondition,
          'Scenario model — not an observed event',
          'speculative',
          '',
          '',
          'forecast',
        ));
      }
    }

    if (showSignals) {
      signals.forEach((signal) => pushPoint(
        signal.id,
        'signal',
        signal.lat,
        signal.lng,
        signal.title,
        signal.locationName + ' · ' + signal.severityLabel,
        signal.source,
        signal.epistemicTier,
        signal.publishedAtIso,
        signal.url || '',
        'global_signal',
      ));
    }

    if (showSymbolic) {
      encryptedNodes.forEach((node) => pushPoint(
        node.id,
        'encrypted_node',
        node.lat,
        node.lng,
        node.titleEn,
        'Interpretive layer only. ' + node.verifiedInfraFactAr,
        node.mapSource,
        node.epistemicTier,
        '',
        '',
        'encrypted_node',
      ));
    }

    if (showInfrastructure) {
      chokepoints.forEach((node) => pushPoint(
        node.id,
        'chokepoint',
        node.lat,
        node.lng,
        node.nameEn,
        'Maritime reference point · ' + node.status,
        'Maritime reference layer',
        'reference',
      ));
    }

    evidencePoints.forEach((point) => pushPoint(
      point.id,
      point.status,
      point.lat,
      point.lng,
      point.title,
      point.detail,
      point.source,
      point.status === 'verified' ? 'source_match' : 'reported_not_verified',
      point.observedAt || '',
      point.url || '',
      '',
    ));

    return { type: 'FeatureCollection', features };
  }, [
    events,
    forecasts,
    signals,
    encryptedNodes,
    chokepoints,
    evidencePoints,
    showEvents,
    showSignals,
    showInfrastructure,
    showSymbolic,
    filterMode,
  ]);

  const lines = useMemo<FeatureCollection<LineFeature>>(() => ({
    type: 'FeatureCollection',
    features: showInfrastructure ? subseaCables.map((cable) => ({
      type: 'Feature' as const,
      geometry: {
        type: 'LineString' as const,
        coordinates: [
          [cable.from.lng, cable.from.lat] as [number, number],
          [cable.to.lng, cable.to.lat] as [number, number],
        ],
      },
      properties: {
        id: cable.id,
        name: cable.name,
        status: cable.status,
        capacityTbps: cable.capacityTbps,
      },
    })) : [],
  }), [subseaCables, showInfrastructure]);

  useEffect(() => {
    onSelectItemRef.current = onSelectItem;
    onUseClassicRef.current = onUseClassic;
    localeRef.current = locale;
    pointsRef.current = points;
    linesRef.current = lines;
    satelliteImageryRef.current = showSatelliteImagery;
  }, [onSelectItem, onUseClassic, locale, points, lines, showSatelliteImagery]);

  useEffect(() => {
    let disposed = false;
    let map: MapLibreMapLike | null = null;
    hasLoadedRef.current = false;

    ensureMapLibreCss();
    loadMapLibreRuntime()
      .then((runtime) => {
        if (disposed || !containerRef.current) return;

        map = new runtime.Map({
          container: containerRef.current,
          style: 'https://tiles.openfreemap.org/styles/liberty',
          center,
          zoom,
          minZoom: 1,
          maxZoom: 18,
          cooperativeGestures: true,
          attributionControl: { compact: true },
        });
        mapRef.current = map;
        map.on('error', () => {
          if (hasLoadedRef.current) {
            setTileWarning(true);
          } else {
            setStatus('error');
            onUseClassicRef.current();
          }
        });
        map.addControl(new runtime.NavigationControl({ visualizePitch: true }), 'top-right');
        map.addControl(new runtime.ScaleControl({ unit: 'metric' }), 'bottom-left');

        map.on('load', () => {
          if (disposed || !map) return;
          hasLoadedRef.current = true;

          // NASA GIBS provides public satellite imagery. Place it beneath map labels
          // and above the vector basemap so labels and Foresight evidence remain legible.
          const activeStyle = map.getStyle();
          const firstSymbolLayer = activeStyle.layers?.find((layer) => layer.type === 'symbol')?.id;

          // Strengthen admin-0 borders worldwide and reveal admin subdivisions
          // where the OpenMapTiles source provides them. Natural Earth is used
          // at low zoom; OSM administrative lines are available at higher zoom.
          if (hasOpenMapTilesVectorSource(activeStyle)) {
            for (const boundaryLayer of WORLD_BOUNDARY_LAYERS) {
              map.addLayer(boundaryLayer as Record<string, unknown>, firstSymbolLayer);
            }
            setCountryBoundaryStatus('ready');
          } else {
            setCountryBoundaryStatus('fallback');
          }

          map.addSource('fp-nasa-satellite-imagery', {
            type: 'raster',
            tiles: [NASA_GIBS_IMAGERY.tileUrl],
            tileSize: NASA_GIBS_IMAGERY.tileSize,
            minzoom: NASA_GIBS_IMAGERY.minZoom,
            maxzoom: NASA_GIBS_IMAGERY.maxZoom,
            attribution: NASA_GIBS_IMAGERY.attribution,
          });
          map.addLayer({
            id: 'fp-nasa-satellite-imagery',
            type: 'raster',
            source: 'fp-nasa-satellite-imagery',
            layout: { visibility: satelliteImageryRef.current ? 'visible' : 'none' },
            paint: {
              'raster-opacity': 0.84,
              'raster-fade-duration': 250,
            },
          }, firstSymbolLayer);

          map.addSource('fp-map-points', {
            type: 'geojson',
            data: pointsRef.current,
            cluster: true,
            clusterMaxZoom: 5,
            clusterRadius: 46,
          });
          map.addLayer({
            id: 'fp-map-clusters',
            type: 'circle',
            source: 'fp-map-points',
            filter: ['has', 'point_count'],
            paint: {
              'circle-color': ['step', ['get', 'point_count'], '#2563EB', 25, '#7C3AED', 100, '#BE123C'],
              'circle-radius': ['step', ['get', 'point_count'], 16, 25, 20, 100, 26],
              'circle-stroke-color': '#E2E8F0',
              'circle-stroke-width': 1.25,
              'circle-opacity': 0.9,
            },
          });
          map.addLayer({
            id: 'fp-map-cluster-count',
            type: 'symbol',
            source: 'fp-map-points',
            filter: ['has', 'point_count'],
            layout: {
              'text-field': ['get', 'point_count_abbreviated'],
              'text-font': ['Open Sans Bold'],
              'text-size': 11,
            },
            paint: { 'text-color': '#FFFFFF', 'text-halo-color': '#172554', 'text-halo-width': 1 },
          });
          map.addLayer({
            id: 'fp-map-points',
            type: 'circle',
            source: 'fp-map-points',
            filter: ['!', ['has', 'point_count']],
            paint: {
              'circle-color': [
                'match',
                ['get', 'kind'],
                'verified', '#22D3EE',
                'reported', '#F59E0B',
                'event', '#FB7185',
                'signal', '#FBBF24',
                'forecast', '#C084FC',
                'encrypted_node', '#A78BFA',
                'chokepoint', '#F97316',
                '#CBD5E1',
              ],
              'circle-radius': ['match', ['get', 'kind'], 'verified', 7, 'reported', 7, 'chokepoint', 6, 5],
              'circle-stroke-color': '#07070B',
              'circle-stroke-width': 1.6,
              'circle-opacity': 0.95,
            },
          });

          map.addSource('fp-cable-lines', { type: 'geojson', data: linesRef.current });
          map.addLayer({
            id: 'fp-cable-lines',
            type: 'line',
            source: 'fp-cable-lines',
            paint: {
              'line-color': ['match', ['get', 'status'], 'elevated_watch', '#F59E0B', '#22D3EE'],
              'line-width': 1.7,
              'line-dasharray': [2, 2],
              'line-opacity': 0.78,
            },
          });

          map.on('click', 'fp-map-clusters', (event) => {
            const feature = event.features?.[0];
            const properties = feature?.properties;
            const coordinates = feature?.geometry?.coordinates;
            const clusterId = Number(properties?.cluster_id);
            if (!Number.isFinite(clusterId) || !coordinates || coordinates.length < 2) return;
            map?.getSource('fp-map-points')?.getClusterExpansionZoom?.(
              clusterId,
              (error, nextZoom) => {
                if (!error && typeof nextZoom === 'number') {
                  map?.easeTo({
                    center: [Number(coordinates[0]), Number(coordinates[1])],
                    zoom: nextZoom,
                    duration: 450,
                  });
                }
              },
            );
          });

          map.on('click', 'fp-map-points', (event) => {
            const feature = event.features?.[0];
            const properties = feature?.properties;
            if (!properties) return;

            const kind = String(properties.kind || '');
            const selectedKind = String(properties.selectedKind || '');
            const id = String(properties.id || '');
            if (id && selectedKind === 'event') onSelectItemRef.current({ kind: 'event', id });
            if (id && selectedKind === 'forecast') onSelectItemRef.current({ kind: 'forecast', id });
            if (id && selectedKind === 'global_signal') onSelectItemRef.current({ kind: 'global_signal', id });
            if (id && selectedKind === 'encrypted_node') onSelectItemRef.current({ kind: 'encrypted_node', id });

            const popupArabic = localeRef.current === 'ar';
            const content = document.createElement('div');
            content.dir = popupArabic ? 'rtl' : 'ltr';
            content.style.maxWidth = '260px';
            content.style.color = '#0F172A';
            content.style.fontSize = '12px';

            const heading = document.createElement('strong');
            heading.textContent = String(properties.title || 'Map feature');
            heading.style.display = 'block';
            heading.style.marginBottom = '6px';
            content.appendChild(heading);

            const rows = [
              [popupArabic ? 'التصنيف' : 'Layer', kind],
              [popupArabic ? 'المصدر' : 'Source', String(properties.source || 'Not recorded')],
              [popupArabic ? 'التحقق' : 'Evidence tier', String(properties.tier || 'Not recorded')],
              [popupArabic ? 'التفاصيل' : 'Details', String(properties.detail || '')],
              [popupArabic ? 'الوقت' : 'Observed time', String(properties.timestamp || '')],
            ];
            rows.forEach(([label, value]) => {
              if (!value) return;
              const row = document.createElement('p');
              row.style.margin = '3px 0';
              row.textContent = label + ': ' + value;
              content.appendChild(row);
            });

            const sourceUrl = safeExternalUrl(String(properties.url || ''));
            if (sourceUrl) {
              const link = document.createElement('a');
              link.href = sourceUrl;
              link.target = '_blank';
              link.rel = 'noopener noreferrer';
              link.textContent = popupArabic ? 'فتح سجل المصدر' : 'Open source record';
              link.style.display = 'inline-block';
              link.style.marginTop = '6px';
              link.style.color = '#0E7490';
              content.appendChild(link);
            }

            if (map && event.lngLat) {
              new runtime.Popup({ closeButton: true, maxWidth: '300px' })
                .setLngLat([event.lngLat.lng, event.lngLat.lat])
                .setDOMContent(content)
                .addTo(map);
            }
          });

          map.on('mouseenter', 'fp-map-points', () => {
            if (map && containerRef.current) containerRef.current.style.cursor = 'pointer';
          });
          map.on('mouseleave', 'fp-map-points', () => {
            if (containerRef.current) containerRef.current.style.cursor = '';
          });
          setStatus('ready');
        });
      })
      .catch(() => {
        if (!disposed) {
          setStatus('error');
          onUseClassicRef.current();
        }
      });

    return () => {
      disposed = true;
      hasLoadedRef.current = false;
      mapRef.current = null;
      map?.remove();
    };
  // Map initialization is deliberately one-shot; data and camera updates are handled below.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (status !== 'ready') return;
    mapRef.current?.setLayoutProperty(
      'fp-nasa-satellite-imagery',
      'visibility',
      showSatelliteImagery ? 'visible' : 'none',
    );
  }, [showSatelliteImagery, status]);

  useEffect(() => {
    mapRef.current?.getSource('fp-map-points')?.setData(points);
  }, [points, status]);

  useEffect(() => {
    mapRef.current?.getSource('fp-cable-lines')?.setData(lines);
  }, [lines, status]);

  useEffect(() => {
    mapRef.current?.easeTo({ center, zoom, duration: 650 });
  }, [center, zoom]);

  const statusText = status === 'loading'
    ? (ar ? 'جارٍ تحميل محرك الخريطة...' : 'Loading vector map engine…')
    : status === 'error'
      ? (ar ? 'تعذر تحميل MapLibre أو إنشاء سياق WebGL.' : 'MapLibre could not load or initialize WebGL.')
      : (ar ? 'خريطة متجهية تفاعلية' : 'Interactive vector basemap');

  return (
    <div className="absolute inset-0 z-[1] overflow-hidden bg-[#0B1220]" dir="ltr">
      <div ref={containerRef} className="absolute inset-0 h-full w-full" aria-label={ar ? 'الخريطة الجغرافية التفاعلية' : 'Interactive geospatial map'} />
      <div className="pointer-events-none absolute left-3 top-3 z-10 max-w-[min(82vw,320px)] rounded-lg border border-white/15 bg-[#07131B]/90 px-3 py-2 text-[11px] text-slate-100 shadow-lg backdrop-blur">
        <div className="font-semibold">{statusText}</div>
        <div className="mt-1 text-[10px] text-slate-400">
          OpenFreeMap · OpenMapTiles · OpenStreetMap
        </div>
        {countryBoundaryStatus === 'ready' && (
          <div className="mt-1 text-[10px] text-cyan-100">
            {ar
              ? 'حدود دول عالمية · تقسيمات إدارية عند التقريب · المناطق المتنازع عليها بخط متقطع'
              : 'Global country borders · local subdivisions on zoom · disputed lines dashed'}
          </div>
        )}
        {countryBoundaryStatus === 'fallback' && status === 'ready' && (
          <div className="mt-1 text-[10px] text-amber-200">
            {ar ? 'تعذر تحميل طبقة الحدود الإضافية؛ يظل نمط الخريطة الأساسي متاحاً.' : 'Enhanced border overlay unavailable; base map boundaries remain enabled.'}
          </div>
        )}
        {showSatelliteImagery && (
          <div className="mt-1 text-[10px] text-emerald-200">
            NASA GIBS · Terra/MODIS · latest available scene
          </div>
        )}
        {tileWarning && status === 'ready' && (
          <div role="status" className="mt-1 text-amber-200">
            {ar ? 'بعض طلبات البلاطات لم تكتمل؛ قد تظهر أجزاء من الخريطة فارغة.' : 'Some tile requests failed; parts of the basemap may be blank.'}
          </div>
        )}
      </div>

      {status === 'loading' && (
        <div className="pointer-events-none absolute inset-0 z-10 flex items-center justify-center bg-[#07070B]/30">
          <div className="rounded-lg border border-cyan-400/20 bg-[#07131B]/95 px-4 py-3 text-xs text-cyan-100">
            {ar ? 'يتم تهيئة محرك MapLibre...' : 'Initializing MapLibre…'}
          </div>
        </div>
      )}

      {status === 'error' && (
        <div role="alert" className="absolute inset-x-4 top-16 z-20 mx-auto max-w-md rounded-xl border border-amber-400/30 bg-[#101124]/95 p-4 text-center text-xs text-slate-100 shadow-2xl">
          <p>{ar ? 'تم الإبقاء على الخريطة الأصلية كخيار آمن.' : 'The original map remains available as a safe fallback.'}</p>
          <button type="button" onClick={onUseClassic} className="mt-3 rounded-md border border-cyan-300/40 bg-cyan-950/70 px-3 py-2 font-semibold text-cyan-100 hover:bg-cyan-900">
            {ar ? 'العودة إلى الخريطة الأصلية' : 'Return to classic map'}
          </button>
        </div>
      )}

      <div className="pointer-events-none absolute bottom-3 left-3 z-10 flex flex-wrap gap-2 rounded-md border border-white/10 bg-[#07131B]/90 px-2.5 py-2 text-[9px] text-slate-200 shadow-lg backdrop-blur">
        <span className="inline-flex items-center gap-1"><i className="h-2 w-2 rounded-full bg-cyan-300" />{ar ? 'مطابقة مصدرية' : 'Source match'}</span>
        <span className="inline-flex items-center gap-1"><i className="h-2 w-2 rounded-full bg-amber-400" />{ar ? 'موقع مبلغ عنه' : 'Reported place'}</span>
        <span className="inline-flex items-center gap-1"><i className="h-2 w-2 rounded-full bg-rose-400" />{ar ? 'حدث' : 'Event'}</span>
        <span className="inline-flex items-center gap-1"><i className="h-2 w-2 rounded-full bg-violet-400" />{ar ? 'سيناريو' : 'Scenario'}</span>
        <span className="inline-flex items-center gap-1"><i className="h-[2px] w-3 bg-cyan-300" />{ar ? 'حدود الدول' : 'Country borders'}</span>
        <span className="inline-flex items-center gap-1"><i className="h-[2px] w-3 border-t border-dashed border-amber-300" />{ar ? 'حدود متنازع عليها' : 'Disputed boundaries'}</span>
      </div>
    </div>
  );
}
