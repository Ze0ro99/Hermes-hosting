'use client';

import '@xyflow/react/style.css';

import { useEffect, useMemo, useState } from 'react';
import {
  Background,
  BackgroundVariant,
  BaseEdge,
  Controls,
  EdgeLabelRenderer,
  Handle,
  MarkerType,
  MiniMap,
  Position,
  ReactFlow,
  getBezierPath,
  useNodesState,
  type Edge,
  type EdgeProps,
  type EdgeTypes,
  type Node,
  type NodeProps,
  type NodeTypes,
} from '@xyflow/react';
import { Activity, ArrowDownLeft, ArrowUpRight, Blocks, ExternalLink, Network, RefreshCw } from 'lucide-react';
import type { AppLocale } from '@/lib/types';
import { buildPiNativePaymentNetwork } from '@/lib/pi-transaction-flow.mjs';

type Operation = Record<string, unknown>;
type AccountData = {
  address: string;
  shortAddress: string;
  sentOperations: number;
  receivedOperations: number;
  sentPi: number;
  receivedPi: number;
  lastActivityAt: string | null;
  locale: AppLocale;
};
type PaymentEdgeData = {
  operationCount: number;
  transactionCount: number;
  nativePiVolume: number;
  amountRecords: number;
  latestTransactionHash: string | null;
  latestLedger: number | string | null;
  latestCreatedAt: string | null;
  isVerifiedAppReceipt?: boolean;
};
type AccountNode = Node<AccountData, 'account'>;
type PaymentEdge = Edge<PaymentEdgeData, 'transfer'>;

type Props = {
  operations: Operation[];
  verifiedAppReceipts?: Operation[];
  locale: AppLocale;
  fetchedAtUtc?: string;
};

function shortAddress(address: string) {
  return address.length > 15 ? address.slice(0, 7) + '…' + address.slice(-5) : address;
}
function fmt(value: number, locale: AppLocale, digits = 0) {
  return new Intl.NumberFormat(locale === 'ar' ? 'ar-JO' : 'en-GB', {
    maximumFractionDigits: digits,
    minimumFractionDigits: 0,
  }).format(Number.isFinite(value) ? value : 0);
}
function fmtDate(value: string | null, locale: AppLocale) {
  if (!value) return '—';
  const date = new Date(value);
  return Number.isFinite(date.getTime())
    ? date.toLocaleString(locale === 'ar' ? 'ar-JO' : 'en-GB', { dateStyle: 'medium', timeStyle: 'short' })
    : '—';
}

function AccountGraphNode({ data }: NodeProps<AccountNode>) {
  const ar = data.locale === 'ar';
  return (
    <div className="relative h-full w-full rounded-xl border border-cyan-300/30 bg-[#0d1b2a] px-3 py-2.5 shadow-[0_0_25px_rgba(34,211,238,0.09)]">
      <Handle type="target" position={Position.Left} id="in" isConnectable={false} className="!h-2 !w-2 !border-0 !bg-cyan-100" />
      <Handle type="source" position={Position.Right} id="out" isConnectable={false} className="!h-2 !w-2 !border-0 !bg-cyan-300" />
      <div className="flex items-center gap-2">
        <span className="h-2 w-2 shrink-0 rounded-full bg-cyan-300 shadow-[0_0_12px_rgba(103,232,249,0.8)]" />
        <span className="truncate font-mono text-[11px] font-bold text-cyan-50" title={data.address}>{data.shortAddress}</span>
      </div>
      <div className="mt-2 grid grid-cols-2 gap-2 text-[10px]">
        <div className="rounded-md bg-white/[0.05] px-2 py-1">
          <div className="flex items-center gap-1 text-slate-400"><ArrowUpRight className="h-3 w-3" />{ar ? 'مرسل' : 'Sent'}</div>
          <div className="mt-0.5 font-semibold tabular-nums text-white">{fmt(data.sentOperations, data.locale)}</div>
        </div>
        <div className="rounded-md bg-white/[0.05] px-2 py-1">
          <div className="flex items-center gap-1 text-slate-400"><ArrowDownLeft className="h-3 w-3" />{ar ? 'مستلم' : 'Received'}</div>
          <div className="mt-0.5 font-semibold tabular-nums text-white">{fmt(data.receivedOperations, data.locale)}</div>
        </div>
      </div>
    </div>
  );
}

