'use client';

import { useMemo } from 'react';
import Link from 'next/link';
import {
  Background,
  Controls,
  MiniMap,
  ReactFlow,
  type Edge,
  type Node,
} from '@xyflow/react';
import '@xyflow/react/dist/style.css';

type ActivityRow = Record<string, unknown>;

function short(value: unknown) {
  return typeof value === 'string' && value.length > 12
    ? value.slice(0, 6) + '…' + value.slice(-5)
    : 'Unknown account';
}

function amount(value: unknown) {
  if (value === null || value === undefined) return 'Amount unavailable';
  const n = Number(value);
  return Number.isFinite(n) ? n.toLocaleString(undefined, { maximumFractionDigits: 4 }) + ' π' : String(value);
}

export default function PiNeuralNetwork({ recent, locale }: { recent: ActivityRow[]; locale: string }) {
  const ar = locale === 'ar';
  const graph = useMemo(() => {
    const nodes: Node[] = [
      {
        id: 'pi-mainnet',
        position: { x: 20, y: 180 },
        data: { label: ar ? 'شبكة Pi Mainnet' : 'Pi Mainnet' },
        style: { background: '#102b42', color: '#e0f2fe', border: '1px solid #38bdf8', borderRadius: 14, padding: 14, width: 180, fontWeight: 700 },
      },
      {
        id: 'horizon-indexer',
        position: { x: 280, y: 180 },
        data: { label: ar ? 'فهرس Horizon · بيانات عامة' : 'Horizon indexer · public data' },
        style: { background: '#142b26', color: '#d1fae5', border: '1px solid #34d399', borderRadius: 14, padding: 14, width: 205, fontWeight: 600 },
      },
      {
        id: 'agent-workbench',
        position: { x: 590, y: 30 },
        data: { label: ar ? 'مركز الوكلاء · محاكاة للقراءة فقط' : 'Agent workbench · read-only simulation' },
        style: { background: '#302414', color: '#fef3c7', border: '1px solid #fbbf24', borderRadius: 14, padding: 14, width: 230, fontWeight: 600 },
      },
    ];
    const edges: Edge[] = [
      { id: 'pi-indexer', source: 'pi-mainnet', target: 'horizon-indexer', animated: true, label: ar ? 'دفاتر عامة' : 'public ledgers', style: { stroke: '#38bdf8', strokeWidth: 2 } },
      { id: 'indexer-agent', source: 'horizon-indexer', target: 'agent-workbench', animated: true, label: ar ? 'بيانات للتحليل' : 'analysis input', style: { stroke: '#fbbf24' } },
    ];
    const rows = recent.slice(0, 12);
    rows.forEach((row, index) => {
      const source = typeof row.from_account === 'string' ? row.from_account : typeof row.source_account === 'string' ? row.source_account : null;
      const target = typeof row.to_account === 'string' ? row.to_account : null;
      const txId = typeof row.transaction_hash === 'string' ? row.transaction_hash : String(row.id ?? index);
      const txNodeId = 'tx-' + txId;
      const y = 340 + index * 105;
      nodes.push({
        id: txNodeId,
        position: { x: 280 + (index % 2) * 35, y },
        data: { label: (String(row.operation_type ?? 'operation') + ' · ' + amount(row.amount) + ' · L' + String(row.ledger_sequence ?? '—')) },
        style: { background: row.transaction_successful === false ? '#3b1d27' : '#17243a', color: '#e2e8f0', border: '1px solid ' + (row.transaction_successful === false ? '#fb7185' : '#818cf8'), borderRadius: 12, padding: 10, width: 220, fontSize: 11 },
      });
      edges.push({ id: 'idx-' + txNodeId, source: 'horizon-indexer', target: txNodeId, animated: true, style: { stroke: '#818cf8' } });
      if (source) {
        const id = 'src-' + source;
        if (!nodes.some((node) => node.id === id)) nodes.push({
          id, position: { x: 600, y: y - 25 },
          data: { label: (ar ? 'مرسل ' : 'From ') + short(source) },
          style: { background: '#1e293b', color: '#cbd5e1', border: '1px solid #64748b', borderRadius: 10, padding: 9, width: 160, fontSize: 11 },
        });
        edges.push({ id: id + '-' + txNodeId, source: id, target: txNodeId, style: { stroke: '#64748b' } });
      }
      if (target) {
        const id = 'dst-' + target;
        if (!nodes.some((node) => node.id === id)) nodes.push({
          id, position: { x: 900, y: y + 25 },
          data: { label: (ar ? 'مستلم ' : 'To ') + short(target) },
          style: { background: '#1e293b', color: '#cbd5e1', border: '1px solid #64748b', borderRadius: 10, padding: 9, width: 160, fontSize: 11 },
        });
        edges.push({ id: txNodeId + '-' + id, source: txNodeId, target: id, style: { stroke: '#64748b' } });
      }
    });
    return { nodes, edges, count: rows.length };
  }, [recent, ar]);

  return (
    <section className="mt-8 overflow-hidden rounded-2xl border border-cyan-300/20 bg-[#080f19]">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 px-4 py-4 sm:px-5">
        <div>
          <h2 className="font-semibold text-white">{ar ? 'الشبكة العصبية الديناميكية' : 'Dynamic neural network'}</h2>
          <p className="mt-1 text-xs text-slate-400">{ar ? 'العقد مستمدة من آخر العمليات المفهرسة؛ الحركة تمثيل بصري وليست بثاً لحظياً للمعاملة.' : 'Nodes use the latest indexed operations; animation is a visual representation, not transaction-level live streaming.'}</p>
        </div>
        <div className="flex items-center gap-3 text-xs text-slate-400">
          <span>{graph.count} {ar ? 'عمليات معروضة' : 'operations shown'}</span>
          <Link href="/portals/command-center" className="rounded-lg border border-amber-300/30 px-3 py-2 font-semibold text-amber-100 hover:bg-amber-300/10">{ar ? 'فتح مركز الوكلاء' : 'Open agent workbench'}</Link>
        </div>
      </div>
      <div className="h-[560px] w-full">
        <ReactFlow nodes={graph.nodes} edges={graph.edges} fitView fitViewOptions={{ padding: 0.2 }} minZoom={0.25} maxZoom={1.8} panOnDrag zoomOnScroll nodesDraggable nodesConnectable={false} elementsSelectable>
          <Background color="#334155" gap={24} />
          <MiniMap pannable zoomable nodeColor={(node) => node.id.startsWith('tx-') ? '#818cf8' : node.id === 'pi-mainnet' ? '#38bdf8' : '#34d399'} />
          <Controls />
        </ReactFlow>
      </div>
      <div className="border-t border-white/10 px-4 py-3 text-xs leading-5 text-slate-400 sm:px-5">
        {ar
          ? 'المؤشرات محلية وغير معايرة. بيانات الشبكة للقراءة فقط. تشغيل الوكلاء الحالي تحليل محاكاة ولا يرسل معاملات أو يوقّعها.'
          : 'Indicators are local and uncalibrated. Chain data is read-only. Current agent runs are analysis simulations and do not submit or sign transactions.'}
      </div>
    </section>
  );
}
