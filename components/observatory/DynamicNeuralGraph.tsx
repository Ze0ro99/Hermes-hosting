'use client';

import '@xyflow/react/style.css';

import Link from 'next/link';
import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Background,
  BackgroundVariant,
  Controls,
  Handle,
  MiniMap,
  Position,
  ReactFlow,
  useNodesState,
  type Node,
  type NodeProps,
  type NodeTypes,
} from '@xyflow/react';
import { Activity, ArrowUpRight, MapPinned, Network, ShieldCheck, Store, Wallet } from 'lucide-react';
import type { AppLocale } from '@/lib/types';
import {
  OBSERVATORY_SOURCE_LABELS,
  type ObservatorySourceKey,
  type ObservatoryTelemetry,
} from '@/lib/obsidian/canvas-mapper';
import TelemetryNode, { type TelemetryNodeStatus } from './TelemetryNode';
import NeuralFilamentsCanvas from './NeuralFilamentsCanvas';

type Props = {
  telemetry: ObservatoryTelemetry;
  locale: AppLocale;
  onFocusMapEvent?: () => void;
};

type SourceNodeData = {
  title: string;
  value: string;
  status: TelemetryNodeStatus;
  note: string;
  accent: 'gold' | 'neutral';
  side: 'left' | 'right';
  locale: AppLocale;
};

type CoreNodeData = {
  telemetry: ObservatoryTelemetry;
  locale: AppLocale;
  totalSignals: number;
};

type SourceFlowNode = Node<SourceNodeData, 'source'>;
type CoreFlowNode = Node<CoreNodeData, 'core'>;
type GraphNode = SourceFlowNode | CoreFlowNode;

const SOURCE_ORDER: ObservatorySourceKey[] = [
  'usgs', 'nasaEonet', 'nasaFirms', 'gdacs',
  'gdelt', 'cisaKev', 'who', 'cneos',
];

const SOURCE_NOTE: Record<ObservatorySourceKey, Record<'ar' | 'en', string>> = {
  usgs: { ar: 'الزلازل المرصودة ضمن التغذية الحالية', en: 'Earthquakes returned by the current feed' },
  nasaEonet: { ar: 'الأحداث الطبيعية المفتوحة من NASA', en: 'Open natural events from NASA' },
  nasaFirms: { ar: 'يتطلب سجلات FIRMS مؤكدة', en: 'Requires verified FIRMS records' },
  gdacs: { ar: 'يتطلب سجلات إنذار GDACS مؤكدة', en: 'Requires verified GDACS records' },
  gdelt: { ar: 'أخبار منسوبة إلى GDELT أو ناشري RSS: BBC والجزيرة وDW وThe Guardian وNPR وFrance 24', en: 'News attributed to GDELT or RSS publishers: BBC, Al Jazeera, DW, The Guardian, NPR and France 24' },
  cisaKev: { ar: 'ثغرات مستغلة مؤكدة من CISA KEV', en: 'Known exploited vulnerabilities from CISA KEV' },
  who: { ar: 'أحداث صحية منسوبة إلى WHO', en: 'Events attributed to WHO' },
  cneos: { ar: 'بيانات الأجسام القريبة من الأرض من NASA', en: 'Near-Earth object data from NASA' },
};

function sourceValue(count: number, status: string, locale: AppLocale): string {
  if (status === 'unknown' || status === 'registered') return '—';
  if (status === 'unavailable') return locale === 'ar' ? 'غير متاح' : 'Unavailable';
  return String(count);
}

function localStatus(status: string): TelemetryNodeStatus {
  if (status === 'live' || status === 'cached' || status === 'registered' || status === 'unavailable') {
    return status;
  }
  return 'unknown';
}

function buildNodes(
  telemetry: ObservatoryTelemetry,
  locale: AppLocale,
): GraphNode[] {
  const totalSignals = Object.values(telemetry.sources).reduce(
    (sum, count) => sum + Math.max(0, count),
    0,
  );

  const sourceNodes: SourceFlowNode[] = SOURCE_ORDER.map((key, index) => {
    const side = index < 4 ? 'left' : 'right';
    const row = index % 4;
    const status = localStatus(telemetry.sourceStatus[key]);

    return {
      id: 'source-' + key,
      type: 'source',
      position: {
        x: side === 'left' ? 10 : 920,
        y: 18 + row * 128,
      },
      style: { width: 250, height: 96 },
      data: {
        title: OBSERVATORY_SOURCE_LABELS[key],
        value: sourceValue(telemetry.sources[key], status, locale),
        status,
        accent: status === 'live' || status === 'cached' ? 'gold' : 'neutral',
        note: SOURCE_NOTE[key][locale === 'ar' ? 'ar' : 'en'],
        side,
        locale,
      },
      draggable: true,
    };
  });

  const coreNode: CoreFlowNode = {
    id: 'analysis-core',
    type: 'core',
    position: { x: 410, y: 142 },
    style: { width: 360, height: 240 },
    data: { telemetry, locale, totalSignals },
    draggable: true,
  };

  return [...sourceNodes, coreNode];
}

