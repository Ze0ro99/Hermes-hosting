'use client';

import { useMemo, useRef, useState } from 'react';
import { Download, FileJson, FolderOpen, ShieldCheck, Workflow } from 'lucide-react';

type CanvasNode = {
  id: string;
  type: 'text' | 'file' | 'link' | 'group';
  x: number;
  y: number;
  width: number;
  height: number;
  text?: string;
  file?: string;
  url?: string;
  label?: string;
  color?: string;
};
type CanvasEdge = {
  id: string;
  fromNode: string;
  toNode: string;
  fromSide?: 'top' | 'right' | 'bottom' | 'left';
  toSide?: 'top' | 'right' | 'bottom' | 'left';
  label?: string;
};
type CanvasDoc = { nodes: CanvasNode[]; edges: CanvasEdge[] };

const SAMPLE: CanvasDoc = {
  nodes: [
    { id: 'evidence', type: 'text', x: 40, y: 50, width: 250, height: 130, text: '# Evidence\n\nObserved event and source context.', color: '3' },
    { id: 'source', type: 'link', x: 350, y: 50, width: 250, height: 110, url: 'https://example.org/source', label: 'Open source record' },
    { id: 'analysis', type: 'text', x: 350, y: 230, width: 250, height: 130, text: '# Analysis draft\n\nSeparate facts, inference and uncertainty.' },
  ],
  edges: [
    { id: 'e1', fromNode: 'evidence', toNode: 'source', label: 'cited by' },
    { id: 'e2', fromNode: 'evidence', toNode: 'analysis', label: 'informs' },
  ],
};

function validateCanvas(value: unknown): { document?: CanvasDoc; errors: string[] } {
  const errors: string[] = [];
  if (!value || typeof value !== 'object' || Array.isArray(value)) return { errors: ['Canvas root must be a JSON object.'] };
  const root = value as Record<string, unknown>;
  if (!Array.isArray(root.nodes) || !Array.isArray(root.edges)) return { errors: ['Canvas must contain nodes[] and edges[].'] };
  if (root.nodes.length > 500 || root.edges.length > 1000) errors.push('Canvas exceeds the local safety limits (500 nodes / 1,000 edges).');
  const ids = new Set<string>();
  const nodes: CanvasNode[] = [];
  for (const [i, item] of root.nodes.entries()) {
    if (!item || typeof item !== 'object' || Array.isArray(item)) { errors.push(`nodes[${i}] must be an object.`); continue; }
    const n = item as Record<string, unknown>;
    if (typeof n.id !== 'string' || !n.id.trim() || ids.has(n.id)) { errors.push(`nodes[${i}] has a missing or duplicate id.`); continue; }
    ids.add(n.id);
    if (!['text', 'file', 'link', 'group'].includes(String(n.type))) errors.push(`Node ${n.id} has an unsupported type.`);
    for (const key of ['x', 'y', 'width', 'height']) if (!Number.isInteger(n[key])) errors.push(`Node ${n.id}: ${key} must be an integer.`);
    if (Number(n.width) < 1 || Number(n.height) < 1 || Number(n.width) > 10000 || Number(n.height) > 10000) errors.push(`Node ${n.id} has unsafe dimensions.`);
    if (n.type === 'link') {
      try { const u = new URL(String(n.url)); if (!['https:', 'http:'].includes(u.protocol) || u.username || u.password) errors.push(`Node ${n.id} has an unsafe link URL.`); }
      catch { errors.push(`Node ${n.id} has an invalid link URL.`); }
    }
    if (n.type === 'file' && (typeof n.file !== 'string' || n.file.startsWith('/') || n.file.includes('..') || n.file.includes('\\'))) errors.push(`Node ${n.id} has an unsafe relative vault path.`);
    nodes.push(n as unknown as CanvasNode);
  }
  const edgeIds = new Set<string>();
  const edges: CanvasEdge[] = [];
  for (const [i, item] of root.edges.entries()) {
    if (!item || typeof item !== 'object' || Array.isArray(item)) { errors.push(`edges[${i}] must be an object.`); continue; }
    const e = item as Record<string, unknown>;
    if (typeof e.id !== 'string' || !e.id.trim() || edgeIds.has(e.id)) errors.push(`edges[${i}] has a missing or duplicate id.`);
    if (!ids.has(String(e.fromNode)) || !ids.has(String(e.toNode))) errors.push(`Edge ${String(e.id)} refers to a missing node.`);
    edgeIds.add(String(e.id));
    edges.push(e as unknown as CanvasEdge);
  }
  return errors.length ? { errors } : { document: { nodes, edges }, errors };
}

