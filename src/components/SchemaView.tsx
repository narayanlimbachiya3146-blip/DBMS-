import { useState } from 'react';
import { Check, Copy, Database, KeyRound } from 'lucide-react';
import type { SchemaInfo } from '../types/dbms';

interface SchemaViewProps {
  schema: SchemaInfo | null;
  loading: boolean;
  error: string | null;
  onRetry: () => void;
}

export function SchemaView({ schema, loading, error, onRetry }: SchemaViewProps) {
  const [copiedTable, setCopiedTable] = useState<string | null>(null);

  const handleCopyDdl = async (tableName: string, ddl: string) => {
    try {
      await navigator.clipboard.writeText(ddl);
      setCopiedTable(tableName);
      window.setTimeout(() => {
        setCopiedTable((prev) => (prev === tableName ? null : prev));
      }, 1500);
    } catch {
      // Ignore clipboard failure
    }
  };

  if (loading) {
    return (
      <div className="space-y-4">
        <div className="h-24 animate-pulse rounded-xl border border-slate-200 bg-white" />
        <div className="h-64 animate-pulse rounded-xl border border-slate-200 bg-white" />
      </div>
    );
  }

  if (error || !schema) {
    return (
      <div className="rounded-xl border border-red-200 bg-white p-6">
        <p className="text-sm font-medium text-red-700">{error ?? 'Unable to load database schema.'}</p>
        <button
          type="button"
          onClick={onRetry}
          className="mt-3 rounded-lg border border-slate-300 bg-white px-3.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
        >
          Retry
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 divide-y divide-slate-200 rounded-xl border border-slate-200 bg-white sm:grid-cols-3 sm:divide-x sm:divide-y-0">
        <div className="p-4">
          <p className="text-xs font-medium text-slate-500">Database Engine</p>
          <p className="mt-1 flex items-center gap-2 text-base font-semibold text-slate-900">
            <Database className="h-4 w-4 text-blue-600" />
            <span>{schema.engine}</span>
          </p>
        </div>
        <div className="p-4">
          <p className="text-xs font-medium text-slate-500">Storage Path</p>
          <p className="mt-1 font-mono text-sm text-slate-800">{schema.databaseFile}</p>
        </div>
        <div className="p-4">
          <p className="text-xs font-medium text-slate-500">Stored Row Counts</p>
          <p className="mt-1 font-mono text-sm text-slate-800 tabular-nums">
            {schema.rowCounts.students} students · {schema.rowCounts.query_logs} logs ·{' '}
            {schema.rowCounts.group_members} members
          </p>
        </div>
      </div>

      {schema.tables.map((table) => (
        <div key={table.name} className="overflow-hidden rounded-xl border border-slate-200 bg-white">
          <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 px-5 py-4">
            <div>
              <h2 className="font-mono text-base font-semibold text-slate-900">{table.name}</h2>
              <p className="mt-0.5 text-xs text-slate-500">{table.description}</p>
            </div>
            <button
              type="button"
              onClick={() => handleCopyDdl(table.name, table.ddl)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 whitespace-nowrap shrink-0"
            >
              {copiedTable === table.name ? (
                <>
                  <Check className="h-3.5 w-3.5 text-emerald-600" />
                  <span className="text-emerald-700">DDL Copied</span>
                </>
              ) : (
                <>
                  <Copy className="h-3.5 w-3.5" />
                  <span>Copy CREATE TABLE</span>
                </>
              )}
            </button>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-xs font-medium text-slate-500">
                  <th className="px-5 py-2.5">Column</th>
                  <th className="px-5 py-2.5">Data Type</th>
                  <th className="px-5 py-2.5">Constraints</th>
                  <th className="px-5 py-2.5">Default</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {table.columns.map((col) => {
                  const constraints: string[] = [];
                  if (col.pk === 1) constraints.push('PRIMARY KEY');
                  if (col.notnull === 1) constraints.push('NOT NULL');
                  return (
                    <tr key={col.cid} className="hover:bg-slate-50/60">
                      <td className="px-5 py-2.5 font-mono text-xs font-medium text-slate-900">
                        <span className="inline-flex items-center gap-1.5">
                          {col.pk === 1 && <KeyRound className="h-3.5 w-3.5 text-amber-600" />}
                          <span>{col.name}</span>
                        </span>
                      </td>
                      <td className="px-5 py-2.5 font-mono text-xs text-blue-700">{col.type}</td>
                      <td className="px-5 py-2.5 font-mono text-xs text-slate-600">
                        {constraints.length > 0 ? constraints.join(' · ') : 'NULLABLE'}
                      </td>
                      <td className="px-5 py-2.5 font-mono text-xs text-slate-500">
                        {col.dflt_value ?? '—'}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          <div className="border-t border-slate-200 bg-slate-50/70 px-5 py-4">
            <p className="text-xs font-medium text-slate-600">SQLite Table Definition (DDL)</p>
            <pre className="mt-2 overflow-x-auto rounded-lg border border-slate-200 bg-white p-3.5 font-mono text-xs leading-relaxed text-slate-800">
              {table.ddl}
            </pre>
          </div>
        </div>
      ))}
    </div>
  );
}