function SourceGraphNode({ data }: NodeProps<SourceFlowNode>) {
  return (
    <div className="relative h-full w-full">
      <Handle
        type="source"
        position={data.side === 'left' ? Position.Right : Position.Left}
        id="out"
        isConnectable={false}
        className="!h-[9px] !w-[9px] !border-2 !border-violet-100 !bg-amber-300"
      />
      <TelemetryNode
        locale={data.locale}
        title={data.title}
        value={data.value}
        status={data.status}
        accent={data.accent}
        note={data.note}
      />
    </div>
  );
}

function CoreGraphNode({ data }: NodeProps<CoreFlowNode>) {
  const ar = data.locale === 'ar';
  const risk = Math.max(0, Math.min(1, data.telemetry.metrics.rNext));
  const edgeColor = risk >= 0.66 ? '#F59E0B' : '#A855F7';
  const format = (value: number) => Number.isFinite(value) ? value.toFixed(2) : '0.00';

  return (
    <div className="relative flex h-full w-full flex-col justify-center rounded-2xl border border-violet-300/40 bg-[#15102A]/[0.98] p-5 text-center shadow-[0_0_45px_rgba(168,85,247,0.2)]">
      {[0, 1, 2, 3].map((index) => (
        <Handle
          key={'left-' + index}
          type="target"
          position={Position.Left}
          id={'left-' + index}
          isConnectable={false}
          style={{ top: (20 + index * 20) + '%' }}
          className="!h-[8px] !w-[8px] !border-2 !border-violet-100 !bg-violet-400"
        />
      ))}
      {[0, 1, 2, 3].map((index) => (
        <Handle
          key={'right-' + index}
          type="target"
          position={Position.Right}
          id={'right-' + index}
          isConnectable={false}
          style={{ top: (20 + index * 20) + '%' }}
          className="!h-[8px] !w-[8px] !border-2 !border-violet-100 !bg-violet-400"
        />
      ))}

      <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl border border-violet-300/30 bg-violet-300/10 text-violet-200">
        <Activity className="h-6 w-6" aria-hidden="true" />
      </div>
      <h3 className="mt-3 text-base font-bold text-white">
        {ar ? 'مركز تحليل الإشارات' : 'Signal Analysis Core'}
      </h3>
      <p className="mt-1 text-xs text-slate-400">
        {ar ? 'حسابات محلية قابلة لإعادة الإنتاج' : 'Reproducible client-side calculations'}
      </p>
      <div className="mt-4 grid grid-cols-3 gap-2">
        <div className="rounded-lg bg-white/[0.05] p-2">
          <p className="text-[10px] text-slate-400">Φπ</p>
          <p className="mt-1 text-sm font-bold tabular-nums text-violet-200">{format(data.telemetry.metrics.phiPi)}</p>
        </div>
        <div className="rounded-lg bg-white/[0.05] p-2">
          <p className="text-[10px] text-slate-400">Hπ</p>
          <p className="mt-1 text-sm font-bold tabular-nums text-violet-200">{format(data.telemetry.metrics.entropyHpi)}</p>
        </div>
        <div className="rounded-lg bg-white/[0.05] p-2">
          <p className="text-[10px] text-slate-400">Rnext</p>
          <p className="mt-1 text-sm font-bold tabular-nums text-amber-200">{format(risk * 100)}%</p>
        </div>
      </div>
      <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-white/10">
        <div
          className="h-full rounded-full transition-all"
          style={{ width: (risk * 100) + '%', backgroundColor: edgeColor }}
        />
      </div>
      <p className="mt-2 text-[10px] text-slate-500">
        {data.totalSignals} {ar ? 'سجل مصدر متاح' : 'available source records'}
      </p>
    </div>
  );
}

const NODE_TYPES: NodeTypes = {
  source: SourceGraphNode,
  core: CoreGraphNode,
};

