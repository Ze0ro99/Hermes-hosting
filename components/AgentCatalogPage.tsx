'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import type { ChangeEvent } from 'react';
import Link from 'next/link';
import { initializePiSdk } from '@/lib/pi-sdk-client';
import { createCatalogBundle, parseCatalogBundle } from '@/lib/catalog-bundle.mjs';

type CatalogItem = {
  id: string | null; catalog_key: string; catalog_kind: string; ordinal: number; category: string;
  title: string; description: string; use_cases: string[]; estimated_compute_units: number;
  compute_tier: string; pricing_status: string; price_pfos: string | null;
  testnet_enabled: boolean; mainnet_enabled: boolean;
};
const KIND_LABELS: Record<string, string> = {
  all: 'All types', smart_contract_agent: 'Smart contract agents',
  smart_contract: 'Soroban contract drafts', ai_agent: 'Defensive AI agents',
};

export default function AgentCatalogPage() {
  const [kind, setKind] = useState('all');
  const [query, setQuery] = useState('');
  const [items, setItems] = useState<CatalogItem[]>([]);
  const offsetRef = useRef(0);
  const [searchQuery, setSearchQuery] = useState('');
  const [total, setTotal] = useState<number | null>(null);
  const [hasMore, setHasMore] = useState(false);
  const [loading, setLoading] = useState(false);
  const [workingId, setWorkingId] = useState<string | null>(null);
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');
  const [readOnlyPreview, setReadOnlyPreview] = useState(false);
  const catalogBundleInputRef = useRef<HTMLInputElement>(null);

  const load = useCallback(async (reset = false) => {
    setLoading(true); setError(''); setNotice('');
    const nextOffset = reset ? 0 : offsetRef.current;
    try {
      const params = new URLSearchParams({ limit: '24', offset: String(nextOffset) });
      if (kind !== 'all') params.set('kind', kind);
      if (searchQuery) params.set('q', searchQuery);
      const response = await fetch('/api/agent-catalog?' + params, { cache: 'no-store' });
      const data = await response.json();
      if (!response.ok || !data.ok) throw new Error(data.error || 'Catalogue unavailable');
      setItems(current => reset ? data.items : [...current, ...data.items]);
      setReadOnlyPreview(data.writeAvailable === false || data.source === 'local_seed_preview');
      setNotice(data.source === 'local_seed_preview' ? (data.message || 'Read-only catalogue preview. Saving and importing are temporarily unavailable.') : '');
      setTotal(data.total);
      setHasMore(data.hasMore === true);
      offsetRef.current = nextOffset + data.items.length;
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Catalogue unavailable. Please try again.');
    } finally { setLoading(false); }
  }, [kind, searchQuery]);

  useEffect(() => { queueMicrotask(() => { void load(true); }); }, [load]);

  function handleSearch() {
    const nextQuery = query.trim();
    if (nextQuery === searchQuery) {
      void load(true);
    } else {
      setSearchQuery(nextQuery);
    }
  }

  async function installCatalogDraft(catalogTemplateId: string, catalogKey: string, catalogKind: string, instanceName: string) {
    if (!window.Pi) throw new Error('Open this catalogue in Pi Browser and sign in to install a private draft.');
    await initializePiSdk();
    const auth = await window.Pi.authenticate(['username'], () => {});
    if (!auth?.accessToken) throw new Error('Pi authentication did not return a session token.');
    const base = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
    const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY?.trim();
    if (!base || !key) throw new Error('The secure workbench endpoint is not configured.');
    const response = await fetch(base.replace(/\/$/, '') + '/functions/v1/agent-workbench', {
      method: 'POST',
      headers: { apikey: key, Authorization: 'Bearer ' + auth.accessToken, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        action: 'catalog_install_draft',
        catalogTemplateId,
        catalogKey,
        catalogKind,
        requestId: window.crypto.randomUUID(),
        instanceName: instanceName.slice(0, 80),
      }),
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok || !data.ok) throw new Error(data.error || 'Draft could not be saved.');
    return data;
  }

  async function saveDraft(item: CatalogItem) {
    if (readOnlyPreview || !item.id) {
      setError('Saving is temporarily unavailable in read-only catalogue preview.');
      return;
    }
    setWorkingId(item.id); setError(''); setNotice('');
    try {
      await installCatalogDraft(item.id, item.catalog_key, item.catalog_kind, item.title);
      setNotice('Saved to your Pi UID private workspace. It is a draft only; no PFO or Pi was charged, and no agent/contract ran.');
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Draft save failed');
    } finally { setWorkingId(null); }
  }

  function exportBundle(item: CatalogItem) {
    if (readOnlyPreview || !item.id) {
      setError('Exporting a verified catalogue reference is temporarily unavailable in read-only preview.');
      return;
    }
    try {
      const bundle = createCatalogBundle(item);
      const blob = new Blob([JSON.stringify(bundle, null, 2)], { type: 'application/json;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement('a');
      const safeName = item.catalog_key.toLowerCase().replace(/[^a-z0-9._-]+/g, '-');
      anchor.href = url;
      anchor.download = `foresight-blueprint-${safeName}.json`;
      anchor.rel = 'noopener';
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 1500);
      setError('');
      setNotice('Draft-only blueprint reference exported. It does not contain executable source code.');
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Blueprint export failed');
    }
  }

  async function importBundle(event: ChangeEvent<HTMLInputElement>) {
    const input = event.currentTarget;
    const file = input.files?.[0];
    if (!file) return;
    setWorkingId('import'); setError(''); setNotice('');
    try {
      if (file.size > 64 * 1024) throw new Error('Catalogue bundles must be 64 KB or smaller.');
      const bundle = parseCatalogBundle(await file.text());
      await installCatalogDraft(
        bundle.catalogTemplateId,
        bundle.catalogKey,
        bundle.catalogKind,
        bundle.title,
      );
      setNotice('Blueprint reference imported into your Pi UID private workspace as a draft. The server verified the catalogue ID, key and kind; no contract or agent was executed or deployed.');
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Blueprint import failed');
    } finally {
      setWorkingId(null);
      input.value = '';
    }
  }

  return (
    <main className="mx-auto min-h-screen max-w-7xl space-y-8 px-4 py-10 text-white sm:px-6">
      <header className="space-y-3">
        <Link href="/" className="text-sm text-violet-300 hover:text-violet-200">← Foresight Paths</Link>
        <p className="text-xs font-semibold uppercase tracking-[0.24em] text-violet-300">Blueprint library · 30,000 draft items</p>
        <h1 className="text-3xl font-semibold sm:text-4xl">Agent & Contract Catalogue</h1>
        <p className="max-w-3xl text-sm leading-6 text-slate-300">Explore reusable smart-contract agent plans, Soroban contract scaffolds, and defensive AI-agent blueprints. When the live catalogue is available, save any item as a Pi UID-bound private draft. No network execution, deployment, signing, Pi transfer, or PFO charge is enabled.</p>
      </header>
      {!readOnlyPreview && <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-white/10 bg-[#11111b] p-3">
        <div>
          <p className="text-xs font-semibold text-white">Import a Foresight blueprint reference</p>
          <p className="mt-1 text-[10px] text-slate-400">Only catalog references from this Mainnet catalogue are accepted. Imported content remains a draft.</p>
        </div>
        <input ref={catalogBundleInputRef} type="file" accept=".json,application/json" className="sr-only" aria-label="Import blueprint JSON" onChange={(event) => void importBundle(event)} />
        <button type="button" onClick={() => catalogBundleInputRef.current?.click()} disabled={workingId !== null || readOnlyPreview} className="rounded-lg border border-violet-400/40 px-4 py-2 text-xs font-semibold text-violet-200 disabled:opacity-40">{workingId === 'import' ? 'Importing…' : 'Import JSON reference'}</button>
      </div>}
      <div className="flex flex-col gap-3 rounded-2xl border border-white/10 bg-[#11111b] p-4 sm:flex-row">
        <label className="flex-1 space-y-1 text-xs text-slate-400">
          Search blueprint
          <input value={query} onChange={e => setQuery(e.target.value)} onKeyDown={e => { if(e.key === 'Enter') handleSearch(); }} placeholder="Search monitoring, risk, governance…" className="w-full rounded-lg border border-white/10 bg-black/20 px-3 py-2 text-sm text-white" />
        </label>
        <label className="space-y-1 text-xs text-slate-400">
          Blueprint type
          <select value={kind} onChange={e => setKind(e.target.value)} className="block rounded-lg border border-white/10 bg-[#11111b] px-3 py-2 text-sm text-white">
            {Object.entries(KIND_LABELS).map(([value,label]) => <option key={value} value={value}>{label}</option>)}
          </select>
        </label>
        <button onClick={handleSearch} disabled={loading} className="self-end rounded-lg bg-violet-600 px-4 py-2 text-sm font-semibold disabled:opacity-50">{loading ? 'Loading…' : 'Search'}</button>
      </div>
      {notice && <p role="status" className="rounded-xl border border-emerald-500/20 bg-emerald-950/30 p-3 text-sm text-emerald-200">{notice}</p>}
      {error && <div role="alert" className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-rose-500/20 bg-rose-950/30 p-3 text-sm text-rose-200"><span>{error}</span><button type="button" onClick={() => void load(true)} disabled={loading} className="rounded-lg border border-rose-300/30 px-3 py-2 text-xs font-semibold hover:bg-rose-900/30 disabled:opacity-50">{loading ? 'Retrying…' : 'Try again'}</button></div>}
      <p className="text-xs text-slate-400">{readOnlyPreview ? 'Generated blueprint preview (read-only)' : total === null ? 'Filtered blueprint results' : total.toLocaleString() + (kind === 'all' ? ' blueprint draft capacity' : ' blueprint draft capacity for this type')} · showing {items.length}</p>
      <section className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {items.map(item => (
          <article key={item.id || item.catalog_key} className="flex flex-col gap-4 rounded-2xl border border-white/10 bg-[#11111b] p-5">
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded-full bg-violet-950/70 px-2 py-1 text-[10px] text-violet-200">{KIND_LABELS[item.catalog_kind] || item.catalog_kind}</span>
              <span className="rounded-full border border-white/10 px-2 py-1 text-[10px] text-slate-400">{item.category.replaceAll('_',' ')}</span>
              <span className="ml-auto text-[10px] text-slate-500">{item.compute_tier} · {item.estimated_compute_units} CU</span>
            </div>
            <h2 className="text-lg font-semibold">{item.title}</h2>
            <p className="text-sm leading-6 text-slate-300">{item.description}</p>
            <ul className="list-disc space-y-1 pl-5 text-xs leading-5 text-slate-400">{item.use_cases.slice(0,3).map(use => <li key={use}>{use}</li>)}</ul>
            <div className="mt-auto space-y-2">
              <p className="text-xs text-amber-300">Price awaiting owner approval · draft only</p>
              <p className="text-[10px] text-slate-500">Testnet disabled · Mainnet disabled</p>
              {!readOnlyPreview && <div className="grid grid-cols-2 gap-2">
                <button onClick={() => void saveDraft(item)} disabled={workingId !== null} className="rounded-lg border border-violet-400/40 px-3 py-2 text-xs font-semibold text-violet-200 hover:bg-violet-950/30 disabled:opacity-40">
                  {workingId === item.id ? 'Saving…' : 'Save draft with Pi'}
                </button>
                <button onClick={() => exportBundle(item)} disabled={workingId !== null} className="rounded-lg border border-white/15 px-3 py-2 text-xs font-semibold text-slate-200 hover:bg-white/5 disabled:opacity-40">
                  Export JSON reference
                </button>
              </div>}
              {readOnlyPreview && <p className="rounded-lg border border-amber-300/20 bg-amber-300/[0.06] p-3 text-xs leading-5 text-amber-100/80">Read-only preview. Saving and verified reference export resume when the live catalogue service is available.</p>}
            </div>
          </article>
        ))}
      </section>
      <div className="flex justify-center">
        <button onClick={() => void load(false)} disabled={loading || items.length === 0 || !hasMore} className="rounded-lg border border-white/15 px-5 py-3 text-sm text-slate-200 disabled:opacity-40">{loading ? 'Loading…' : 'Load more drafts'}</button>
      </div>
      <p className="text-xs leading-5 text-slate-500">These are reusable generated blueprints, not a deployed fleet of 30,000 independent live processes. Contract drafts require independent security review and tests before any Testnet/Mainnet approval.</p>
    </main>
  );
}
