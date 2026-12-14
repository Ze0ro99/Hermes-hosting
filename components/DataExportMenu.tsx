'use client';

import { useState } from 'react';
import { Download, FileJson, FileSpreadsheet } from 'lucide-react';
import { collectExportRows, toCsv } from '@/lib/data-export.mjs';

type ExportStatus = 'idle' | 'loading' | 'done' | 'partial' | 'error';

interface DataExportMenuProps {
  locale: string;
  snapshot: Record<string, unknown>;
}

type SourceResult = {
  status: 'ok' | 'partial' | 'unavailable';
  data?: unknown;
  error?: string;
};

async function readPublicSource(path: string): Promise<unknown> {
  const response = await fetch(path, {
    cache: 'no-store',
    signal: AbortSignal.timeout(18000),
  });

  const payload = await response.json().catch(() => null);
  if (!response.ok) {
    throw new Error(
      payload && typeof payload === 'object' && 'message' in payload
        ? String(payload.message)
        : 'HTTP ' + response.status,
    );
  }
  return payload;
}

function downloadFile(filename: string, content: string, type: string) {
  const blob = new Blob([content], { type });
  const objectUrl = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = objectUrl;
  anchor.download = filename;
  anchor.rel = 'noopener';
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  window.setTimeout(() => URL.revokeObjectURL(objectUrl), 1500);
}

function timestampForFilename(date: Date) {
  return date.toISOString().replace(/[:.]/g, '-').replace(/Z$/, 'Z');
}