export default function DynamicNeuralGraph({ telemetry, locale, onFocusMapEvent }: Props) {
  const ar = locale === 'ar';
  const risk = Math.max(0, Math.min(1, telemetry.metrics.rNext));
  const edgeWidth = 1.3 + risk * 3;
  const edgeColor = risk >= 0.66 ? '#F59E0B' : '#A855F7';
  const [activeFilterNode, setActiveFilterNode] = useState<string | null>(null);
  const pointerRef = useRef<{ x: number; y: number } | null>(null);

  const initialNodes = useMemo(() => buildNodes(telemetry, locale), [telemetry, locale]);
  const [nodes, setNodes, onNodesChange] = useNodesState<GraphNode>(initialNodes);

  useEffect(() => {
    setNodes((current) => initialNodes.map((nextNode) => {
      const previous = current.find((candidate) => candidate.id === nextNode.id);
      return previous
        ? { ...nextNode, position: previous.position, selected: previous.selected }
        : nextNode;
    }));
  }, [initialNodes, setNodes]);

  const edges = useMemo(() => SOURCE_ORDER.map((key, index) => {
    const side = index < 4 ? 'left' : 'right';
    const row = index % 4;
    return {
      id: 'edge-' + key + '-to-core',
      source: 'source-' + key,
      sourceHandle: 'out',
      target: 'analysis-core',
      targetHandle: side + '-' + row,
      type: 'smoothstep' as const,
      animated: risk >= 0.58,
      selectable: false,
      style: {
        stroke: edgeColor,
        strokeWidth: edgeWidth,
        opacity: 0.38 + risk * 0.55,
      },
    };
  }), [edgeColor, edgeWidth, risk]);

  return (
    <section
      aria-labelledby="dynamic-neural-graph-title"
      dir={ar ? 'rtl' : 'ltr'}
      className="overflow-hidden rounded-2xl border border-violet-300/20 bg-[#090D18] shadow-2xl shadow-black/20"
    >
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 px-4 py-4 md:px-5">
        <div>
          <p className="text-[10px] font-bold uppercase tracking-[0.22em] text-violet-300/80">
            {ar ? 'المشهد التشغيلي الموحد' : 'Unified operational view'}
          </p>
          <h2 id="dynamic-neural-graph-title" className="mt-1 flex items-center gap-2 text-lg font-bold text-white">
            <Network className="h-5 w-5 text-violet-300" aria-hidden="true" />
            {ar ? 'الشبكة العصبية الديناميكية' : 'Dynamic Neural Graph'}
          </h2>
          <p className="mt-1 max-w-3xl text-xs leading-5 text-slate-400">
            {ar
              ? 'اسحب العقد لإعادة ترتيبها، واستخدم التكبير والتحريك لاستكشاف الروابط. الخيوط المتحركة تمثيل بصري مقيس وليست اتصالات شبكية أو تدفقات معاملات. العقد تعرض السجلات المتاحة فعلياً؛ المؤشرات محلية وغير معايرة.'
              : 'Drag nodes to rearrange them, and pan or zoom to explore their links. Animated filaments are normalized visual cues, not network connections or transaction flows. Nodes show available records; indicators are local and uncalibrated.'}
          </p>
        </div>
        {telemetry.mapFocus && onFocusMapEvent && (
          <button
            type="button"
            onClick={onFocusMapEvent}
            className="inline-flex min-h-10 items-center gap-2 rounded-lg border border-amber-300/40 bg-amber-300/10 px-3 py-2 text-xs font-semibold text-amber-100 transition hover:bg-amber-300/20 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-300"
          >
            <MapPinned className="h-4 w-4" aria-hidden="true" />
            {ar ? 'التركيز على حدث الخريطة' : 'Focus on Map Event'}
          </button>
        )}
      </div>

      <div
        className="relative h-[560px] min-w-0 w-full overflow-hidden bg-[#090D18]"
        onPointerMove={(event) => {
          const bounds = event.currentTarget.getBoundingClientRect();
          pointerRef.current = { x: event.clientX - bounds.left, y: event.clientY - bounds.top };
        }}
        onPointerLeave={() => { pointerRef.current = null; }}
      >
        <NeuralFilamentsCanvas telemetry={telemetry} activeFilterNode={activeFilterNode} pointerRef={pointerRef} />
        <div className="relative z-10 h-full w-full">
        <ReactFlow
          nodes={nodes}
          edges={edges}
          nodeTypes={NODE_TYPES}
          onNodesChange={onNodesChange}
          onNodeClick={(_, node) => setActiveFilterNode((current) => current === node.id ? null : node.id)}
          fitView
          fitViewOptions={{ padding: 0.14 }}
          minZoom={0.28}
          maxZoom={1.7}
          nodesDraggable
          nodesConnectable={false}
          elementsSelectable
          panOnDrag
          zoomOnScroll
          zoomOnPinch
          attributionPosition="bottom-right"
          className="bg-transparent"
        >
          <Background variant={BackgroundVariant.Dots} gap={24} size={1} color="#42335B" />
          <MiniMap
            pannable
            zoomable
            nodeColor={(node) => node.type === 'core' ? '#A855F7' : '#D97706'}
            maskColor="rgba(7, 7, 11, 0.72)"
            className="!border !border-white/10 !bg-[#101323]"
          />
          <Controls
            showInteractive={false}
            className="!overflow-hidden !rounded-lg !border !border-white/10 !bg-[#101323]"
          />
        </ReactFlow>
        </div>
      </div>

      <div className="grid gap-3 border-t border-white/10 p-4 sm:grid-cols-2 xl:grid-cols-4 md:p-5">
        <Link href="/portals/agent-contract-studio" className="group rounded-xl border border-white/10 bg-white/[0.035] p-3 transition hover:border-violet-300/30 hover:bg-violet-300/[0.06]">
          <div className="flex items-center justify-between"><Network className="h-4 w-4 text-violet-200" /><ArrowUpRight className="h-3.5 w-3.5 text-slate-500 group-hover:text-white" /></div>
          <p className="mt-2 text-xs font-semibold text-white">{ar ? 'استوديو الوكلاء والعقود' : 'Agent & contract studio'}</p>
          <p className="mt-1 text-[10px] text-slate-400">
            {ar ? 'الوكلاء النشطون' : 'Active agents'}: {telemetry.metricAvailability.activeAgents === 'available' ? telemetry.metrics.activeAgents : '—'}
            <span className="px-1">·</span>
            {ar ? 'مسودات العقود' : 'Contract drafts'}: {telemetry.metricAvailability.draftContracts === 'available' ? telemetry.metrics.draftContracts : '—'}
          </p>
          <p className="mt-1 text-[10px] text-slate-500">{ar ? 'المسودات تتطلب مراجعة بشرية' : 'Drafts require human review'}</p>
        </Link>
        <Link href="/portals/agent-marketplace" className="group rounded-xl border border-white/10 bg-white/[0.035] p-3 transition hover:border-violet-300/30 hover:bg-violet-300/[0.06]">
          <div className="flex items-center justify-between"><Store className="h-4 w-4 text-violet-200" /><ArrowUpRight className="h-3.5 w-3.5 text-slate-500 group-hover:text-white" /></div>
          <p className="mt-2 text-xs font-semibold text-white">{ar ? 'سوق الوكلاء وموارد Hermes' : 'Agent marketplace & Hermes resources'}</p>
          <p className="mt-1 text-[10px] text-slate-400">{ar ? 'كتالوج الموارد المتاحة' : 'Available resource catalog'}</p>
        </Link>
        <Link href="/portals/cyber-defense" className="group rounded-xl border border-white/10 bg-white/[0.035] p-3 transition hover:border-amber-300/30 hover:bg-amber-300/[0.06]">
          <div className="flex items-center justify-between"><ShieldCheck className="h-4 w-4 text-amber-200" /><ArrowUpRight className="h-3.5 w-3.5 text-slate-500 group-hover:text-white" /></div>
          <p className="mt-2 text-xs font-semibold text-white">{ar ? 'الدفاع السيبراني وفحص الروابط' : 'Cyber defense & link checks'}</p>
          <p className="mt-1 text-[10px] text-slate-400">{ar ? 'نتائج الفحص وملاحظات الأدلة' : 'Inspection results and evidence notes'}</p>
        </Link>
        <Link href="/#premium-membership" className="group rounded-xl border border-white/10 bg-white/[0.035] p-3 transition hover:border-amber-300/30 hover:bg-amber-300/[0.06]">
          <div className="flex items-center justify-between"><Wallet className="h-4 w-4 text-amber-200" /><ArrowUpRight className="h-3.5 w-3.5 text-slate-500 group-hover:text-white" /></div>
          <p className="mt-2 text-xs font-semibold text-white">{ar ? 'عضوية Pi Premium' : 'Pi Premium membership'}</p>
          <p className="mt-1 text-[10px] text-slate-400">{ar ? 'إدارة العضوية الحالية' : 'Manage current membership'}</p>
        </Link>
      </div>
    </section>
  );
}