export default function ObsidianCanvasWorkbench() {
  const [doc, setDoc] = useState<CanvasDoc>(SAMPLE);
  const [status, setStatus] = useState('Sample loaded. Everything stays in this browser tab.');
  const [fileName, setFileName] = useState('foresight-sample.canvas');
  const fileRef = useRef<HTMLInputElement>(null);
  const nodeById = useMemo(() => new Map(doc.nodes.map((n) => [n.id, n])), [doc]);

  async function importFile(file?: File) {
    if (!file) return;
    if (!file.name.endsWith('.canvas') && !file.name.endsWith('.json')) {
      setStatus('Choose a .canvas or JSON file. No upload was made.'); return;
    }
    if (file.size > 1024 * 1024) { setStatus('File exceeds the 1 MiB local preview limit.'); return; }
    try {
      const parsed: unknown = JSON.parse(await file.text());
      const result = validateCanvas(parsed);
      if (!result.document) { setStatus(`Validation failed: ${result.errors.slice(0, 4).join(' ')}`); return; }
      setDoc(result.document); setFileName(file.name.replace(/[^a-zA-Z0-9._-]/g, '_'));
      setStatus(`Validated ${result.document.nodes.length} nodes and ${result.document.edges.length} edges locally. Nothing was uploaded.`);
    } catch { setStatus('Could not parse JSON. Check the file and try again.'); }
  }

  function exportFile() {
    const result = validateCanvas(doc);
    if (!result.document) { setStatus(`Export blocked: ${result.errors.join(' ')}`); return; }
    const blob = new Blob([JSON.stringify(doc, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url; anchor.download = fileName.endsWith('.canvas') ? fileName : 'foresight.canvas';
    anchor.click(); URL.revokeObjectURL(url);
    setStatus('Validated Canvas exported locally.');
  }

  return (
    <main className="min-h-screen bg-[#080914] text-slate-100">
      <div className="mx-auto max-w-7xl px-4 py-8 sm:px-8">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <p className="mb-2 text-xs font-semibold uppercase tracking-[0.22em] text-violet-300">FORESIGHT · OBSIDIAN BRIDGE</p>
            <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">Local Canvas Workbench</h1>
            <p className="mt-3 max-w-2xl text-sm leading-6 text-slate-400">JSON Canvas 1.0 preview, safety validation and file round-trip. This is a local-first draft workspace—not an agent execution console.</p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button onClick={() => fileRef.current?.click()} className="inline-flex items-center gap-2 rounded-lg border border-violet-400/30 bg-violet-400/10 px-4 py-2 text-sm font-semibold hover:bg-violet-400/20"><FolderOpen size={16}/> Import Canvas</button>
            <button onClick={exportFile} className="inline-flex items-center gap-2 rounded-lg bg-violet-600 px-4 py-2 text-sm font-semibold hover:bg-violet-500"><Download size={16}/> Export .canvas</button>
            <input ref={fileRef} type="file" accept=".canvas,.json,application/json" className="hidden" onChange={(e) => importFile(e.target.files?.[0])}/>
          </div>
        </div>

        <div className="mt-6 grid gap-3 md:grid-cols-3">
          <div className="rounded-xl border border-slate-700/70 bg-slate-900/50 p-4"><FileJson className="mb-2 text-violet-300" size={19}/><div className="text-2xl font-bold tabular-nums">{doc.nodes.length}</div><div className="text-xs text-slate-400">Validated nodes</div></div>
          <div className="rounded-xl border border-slate-700/70 bg-slate-900/50 p-4"><Workflow className="mb-2 text-cyan-300" size={19}/><div className="text-2xl font-bold tabular-nums">{doc.edges.length}</div><div className="text-xs text-slate-400">Graph connections</div></div>
          <div className="rounded-xl border border-emerald-500/20 bg-emerald-500/[0.06] p-4"><ShieldCheck className="mb-2 text-emerald-300" size={19}/><div className="text-sm font-bold text-emerald-200">Local / no upload</div><div className="mt-1 text-xs text-slate-400">Files are parsed in your browser only</div></div>
        </div>

        <div role="status" aria-live="polite" className="mt-4 rounded-lg border border-slate-700 bg-slate-900/70 px-4 py-3 text-sm text-slate-300">{status}</div>

        <section className="mt-6 rounded-2xl border border-slate-700/70 bg-[#0D1020] p-4 sm:p-6">
          <div className="mb-4 flex items-center justify-between gap-3"><h2 className="text-lg font-semibold">Canvas graph preview</h2><span className="text-xs text-slate-500">Cards are schematic; original coordinates preserved on export</span></div>
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {doc.nodes.map((node) => (
              <article key={node.id} className="min-w-0 rounded-xl border border-violet-300/20 bg-[#13162A] p-4 shadow-sm">
                <div className="mb-2 flex items-center justify-between gap-2"><span className="truncate text-xs font-semibold uppercase tracking-wide text-violet-300">{node.type} · {node.id}</span><span className="text-[10px] text-slate-500">{node.width}×{node.height}</span></div>
                {node.type === 'link' ? <a className="break-all text-sm text-cyan-300 underline" href={node.url} target="_blank" rel="noopener noreferrer">{node.label || node.url}</a>
                  : node.type === 'file' ? <p className="break-all text-sm text-slate-200">{node.file}</p>
                  : <pre className="whitespace-pre-wrap break-words font-sans text-sm leading-6 text-slate-200">{node.text || node.label || '(empty node)'}</pre>}
                {node.color && <div className="mt-3 text-[10px] text-slate-500">Canvas color tag: {node.color}</div>}
              </article>
            ))}
          </div>
        </section>

        <section className="mt-6 rounded-2xl border border-slate-700/70 bg-slate-900/40 p-4 sm:p-6">
          <h2 className="mb-3 text-lg font-semibold">Connections</h2>
          {doc.edges.length ? <ul className="grid gap-2 sm:grid-cols-2">{doc.edges.map((edge) => <li key={edge.id} className="rounded-lg border border-slate-700/60 bg-slate-950/50 p-3 text-sm"><span className="text-violet-300">{nodeById.get(edge.fromNode)?.id || edge.fromNode}</span><span className="mx-2 text-slate-500">→</span><span className="text-cyan-300">{nodeById.get(edge.toNode)?.id || edge.toNode}</span>{edge.label && <span className="ml-2 text-xs text-slate-400">({edge.label})</span>}</li>)}</ul> : <p className="text-sm text-slate-400">No edges in this Canvas.</p>}
        </section>

        <footer className="mt-8 border-t border-slate-800 pt-4 text-xs leading-5 text-slate-500">Safety: imported notes, links and Canvas content are untrusted data. This preview does not execute code, invoke agents, sync a vault, or trigger Pi payments, rewards, contracts or compute settlement. Cloud sync and real vault integration require a separate reviewed phase.</footer>
      </div>
    </main>
  );
}
