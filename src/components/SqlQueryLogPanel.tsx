import { useState } from 'react';
import { Check, Copy, Trash2 } from 'lucide-react';
import type { QueryLogEntry, SqlOperation } from '../types/dbms';

interface SqlQueryLogPanelProps {
  logs: QueryLogEntry[];
  operationFilter: 'ALL' | SqlOperation;
  onFilterChange: (op: 'ALL' | SqlOperation) => void;
  onClearLogs: () => Promise<void>;
  compact?: boolean;
}

const OP_STYLES: Record<SqlOperation, string> = {
  SELECT: 'text-blue-700 bg-blue-50 border-blue-200',
  INSERT: 'text-emerald-700 bg-emerald-50 border-emerald-200',
  UPDATE: 'text-amber-700 bg-amber-50 border-amber-200',
  DELETE: 'text-red-700 bg-red-50 border-red-200',
};

function formatTime(isoOrSqlite: string): string {
  const normalized = isoOrSqlite.includes('T') ? isoOrSqlite : isoOrSqlite.replace(' ', 'T') + 'Z';
  const date = new Date(normalized);
  if (Number.isNaN(date.getTime())) return isoOrSqlite;
  return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
}

function formatParams(raw: string): string {
  try {
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed) || parsed.length === 0) return 'none';
    return parsed.map((item) => JSON.stringify(item)).join(', ');
  } catch {
    return raw;
  }
}

export function SqlQueryLogPanel({
  logs,
  operationFilter,
  onFilterChange,
  onClearLogs,
  compact = false,
}: SqlQueryLogPanelProps) {
  const [copiedId, setCopiedId] = useState<number | null>(null);
  const [clearing, setClearing] = useState(false);

  const visibleLogs =
    operationFilter === 'ALL' ? logs : logs.filter((entry) => entry.operation === operationFilter);

  const handleCopy = async (entry: QueryLogEntry) => {
    const text = `${entry.sql_statement};\n-- Params: ${formatParams(entry.parameters)}`;
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(entry.id);
      window.setTimeout(() => {
        setCopiedId((prev) => (prev === entry.id ? null : prev));
      }, 1500);
    } catch {
      // Clipboard fallback ignored safely
    }
  };

  const handleClear = async () => {
    setClearing(true);
    try {
      await onClearLogs();
    } finally {
      setClearing(false);
    }
  };

  const filters: Array<'ALL' | SqlOperation> = ['ALL', 'INSERT', 'SELECT', 'UPDATE', 'DELETE'];

  return (
    <section
      aria-label="Live SQL Query Log"
      className="flex h-full flex-col rounded-xl border border-slate-200 bg-white"
    >
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-4 py-3">
        <div>
          <h2 className="text-sm font-semibold text-slate-900">Live SQL Query Log</h2>
          <p className="text-xs text-slate-500">
            Real executed SQLite statements · {visibleLogs.length} {visibleLogs.length === 1 ? 'entry' : 'entries'}
          </p>
        </div>
        <button
          type="button"
          onClick={handleClear}
          disabled={clearing || logs.length === 0}
          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-600 transition-colors hover:bg-slate-50 hover:text-slate-900 disabled:opacity-45 whitespace-nowrap shrink-0"
        >
          <Trash2 className="h-3.5 w-3.5" />
          <span>Clear</span>
        </button>
      </div>

      <div className="border-b border-slate-200 bg-slate-50/70 px-4 py-2">
        <div className="flex flex-wrap items-center gap-1 rounded-lg bg-slate-200/60 p-1">
          {filters.map((op) => {
            const active = operationFilter === op;
            return (
              <button
                key={op}
                type="button"
                onClick={() => onFilterChange(op)}
                className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                  active
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {op === 'ALL' ? 'All' : op}
              </button>
            );
          })}
        </div>
      </div>

      <div className={`flex-1 divide-y divide-slate-200 overflow-y-auto ${compact ? 'max-h-[600px]' : ''}`}>
        {visibleLogs.length === 0 ? (
          <div className="flex flex-col items-center justify-center px-6 py-12 text-center">
            <p className="text-sm font-medium text-slate-700">No SQL queries recorded yet</p>
            <p className="mt-1 max-w-xs text-xs text-slate-500">
              Create, filter, edit, or delete a student record to inspect the live SQL query stream.
            </p>
          </div>
        ) : (
          visibleLogs.map((entry) => {
            const isCopied = copiedId === entry.id;
            return (
              <div key={entry.id} className="px-4 py-3 transition-colors hover:bg-slate-50/70">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className={`inline-block rounded border px-1.5 py-0.5 font-mono text-[11px] font-semibold ${
                        OP_STYLES[entry.operation]
                      }`}
                    >
                      {entry.operation}
                    </span>
                    <span className="text-xs font-medium text-slate-800">{entry.summary}</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleCopy(entry)}
                    className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs font-medium text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-900 whitespace-nowrap shrink-0"
                    title="Copy SQL query"
                  >
                    {isCopied ? (
                      <>
                        <Check className="h-3.5 w-3.5 text-emerald-600" />
                        <span className="text-emerald-700">Copied</span>
                      </>
                    ) : (
                      <>
                        <Copy className="h-3.5 w-3.5" />
                        <span>Copy</span>
                      </>
                    )}
                  </button>
                </div>

                <pre className="mt-2 overflow-x-auto rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 font-mono text-xs leading-relaxed text-slate-800 whitespace-pre-wrap break-words">
                  {entry.sql_statement};
                </pre>

                <div className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-500 tabular-nums">
                  <span className="font-mono text-[11px] text-slate-600">
                    Params: {formatParams(entry.parameters)}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>
                    {entry.rows_affected} {entry.rows_affected === 1 ? 'row' : 'rows'}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>{entry.duration_ms.toFixed(2)} ms</span>
                  <span aria-hidden="true">·</span>
                  <span>{formatTime(entry.executed_at)}</span>
                </div>
              </div>
            );
          })
        )}
      </div>
    </section>
  );
}