function TransferEdge({
  id, sourceX, sourceY, targetX, targetY, sourcePosition, targetPosition, markerEnd, data,
}: EdgeProps<PaymentEdge>) {
  const [path, labelX, labelY] = getBezierPath({
    sourceX, sourceY, targetX, targetY, sourcePosition, targetPosition, curvature: 0.25,
  });
  const count = data?.operationCount ?? 1;
  const verifiedApp = data?.isVerifiedAppReceipt === true;
  const color = verifiedApp ? '#fbbf24' : count >= 4 ? '#67e8f9' : '#a78bfa';
  const duration = Math.max(1.4, Math.min(3.4, 3.4 - Math.log2(count + 1) * 0.35));
  return (
    <>
      <BaseEdge id={id} path={path} markerEnd={markerEnd} style={{ stroke: color, strokeWidth: Math.min(5, 1.2 + Math.log2(count + 1)), opacity: 0.78 }} />
      <circle r="3.5" fill={color}>
        <animateMotion dur={duration + 's'} repeatCount="indefinite" path={path} />
      </circle>
      {count >= 3 && (
        <circle r="2.5" fill="#ffffff" opacity="0.92">
          <animateMotion dur={duration + 's'} begin={'-' + (duration / 2) + 's'} repeatCount="indefinite" path={path} />
        </circle>
      )}
      <EdgeLabelRenderer>
        <div
          className={'nodrag nopan pointer-events-none rounded-md border bg-[#080d18]/95 px-1.5 py-0.5 text-[9px] font-semibold tabular-nums shadow-lg ' + (verifiedApp ? 'border-amber-300/40 text-amber-200' : 'border-white/10 text-cyan-100')}
          style={{ position: 'absolute', transform: `translate(-50%, -50%) translate(${labelX}px, ${labelY}px)` }}
        >
          {data?.transactionCount ?? 0} tx
        </div>
      </EdgeLabelRenderer>
    </>
  );
}

const NODE_TYPES: NodeTypes = { account: AccountGraphNode };
const EDGE_TYPES: EdgeTypes = { transfer: TransferEdge };