export default function DataExportMenu({ locale, snapshot }: DataExportMenuProps) {
  const ar = locale === 'ar';
  const [open, setOpen] = useState(false);
  const [status, setStatus] = useState<ExportStatus>('idle');

  const exportData = async (format: 'json' | 'csv') => {
    setStatus('loading');
    try {
    const endpoints = [
      ['globalSense', '/api/global-sense'],
      ['news', '/api/news'],
      ['intelligence', '/api/intelligence/overview'],
    ] as const;

    const settled = await Promise.allSettled(
      endpoints.map(([, path]) => readPublicSource(path)),
    );

    const sources: Record<string, unknown> = {};
    const sourceStatus: Record<string, SourceResult> = {};

    settled.forEach((result, index) => {
      const [name] = endpoints[index];
      if (result.status === 'fulfilled') {
        sources[name] = result.value;
        const payloadStatus = result.value && typeof result.value === 'object' && 'status' in result.value
          ? String(result.value.status)
          : 'ok';
        const normalizedStatus = payloadStatus === 'partial'
          ? 'partial'
          : payloadStatus === 'unavailable'
            ? 'unavailable'
            : 'ok';
        sourceStatus[name] = {
          status: normalizedStatus,
          ...(normalizedStatus !== 'ok' && result.value && typeof result.value === 'object' && 'note' in result.value
            ? { error: String(result.value.note) }
            : {}),
        };
      } else {
        const message = result.reason instanceof Error
          ? result.reason.message
          : 'Source unavailable';
        sourceStatus[name] = { status: 'unavailable', error: message };
      }
    });

    const exportedAtUtc = new Date().toISOString();
    const bundle = {
      exportMetadata: {
        schemaVersion: '1.0',
        application: 'Foresight Paths Mainnet',
        exportedAtUtc,
        scope: 'current client workspace and public read-only API sources',
        sourceCoverage: sourceStatus,
        privacy: {
          note: 'This export does not query private authentication, subscription, payment, wallet, or ledger records.',
          localWorkspaceNote: 'User-added event content in the current browser workspace is included.',
        },
        evidenceNote: 'AI-generated analyses and scenario forecasts are exploratory outputs; they are not independently verified facts or guaranteed predictions.',
      },
      workspace: snapshot,
      sources,
      sourceStatus,
    };

    const partial = Object.values(sourceStatus).some(
      (source) => source.status !== 'ok',
    );

    const filename = 'foresight-paths-mainnet-' + timestampForFilename(new Date());

    if (format === 'json') {
      downloadFile(
        filename + '.json',
        JSON.stringify(bundle, null, 2),
        'application/json;charset=utf-8',
      );
    } else {
      const rows = collectExportRows(bundle);
      downloadFile(
        filename + '.csv',
        toCsv(rows),
        'text/csv;charset=utf-8',
      );
    }

    setStatus(partial ? 'partial' : 'done');
    setOpen(false);
    } catch {
      setStatus('error');
    }
  };

  const statusText = status === 'loading'
    ? (ar ? 'جارٍ جمع المصادر…' : 'Collecting sources…')
    : status === 'partial'
      ? (ar ? 'تم التصدير مع مصادر غير متاحة' : 'Exported with unavailable sources')
      : status === 'done'
        ? (ar ? 'اكتمل التصدير' : 'Export complete')
        : status === 'error'
          ? (ar ? 'تعذر إنشاء ملف التصدير' : 'Could not create export file')
          : '';

  return (
    <div className="relative shrink-0">
      <button
        type="button"
        onClick={() => setOpen((value) => !value)}
        aria-label={ar ? 'تصدير البيانات' : 'Export data'}
        aria-expanded={open}
        aria-haspopup="menu"
        disabled={status === 'loading'}
        className="inline-flex items-center gap-1 rounded-md border border-cyan-300/20 bg-[#0C0D16] px-2 py-1.5 text-[11px] font-semibold text-cyan-100 transition-colors hover:border-cyan-300/50 hover:bg-cyan-300/10 disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-300"
        title={ar ? 'تصدير مساحة العمل والمصادر العامة' : 'Export workspace and public sources'}
      >
        <Download className="h-3.5 w-3.5" aria-hidden="true" />
        <span className="hidden xl:inline">{ar ? 'تصدير' : 'Export'}</span>
      </button>

      {open && (
        <div
          role="menu"
          aria-label={ar ? 'خيارات تصدير البيانات' : 'Data export options'}
          dir={ar ? 'rtl' : 'ltr'}
          className="absolute end-0 top-full z-50 mt-2 w-64 rounded-lg border border-cyan-300/20 bg-[#0B101B] p-2 shadow-2xl"
        >
          <p className="px-2 pb-2 text-[11px] leading-relaxed text-white/60">
            {ar
              ? 'يشمل بيانات مساحة العمل والمصادر العامة المتاحة للقراءة فقط.'
              : 'Includes workspace data and available public read-only sources.'}
          </p>
          <button
            type="button"
            role="menuitem"
            onClick={() => void exportData('json')}
            className="flex w-full items-center gap-3 rounded-md px-2 py-2 text-start text-xs text-white hover:bg-white/10 focus-visible:outline-2 focus-visible:outline-cyan-300"
          >
            <FileJson className="h-4 w-4 shrink-0 text-cyan-200" aria-hidden="true" />
            <span>
              <span className="block font-semibold">JSON</span>
              <span className="mt-0.5 block text-[10px] text-white/50">
                {ar ? 'حزمة بيانات كاملة مع تفاصيل المصادر' : 'Full structured bundle with source details'}
              </span>
            </span>
          </button>
          <button
            type="button"
            role="menuitem"
            onClick={() => void exportData('csv')}
            className="flex w-full items-center gap-3 rounded-md px-2 py-2 text-start text-xs text-white hover:bg-white/10 focus-visible:outline-2 focus-visible:outline-cyan-300"
          >
            <FileSpreadsheet className="h-4 w-4 shrink-0 text-cyan-200" aria-hidden="true" />
            <span>
              <span className="block font-semibold">CSV</span>
              <span className="mt-0.5 block text-[10px] text-white/50">
                {ar ? 'صفوف موحدة للتحليل والجداول' : 'Normalized rows for spreadsheets and analysis'}
              </span>
            </span>
          </button>
          <p className="px-2 pt-2 text-[10px] leading-relaxed text-amber-100/70">
            {ar
              ? 'لا يتضمن سجلات المدفوعات أو المحافظ أو بيانات المصادقة الخاصة.'
              : 'Private payment, wallet and authentication records are excluded.'}
          </p>
        </div>
      )}

      {statusText && (
        <span
          role="status"
          className="absolute end-0 top-full z-50 mt-2 max-w-64 rounded-md border border-white/10 bg-[#0B101B] px-3 py-2 text-[10px] text-white/80 shadow-xl"
        >
          {statusText}
        </span>
      )}
    </div>
  );
}
