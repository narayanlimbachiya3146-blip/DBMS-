import { useEffect, useState } from 'react';
import { Download, Save, Users } from 'lucide-react';
import type { GroupMemberRecord, QueryLogEntry, RegistryStats, SchemaInfo } from '../types/dbms';

interface GroupReportViewProps {
  members: GroupMemberRecord[];
  stats: RegistryStats;
  logs: QueryLogEntry[];
  schema: SchemaInfo | null;
  onSaveMembers: (
    updated: Array<{ slot_number: number; member_name: string; roll_number: string; role: string }>
  ) => Promise<void>;
}

export function GroupReportView({
  members,
  stats,
  logs,
  schema,
  onSaveMembers,
}: GroupReportViewProps) {
  const [draft, setDraft] = useState<
    Array<{ slot_number: number; member_name: string; roll_number: string; role: string }>
  >([]);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setDraft(
      members.map((m) => ({
        slot_number: m.slot_number,
        member_name: m.member_name,
        roll_number: m.roll_number,
        role: m.role,
      }))
    );
  }, [members]);

  const updateMember = (
    slotNumber: number,
    field: 'member_name' | 'roll_number' | 'role',
    value: string
  ) => {
    setDraft((prev) =>
      prev.map((m) => (m.slot_number === slotNumber ? { ...m, [field]: value } : m))
    );
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    for (const m of draft) {
      if (!m.member_name.trim() || !m.roll_number.trim() || !m.role.trim()) {
        setError(`Please complete name, roll number, and role for Member ${m.slot_number}.`);
        return;
      }
    }
    setSaving(true);
    try {
      await onSaveMembers(
        draft.map((m) => ({
          slot_number: m.slot_number,
          member_name: m.member_name.trim(),
          roll_number: m.roll_number.trim(),
          role: m.role.trim(),
        }))
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save group roster.');
    } finally {
      setSaving(false);
    }
  };

  const handleDownloadReport = () => {
    const recentCrud = ['INSERT', 'SELECT', 'UPDATE', 'DELETE']
      .map((op) => {
        const match = logs.find((l) => l.operation === op);
        if (!match) return `### ${op}\nNo ${op} query recorded in the current log yet.\n`;
        return `### ${op}\n- Summary: ${match.summary}\n- SQL: \`${match.sql_statement}\`\n- Parameters: \`${match.parameters}\`\n- Rows Affected: ${match.rows_affected} (${match.duration_ms.toFixed(2)} ms)\n`;
      })
      .join('\n');

    const teamLines = draft
      .map((m) => `| ${m.slot_number} | ${m.member_name} | ${m.roll_number} | ${m.role} |`)
      .join('\n');

    const studentsDdl = schema?.tables.find((t) => t.name === 'students')?.ddl ?? '';

    const markdown = `# DBMS PPL Activity Report — CampusLedger Student Registry

## 1. Group Members (5 Students)

| Slot | Student Name | Roll Number | Contribution Role |
| :--- | :--- | :--- | :--- |
${teamLines}

## 2. Database Summary

- Engine: ${schema?.engine ?? 'SQLite 3'}
- Total Student Records: ${stats.totalStudents}
- Active Enrollments: ${stats.activeCount}
- Average GPA: ${stats.averageGpa.toFixed(2)}
- Distinct Departments: ${stats.departmentCount}

## 3. Relational Table Schema (DDL)

\`\`\`sql
${studentsDdl}
\`\`\`

## 4. Executed CRUD Operations Evidence

${recentCrud}
`;

    const blob = new Blob([markdown], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'dbms_ppl_crud_report.md';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-slate-200 bg-white px-5 py-4">
        <div>
          <h2 className="text-base font-semibold text-slate-900">
            DBMS PPL Group Roster & Final Report Export
          </h2>
          <p className="mt-0.5 text-xs text-slate-500">
            Update your 5-member presentation team and download a Markdown report containing your schema and live CRUD SQL evidence.
          </p>
        </div>
        <button
          type="button"
          onClick={handleDownloadReport}
          className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50 whitespace-nowrap shrink-0"
        >
          <Download className="h-4 w-4 text-blue-600" />
          <span>Download Report (.md)</span>
        </button>
      </div>

      <form onSubmit={handleSave} className="overflow-hidden rounded-xl border border-slate-200 bg-white">
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3.5">
          <div className="flex items-center gap-2">
            <Users className="h-4 w-4 text-slate-500" />
            <h3 className="text-sm font-semibold text-slate-900">Group Members (5 Slots)</h3>
          </div>
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-4 py-2 text-xs font-medium text-white transition-colors hover:bg-blue-700 disabled:opacity-60 whitespace-nowrap shrink-0"
          >
            <Save className="h-3.5 w-3.5" />
            <span>{saving ? 'Saving...' : 'Save Roster'}</span>
          </button>
        </div>

        {error && (
          <div className="border-b border-red-200 bg-red-50 px-5 py-2.5 text-xs text-red-700">
            {error}
          </div>
        )}

        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-xs font-medium text-slate-500">
                <th className="w-16 px-5 py-2.5">Slot</th>
                <th className="px-5 py-2.5">Student Name</th>
                <th className="px-5 py-2.5">Roll Number</th>
                <th className="px-5 py-2.5">Role in Demo & Report</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {draft.map((member) => (
                <tr key={member.slot_number}>
                  <td className="px-5 py-3 font-mono text-xs font-semibold text-slate-500 tabular-nums">
                    0{member.slot_number}
                  </td>
                  <td className="px-5 py-2.5">
                    <input
                      type="text"
                      value={member.member_name}
                      onChange={(e) => updateMember(member.slot_number, 'member_name', e.target.value)}
                      className="w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/15"
                    />
                  </td>
                  <td className="px-5 py-2.5">
                    <input
                      type="text"
                      value={member.roll_number}
                      onChange={(e) => updateMember(member.slot_number, 'roll_number', e.target.value)}
                      className="w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 font-mono text-sm text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/15"
                    />
                  </td>
                  <td className="px-5 py-2.5">
                    <input
                      type="text"
                      value={member.role}
                      onChange={(e) => updateMember(member.slot_number, 'role', e.target.value)}
                      className="w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/15"
                    />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </form>
    </div>
  );
}