export default function PiTransactionFlowGraph({ operations, verifiedAppReceipts = [], locale, fetchedAtUtc }: Props) {
  const ar = locale === 'ar';
  const verifiedReceiptHashes = useMemo(() => new Set(
    verifiedAppReceipts
      .map((receipt) => typeof receipt.transaction_hash === 'string' ? receipt.transaction_hash.toLowerCase() : '')
      .filter(Boolean),
  ), [verifiedAppReceipts]);
  const network = useMemo(
    () => buildPiNativePaymentNetwork(operations, {
      maxAccounts: 20,
      maxEdges: 36,
      verifiedAppReceiptHashes: verifiedReceiptHashes,
    }),
    [operations, verifiedReceiptHashes],
  );
  const memoFingerprintCount = verifiedAppReceipts.filter((receipt) =>
    typeof receipt.memo_sha256 === 'string' && /^[a-f0-9]{64}$/.test(receipt.memo_sha256)
  ).length;
  const signatureFingerprintCount = verifiedAppReceipts.filter((receipt) =>
    Number(receipt.signature_count) > 0
    && typeof receipt.signatures_sha256 === 'string'
    && /^[a-f0-9]{64}$/.test(receipt.signatures_sha256)
  ).length;
  const initialNodes = useMemo<AccountNode[]>(() => {
    const count = network.accounts.length;
    return network.accounts.map((account, index) => {
      const angle = count ? (2 * Math.PI * index) / count - Math.PI / 2 : 0;
      const radiusX = count <= 8 ? 360 : 700;
      const radiusY = count <= 8 ? 220 : 400;
      return {
        id: 'account-' + account.id,
        type: 'account',
        position: { x: 760 + Math.cos(angle) * radiusX, y: 460 + Math.sin(angle) * radiusY },
        style: { width: 204, height: 88 },
        data: {
          address: account.address,
          shortAddress: shortAddress(account.address),
          sentOperations: account.sentOperations,
          receivedOperations: account.receivedOperations,
          sentPi: account.sentPi,
          receivedPi: account.receivedPi,
          lastActivityAt: account.lastActivityAt,
          locale,
        },
        draggable: true,
      };
    });
  }, [network.accounts, locale]);
  const [nodes, setNodes, onNodesChange] = useNodesState<AccountNode>(initialNodes);
  const [selectedEdgeId, setSelectedEdgeId] = useState<string | null>(null);

  useEffect(() => {
    setNodes((current) => initialNodes.map((next) => {
      const previous = current.find((candidate) => candidate.id === next.id);
      return previous
        ? { ...next, position: previous.position, selected: previous.selected }
        : next;
    }));
  }, [initialNodes, setNodes]);

  const edges = useMemo<PaymentEdge[]>(() => network.edges.flatMap((edge) => {
    const base = {
      source: 'account-' + edge.from,
      sourceHandle: 'out' as const,
      target: 'account-' + edge.to,
      targetHandle: 'in' as const,
      type: 'transfer' as const,
      deletable: false,
      interactionWidth: 22,
      data: {
        operationCount: edge.operationCount,
        transactionCount: edge.transactionCount,
        nativePiVolume: edge.nativePiVolume,
        amountRecords: edge.amountRecords,
        latestTransactionHash: edge.latestTransactionHash,
        latestLedger: edge.latestLedger,
        latestCreatedAt: edge.latestCreatedAt,
        isVerifiedAppReceipt: false,
      },
    };
    const general: PaymentEdge = {
      ...base,
      id: edge.id,
      markerEnd: { type: MarkerType.ArrowClosed, color: '#67e8f9' },
      selectable: true,
    };
    if (edge.verifiedAppOperationCount < 1) return [general];
    const gold: PaymentEdge = {
      ...base,
      id: edge.id + '-verified-app-receipt',
      markerEnd: { type: MarkerType.ArrowClosed, color: '#fbbf24' },
      selectable: false,
      data: {
        ...base.data,
        operationCount: edge.verifiedAppOperationCount,
        transactionCount: edge.verifiedAppTransactionCount,
        nativePiVolume: edge.verifiedAppNativePiVolume,
        amountRecords: edge.verifiedAppOperationCount,
        isVerifiedAppReceipt: true,
      },
    };
    return [general, gold];
  }), [network.edges]);

  const selected = network.edges.find((edge) => edge.id === selectedEdgeId) ?? null;
  const paymentLabel = ar ? 'عمليات الدفع الأصلية في العينة' : 'Native payment operations in sample';
  const coverage = ar
    ? 'العرض يقتصر على أحدث عمليات الدفع الأصلية التي جُمعت في قاعدة المفهرس. لا يمثل كامل تاريخ Pi Mainnet ولا جميع حساباتها.'
    : 'This view is limited to the latest native payment operations stored by the indexer. It is not the full Pi Mainnet history or every network account.';

  return (
    <section aria-labelledby="pi-flow-graph-title" dir={ar ? 'rtl' : 'ltr'} className="overflow-hidden rounded-2xl border border-cyan-300/20 bg-[#07111d] shadow-2xl shadow-black/20">
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 px-4 py-4 md:px-5">
        <div>
          <p className="text-[10px] font-bold uppercase tracking-[0.22em] text-cyan-200/75">{ar ? 'تدفق معاملات موثق' : 'Indexed on-chain payment flow'}</p>
          <h2 id="pi-flow-graph-title" className="mt-1 flex items-center gap-2 text-lg font-bold text-white">
            <Network className="h-5 w-5 text-cyan-200" />{ar ? 'شبكة حركة معاملات Pi' : 'Pi Transaction Neural Network'}
          </h2>
          <p className="mt-1 max-w-3xl text-xs leading-5 text-slate-400">
            {ar
              ? 'النقاط المتحركة تمثل عمليات دفع أصلية ناجحة من مفهرس Pi Horizon. اسحب العقد، كبّر وصغّر، واضغط على رابط لرؤية تفاصيل آخر تحويل في هذا المسار.'
              : 'Moving particles represent successful native payments indexed from Pi Horizon. Drag nodes, zoom and pan, then select a link to inspect its latest transfer.'}
          </p>
        </div>
        <div className="flex items-center gap-2 text-[10px] text-slate-400">
          <span className="h-2 w-2 animate-pulse rounded-full bg-cyan-300" />
          {ar ? 'تحديث دوري من البيانات المفهرسة' : 'Periodic indexed-data refresh'}
        </div>
      </header>

      <div className="grid gap-3 border-b border-white/10 p-4 sm:grid-cols-2 xl:grid-cols-5">
        <div className="rounded-xl border border-white/10 bg-white/[0.035] p-3">
          <div className="text-[10px] text-slate-400">{paymentLabel}</div>
          <div className="mt-1 text-xl font-bold tabular-nums text-white">{fmt(network.successfulNativePaymentOperations, locale)}</div>
        </div>
        <div className="rounded-xl border border-white/10 bg-white/[0.035] p-3">
          <div className="text-[10px] text-slate-400">{ar ? 'معاملات فريدة ذات معرّف' : 'Unique transactions with hash'}</div>
          <div className="mt-1 text-xl font-bold tabular-nums text-white">{fmt(network.uniqueTransactions, locale)}</div>
        </div>
        <div className="rounded-xl border border-white/10 bg-white/[0.035] p-3">
          <div className="text-[10px] text-slate-400">{ar ? 'الحسابات الظاهرة' : 'Accounts displayed'}</div>
          <div className="mt-1 text-xl font-bold tabular-nums text-white">{fmt(network.displayedAccounts, locale)}</div>
        </div>
        <div className="rounded-xl border border-amber-300/20 bg-amber-300/[0.035] p-3">
          <div className="text-[10px] text-amber-100/70">{ar ? 'إيصالات تطبيق مطابقة في العينة' : 'Verified app receipts in sample'}</div>
          <div className="mt-1 text-xl font-bold tabular-nums text-amber-200">{fmt(network.verifiedAppReceiptOperations, locale)}</div>
        </div>
        <div className="rounded-xl border border-white/10 bg-white/[0.035] p-3">
          <div className="text-[10px] text-slate-400">{ar ? 'حجم Pi المعروف في العينة' : 'Known Pi volume in sample'}</div>
          <div className="mt-1 text-xl font-bold tabular-nums text-cyan-100">{fmt(network.nativePaymentVolumePi, locale, 4)} π</div>
        </div>
      </div>

      <div className="h-[620px] w-full min-w-0">
        {network.displayedPairs > 0 ? (
          <ReactFlow
            nodes={nodes}
            edges={edges}
            nodeTypes={NODE_TYPES}
            edgeTypes={EDGE_TYPES}
            onNodesChange={onNodesChange}
            onEdgeClick={(_event, edge) => setSelectedEdgeId(edge.id)}
            onPaneClick={() => setSelectedEdgeId(null)}
            fitView
            fitViewOptions={{ padding: 0.16 }}
            minZoom={0.22}
            maxZoom={2}
            nodesDraggable
            nodesConnectable={false}
            elementsSelectable
            panOnDrag
            zoomOnScroll
            zoomOnPinch
            attributionPosition="bottom-right"
            className="bg-[#07111d]"
          >
            <Background variant={BackgroundVariant.Dots} gap={26} size={1} color="#204052" />
            <MiniMap pannable zoomable nodeColor={() => '#22d3ee'} maskColor="rgba(3, 8, 16, 0.72)" className="!border !border-white/10 !bg-[#0b1928]" />
            <Controls showInteractive={false} className="!overflow-hidden !rounded-lg !border !border-white/10 !bg-[#0b1928]" />
          </ReactFlow>
        ) : (
          <div className="flex h-full items-center justify-center px-6 text-center text-sm text-slate-400">
            {ar ? 'لا توجد عمليات دفع أصلية مكتملة ذات طرفين متاحين في العينة الحالية.' : 'No completed native payments with both endpoints are available in the current sample.'}
          </div>
        )}
      </div>

      <div className="space-y-3 border-t border-white/10 p-4 md:p-5">
        {selected ? (
          <div className="rounded-xl border border-cyan-300/25 bg-cyan-300/[0.045] p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-sm font-semibold text-white">{ar ? 'تفاصيل رابط التحويل المحدد' : 'Selected transfer route'}</h3>
              <span className="text-[10px] text-slate-400">{selected.operationCount} {ar ? 'عملية' : 'operations'} · {selected.transactionCount} tx</span>
            </div>
            <div className="mt-2 grid gap-2 text-xs text-slate-300 sm:grid-cols-3">
              <div><span className="text-slate-500">{ar ? 'حجم Pi المسجل' : 'Recorded Pi amount'}</span><div className="mt-1 font-semibold tabular-nums">{fmt(selected.nativePiVolume, locale, 7)} π</div></div>
              <div><span className="text-slate-500">{ar ? 'آخر دفتر' : 'Latest ledger'}</span><div className="mt-1 font-semibold tabular-nums">{selected.latestLedger ?? '—'}</div></div>
              <div><span className="text-slate-500">{ar ? 'آخر نشاط مسجل' : 'Latest recorded activity'}</span><div className="mt-1 font-semibold">{fmtDate(selected.latestCreatedAt, locale)}</div></div>
            </div>
            {selected.latestTransactionHash && (
              <a href={`https://api.mainnet.minepi.com/transactions/${encodeURIComponent(selected.latestTransactionHash)}`} target="_blank" rel="noopener noreferrer" className="mt-3 inline-flex items-center gap-2 text-xs font-semibold text-cyan-200 underline underline-offset-4">
                {ar ? 'فتح آخر معاملة في Pi Horizon' : 'Open latest transaction in Pi Horizon'} <ExternalLink className="h-3 w-3" />
              </a>
            )}
          </div>
        ) : (
          <p className="text-xs text-slate-400">{ar ? 'اختر أحد الروابط المتحركة لعرض تفاصيل التحويلات المجمعة عليه.' : 'Select one of the moving links to inspect the payments aggregated on that route.'}</p>
        )}
        <div className="flex flex-wrap items-center gap-3 text-[10px]">
          <span className="inline-flex items-center gap-1.5 text-amber-200"><span className="h-1.5 w-5 rounded-full bg-amber-300" />{ar ? 'ذهبي: إيصال تطبيق مكتمل ومطابق' : 'Gold: completed, matched app receipt'}</span>
          <span className="inline-flex items-center gap-1.5 text-cyan-200"><span className="h-1.5 w-5 rounded-full bg-cyan-300" />{ar ? 'سماوي/بنفسجي: نشاط Pi عام غير منسوب' : 'Cyan/violet: un-attributed public Pi activity'}</span>
        </div>
        <div className="rounded-lg border border-amber-300/15 bg-amber-300/[0.035] p-3 text-[10px] leading-5 text-slate-400">
          {ar
            ? 'لا يظهر الخيط الذهبي إلا عند تطابق إيصال Pi مكتمل من الخادم مع هاش معاملة ناجحة، وتوقيع مفهرس، ودفع Pi أصلي إلى عنوان الاستلام المحدد وبالمبلغ نفسه. بصمة المذكرة SHA-256 مساعدة عند وجود مذكرة؛ لا نخزن نص المذكرة أو التواقيع الخام. بصمات التواقيع: ' + fmt(signatureFingerprintCount, locale) + ' · بصمات المذكرات: ' + fmt(memoFingerprintCount, locale) + '.'
            : 'Gold is shown only when a server-completed Pi receipt matches a successful transaction hash, indexed signature fingerprint, native Pi payment, exact receiving address and exact amount. The SHA-256 memo fingerprint is supplementary when a memo exists; raw memos and signatures are never stored. Signature fingerprints: ' + fmt(signatureFingerprintCount, locale) + ' · memo fingerprints: ' + fmt(memoFingerprintCount, locale) + '.'}
        </div>
        <div className="flex flex-wrap items-center justify-between gap-2 text-[10px] text-slate-500">
          <span>{coverage}</span>
          <span className="inline-flex items-center gap-1"><RefreshCw className="h-3 w-3" /> {fmtDate(fetchedAtUtc ?? null, locale)}</span>
        </div>
        {network.unlinkedPaymentOperations > 0 && (
          <p className="text-[10px] text-slate-500">
            {ar ? 'عمليات دفع لم تتوفر لها نقطتا إرسال واستقبال في السجلات:' : 'Payment operations without both recorded endpoints:'} {fmt(network.unlinkedPaymentOperations, locale)}
          </p>
        )}
      </div>
    </section>
  );
}
