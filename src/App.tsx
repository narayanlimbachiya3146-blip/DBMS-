import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  CheckCircle2,
  Clock,
  Database,
  Download,
  GraduationCap,
  Menu,
  PanelRightClose,
  PanelRightOpen,
  Pencil,
  Plus,
  RotateCcw,
  Search,
  Table2,
  Terminal,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import { DeleteConfirmModal } from './components/DeleteConfirmModal';
import { GroupReportView } from './components/GroupReportView';
import { SchemaView } from './components/SchemaView';
import { SqlQueryLogPanel } from './components/SqlQueryLogPanel';
import { StudentFormDrawer } from './components/StudentFormDrawer';
import type {
  GroupMemberRecord,
  QueryLogEntry,
  RegistryStats,
  SchemaInfo,
  SqlOperation,
  StudentFormValues,
  StudentRecord,
  StudentStatus,
} from './types/dbms';

type ActiveView = 'registry' | 'logs' | 'schema' | 'group';
type SortField = 'id' | 'roll_number' | 'full_name' | 'department' | 'semester' | 'gpa' | 'status';

const INITIAL_STATS: RegistryStats = {
  totalStudents: 0,
  activeCount: 0,
  onHoldCount: 0,
  graduatedCount: 0,
  averageGpa: 0,
  departmentCount: 0,
};

function StatusLabel({ status }: { status: StudentStatus }) {
  if (status === 'Active') {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-700">
        <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
        <span>Active</span>
      </span>
    );
  }
  if (status === 'On Hold') {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-amber-700">
        <Clock className="h-3.5 w-3.5 shrink-0" />
        <span>On Hold</span>
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600">
      <GraduationCap className="h-3.5 w-3.5 shrink-0" />
      <span>Graduated</span>
    </span>
  );
}

export default function App() {
  const [activeView, setActiveView] = useState<ActiveView>('registry');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [showDockedLog, setShowDockedLog] = useState(true);

  const [students, setStudents] = useState<StudentRecord[]>([]);
  const [stats, setStats] = useState<RegistryStats>(INITIAL_STATS);
  const [departments, setDepartments] = useState<string[]>([]);
  const [loadingStudents, setLoadingStudents] = useState(true);
  const [studentsError, setStudentsError] = useState<string | null>(null);

  const [searchQuery, setSearchQuery] = useState('');
  const [departmentFilter, setDepartmentFilter] = useState('All');
  const [statusFilter, setStatusFilter] = useState<'All' | StudentStatus>('All');
  const [sortBy, setSortBy] = useState<SortField>('id');
  const [sortDir, setSortDir] = useState<'ASC' | 'DESC'>('DESC');

  const [logs, setLogs] = useState<QueryLogEntry[]>([]);
  const [logFilter, setLogFilter] = useState<'ALL' | SqlOperation>('ALL');

  const [schema, setSchema] = useState<SchemaInfo | null>(null);
  const [loadingSchema, setLoadingSchema] = useState(false);
  const [schemaError, setSchemaError] = useState<string | null>(null);

  const [groupMembers, setGroupMembers] = useState<GroupMemberRecord[]>([]);

  const [drawerOpen, setDrawerOpen] = useState(false);
  const [drawerMode, setDrawerMode] = useState<'create' | 'edit'>('create');
  const [editingStudent, setEditingStudent] = useState<StudentRecord | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [formErrors, setFormErrors] = useState<Record<string, string>>({});

  const [deletingStudent, setDeletingStudent] = useState<StudentRecord | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [recentlyChangedId, setRecentlyChangedId] = useState<number | null>(null);

  const [toast, setToast] = useState<{ message: string; tone: 'success' | 'error' } | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  const showToast = useCallback((message: string, tone: 'success' | 'error' = 'success') => {
    setToast({ message, tone });
    if (toastTimerRef.current) {
      window.clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = window.setTimeout(() => {
      setToast(null);
    }, 3000);
  }, []);

  const prependLog = useCallback((entry: QueryLogEntry | null | undefined) => {
    if (!entry) return;
    setLogs((prev) => [entry, ...prev.filter((item) => item.id !== entry.id)].slice(0, 100));
  }, []);

  const fetchStudents = useCallback(
    async (options?: { silent?: boolean }) => {
      setLoadingStudents(true);
      setStudentsError(null);
      try {
        const params = new URLSearchParams();
        if (searchQuery.trim()) params.set('search', searchQuery.trim());
        if (departmentFilter !== 'All') params.set('department', departmentFilter);
        if (statusFilter !== 'All') params.set('status', statusFilter);
        params.set('sortBy', sortBy);
        params.set('sortDir', sortDir);
        if (options?.silent) params.set('silent', 'true');

        const res = await fetch(`/api/students?${params.toString()}`);
        const data = await res.json();
        if (!res.ok) {
          throw new Error(data.error ?? 'Failed to fetch student records.');
        }
        setStudents(data.students ?? []);
        setStats(data.stats ?? INITIAL_STATS);
        setDepartments(data.departments ?? []);
        prependLog(data.logEntry);
      } catch (err) {
        setStudentsError(err instanceof Error ? err.message : 'Unable to reach database server.');
      } finally {
        setLoadingStudents(false);
      }
    },
    [searchQuery, departmentFilter, statusFilter, sortBy, sortDir, prependLog]
  );

  const fetchLogs = useCallback(async () => {
    try {
      const res = await fetch('/api/logs');
      if (!res.ok) return;
      const data = await res.json();
      setLogs(data.logs ?? []);
    } catch {
      // Non-blocking
    }
  }, []);

  const fetchSchema = useCallback(async () => {
    setLoadingSchema(true);
    setSchemaError(null);
    try {
      const res = await fetch('/api/schema');
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error ?? 'Failed to load schema.');
      }
      setSchema(data);
    } catch (err) {
      setSchemaError(err instanceof Error ? err.message : 'Unable to load schema.');
    } finally {
      setLoadingSchema(false);
    }
  }, []);

  const fetchGroupMembers = useCallback(async () => {
    try {
      const res = await fetch('/api/group');
      if (!res.ok) return;
      const data = await res.json();
      setGroupMembers(data.members ?? []);
    } catch {
      // Non-blocking
    }
  }, []);

  useEffect(() => {
    fetchLogs();
    fetchSchema();
    fetchGroupMembers();
  }, [fetchLogs, fetchSchema, fetchGroupMembers]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      fetchStudents();
    }, 180);
    return () => window.clearTimeout(timer);
  }, [fetchStudents]);

  const handleSort = (field: SortField) => {
    if (sortBy === field) {
      setSortDir((prev) => (prev === 'ASC' ? 'DESC' : 'ASC'));
    } else {
      setSortBy(field);
      setSortDir(field === 'gpa' || field === 'id' ? 'DESC' : 'ASC');
    }
  };

  const openCreateDrawer = () => {
    setDrawerMode('create');
    setEditingStudent(null);
    setFormErrors({});
    setDrawerOpen(true);
  };

  const openEditDrawer = (student: StudentRecord) => {
    setDrawerMode('edit');
    setEditingStudent(student);
    setFormErrors({});
    setDrawerOpen(true);
  };

  const handleDrawerSubmit = async (values: StudentFormValues) => {
    setIsSubmitting(true);
    setFormErrors({});
    try {
      const payload = {
        roll_number: values.roll_number.trim().toUpperCase(),
        full_name: values.full_name.trim(),
        email: values.email.trim().toLowerCase(),
        department: values.department.trim(),
        course: values.course.trim(),
        semester: Number(values.semester),
        gpa: Number(values.gpa),
        status: values.status,
      };

      const isEdit = drawerMode === 'edit' && editingStudent;
      const url = isEdit ? `/api/students/${editingStudent.id}` : '/api/students';
      const method = isEdit ? 'PUT' : 'POST';

      const res = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await res.json();

      if (!res.ok) {
        if (data.errors && typeof data.errors === 'object') {
          setFormErrors(data.errors);
          return;
        }
        throw new Error(data.error ?? 'Operation failed.');
      }

      prependLog(data.logEntry);
      setDrawerOpen(false);
      setRecentlyChangedId(data.student?.id ?? null);
      window.setTimeout(() => setRecentlyChangedId(null), 2000);
      showToast(
        isEdit
          ? `Updated ${data.student.roll_number} (${data.student.full_name})`
          : `Inserted ${data.student.roll_number} (${data.student.full_name})`
      );
      await fetchStudents({ silent: true });
      await fetchSchema();
    } catch (err) {
      setFormErrors({
        _form: err instanceof Error ? err.message : 'Unable to save student record.',
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deletingStudent) return;
    setIsDeleting(true);
    try {
      const res = await fetch(`/api/students/${deletingStudent.id}`, {
        method: 'DELETE',
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error ?? 'Failed to delete student.');
      }
      prependLog(data.logEntry);
      showToast(`Deleted ${deletingStudent.roll_number} (${deletingStudent.full_name})`);
      setDeletingStudent(null);
      await fetchStudents({ silent: true });
      await fetchSchema();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Delete operation failed.', 'error');
    } finally {
      setIsDeleting(false);
    }
  };

  const handleResetSampleData = async () => {
    try {
      const res = await fetch('/api/students/reset', { method: 'POST' });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error ?? 'Failed to reset sample data.');
      }
      prependLog(data.logEntry);
      setSearchQuery('');
      setDepartmentFilter('All');
      setStatusFilter('All');
      showToast(`Restored ${data.count} sample student records`);
      await fetchStudents({ silent: true });
      await fetchSchema();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Could not reset sample data.', 'error');
    }
  };

  const handleClearLogs = async () => {
    try {
      const res = await fetch('/api/logs', { method: 'DELETE' });
      if (!res.ok) throw new Error('Failed to clear logs.');
      setLogs([]);
      showToast('Cleared SQL query log history');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Could not clear logs.', 'error');
    }
  };

  const handleSaveGroupMembers = async (
    updated: Array<{ slot_number: number; member_name: string; roll_number: string; role: string }>
  ) => {
    const res = await fetch('/api/group', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ members: updated }),
    });
    const data = await res.json();
    if (!res.ok) {
      throw new Error(data.error ?? 'Failed to save group roster.');
    }
    setGroupMembers(data.members ?? []);
    showToast('Saved 5-member group roster');
  };

  const handleExportCsv = () => {
    const headers = ['ID', 'Roll Number', 'Full Name', 'Email', 'Department', 'Course', 'Semester', 'GPA', 'Status'];
    const escapeCsv = (val: string | number) => {
      const str = String(val);
      return str.includes(',') || str.includes('"') || str.includes('\n')
        ? `"${str.replaceAll('"', '""')}"`
        : str;
    };
    const rows = students.map((s) =>
      [s.id, s.roll_number, s.full_name, s.email, s.department, s.course, s.semester, s.gpa.toFixed(2), s.status]
        .map(escapeCsv)
        .join(',')
    );
    const csvContent = [headers.join(','), ...rows].join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'campus_ledger_students.csv';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const hasActiveFilters =
    searchQuery.trim() !== '' || departmentFilter !== 'All' || statusFilter !== 'All';

  const navItems: Array<{ id: ActiveView; label: string; icon: typeof Table2 }> = [
    { id: 'registry', label: 'Student Registry', icon: Table2 },
    { id: 'logs', label: 'SQL Query Log', icon: Terminal },
    { id: 'schema', label: 'Schema & DDL', icon: Database },
    { id: 'group', label: 'Group & Report', icon: Users },
  ];

  const viewTitles: Record<ActiveView, string> = {
    registry: 'Student Registry',
    logs: 'SQL Query Log',
    schema: 'Schema & DDL',
    group: 'Group & Report',
  };

  const renderSortIcon = (field: SortField) => {
    if (sortBy !== field) return <ArrowUpDown className="h-3.5 w-3.5 text-slate-400" />;
    return sortDir === 'ASC' ? (
      <ArrowUp className="h-3.5 w-3.5 text-blue-600" />
    ) : (
      <ArrowDown className="h-3.5 w-3.5 text-blue-600" />
    );
  };

  const latestOperationSummary = useMemo(() => {
    if (logs.length === 0) return null;
    return logs[0];
  }, [logs]);

  return (
    <div className="flex min-h-screen bg-slate-50 text-slate-900">
      {/* Desktop Sidebar */}
      <aside className="hidden w-60 shrink-0 flex-col border-r border-slate-200 bg-white lg:flex">
        <div className="flex h-14 items-center border-b border-slate-200 px-5">
          <span className="font-display text-base font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0">
            CampusLedger
          </span>
        </div>

        <nav className="flex-1 space-y-1 p-3" aria-label="Primary Navigation">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = activeView === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveView(item.id)}
                className={`flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left text-sm font-medium transition-colors whitespace-nowrap ${
                  active
                    ? 'bg-blue-50 text-blue-700'
                    : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                }`}
              >
                <Icon className={`h-4 w-4 shrink-0 ${active ? 'text-blue-600' : 'text-slate-400'}`} />
                <span className="truncate">{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="border-t border-slate-200 px-4 py-3.5 text-xs text-slate-500">
          <p className="font-medium text-slate-700">DBMS PPL Activity</p>
          <p className="mt-0.5">SQLite 3 · Persistent Store</p>
        </div>
      </aside>

      {/* Mobile Sidebar Overlay */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-40 flex lg:hidden">
          <div className="fixed inset-0 bg-slate-900/30" onClick={() => setMobileMenuOpen(false)} />
          <aside className="relative z-10 flex w-64 flex-col border-r border-slate-200 bg-white">
            <div className="flex h-14 items-center justify-between border-b border-slate-200 px-5">
              <span className="font-display text-base font-bold tracking-tight text-slate-900">
                CampusLedger
              </span>
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100"
                aria-label="Close navigation menu"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <nav className="flex-1 space-y-1 p-3">
              {navItems.map((item) => {
                const Icon = item.icon;
                const active = activeView === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      setActiveView(item.id);
                      setMobileMenuOpen(false);
                    }}
                    className={`flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left text-sm font-medium transition-colors ${
                      active
                        ? 'bg-blue-50 text-blue-700'
                        : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                    }`}
                  >
                    <Icon className={`h-4 w-4 shrink-0 ${active ? 'text-blue-600' : 'text-slate-400'}`} />
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </nav>
          </aside>
        </div>
      )}

      {/* Main Content Shell */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Top Bar Contract: Breadcrumb on left, 1 primary CTA on right */}
        <header className="flex h-14 items-center justify-between gap-4 border-b border-slate-200 bg-white px-4 sm:px-6">
          <div className="flex min-w-0 items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="rounded-lg p-2 text-slate-600 hover:bg-slate-100 lg:hidden"
              aria-label="Open navigation menu"
            >
              <Menu className="h-4 w-4" />
            </button>
            <div className="flex min-w-0 items-center gap-2 text-sm">
              <span className="hidden text-slate-500 sm:inline whitespace-nowrap">CampusLedger</span>
              <span className="hidden text-slate-300 sm:inline" aria-hidden="true">
                /
              </span>
              <h1 className="truncate font-semibold text-slate-900">{viewTitles[activeView]}</h1>
            </div>
          </div>

          <button
            type="button"
            onClick={openCreateDrawer}
            className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-blue-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 whitespace-nowrap shrink-0"
          >
            <Plus className="h-4 w-4" />
            <span>Add Student</span>
          </button>
        </header>

        <main className="mx-auto w-full max-w-[1440px] flex-1 p-4 sm:p-6">
          {activeView === 'registry' && (
            <div className="space-y-5">
              {/* Summary Strip */}
              <section
                aria-label="Registry Statistics"
                className="grid grid-cols-2 divide-y divide-slate-200 rounded-xl border border-slate-200 bg-white lg:grid-cols-4 lg:divide-x lg:divide-y-0"
              >
                <div className="px-5 py-4">
                  <p className="text-xs font-medium text-slate-500">Total Records</p>
                  <p className="mt-1 font-mono text-2xl font-semibold text-slate-900 tabular-nums">
                    {stats.totalStudents}
                  </p>
                </div>
                <div className="px-5 py-4">
                  <p className="text-xs font-medium text-slate-500">Active Enrollments</p>
                  <p className="mt-1 font-mono text-2xl font-semibold text-emerald-700 tabular-nums">
                    {stats.activeCount}
                  </p>
                </div>
                <div className="px-5 py-4">
                  <p className="text-xs font-medium text-slate-500">Average GPA</p>
                  <p className="mt-1 font-mono text-2xl font-semibold text-slate-900 tabular-nums">
                    {Number(stats.averageGpa || 0).toFixed(2)}
                  </p>
                </div>
                <div className="px-5 py-4">
                  <p className="text-xs font-medium text-slate-500">Departments</p>
                  <p className="mt-1 font-mono text-2xl font-semibold text-slate-900 tabular-nums">
                    {stats.departmentCount}
                  </p>
                </div>
              </section>

              {/* Main Split Canvas: Table + Docked Live SQL Log */}
              <div
                className={`grid grid-cols-1 gap-5 ${
                  showDockedLog ? 'xl:grid-cols-12' : ''
                }`}
              >
                <div className={`${showDockedLog ? 'xl:col-span-8' : ''} min-w-0 space-y-4`}>
                  {/* Toolbar */}
                  <div className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-white p-3.5">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div className="relative min-w-[220px] flex-1">
                        <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
                        <input
                          type="text"
                          value={searchQuery}
                          onChange={(e) => setSearchQuery(e.target.value)}
                          placeholder="Search roll no, name, email, or course..."
                          aria-label="Search student records"
                          className="w-full rounded-lg border border-slate-300 bg-white py-2 pr-8 pl-9 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/15"
                        />
                        {searchQuery && (
                          <button
                            type="button"
                            onClick={() => setSearchQuery('')}
                            className="absolute top-1/2 right-2.5 -translate-y-1/2 rounded p-0.5 text-slate-400 hover:text-slate-700"
                            aria-label="Clear search"
                          >
                            <X className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        <select
                          value={departmentFilter}
                          onChange={(e) => setDepartmentFilter(e.target.value)}
                          aria-label="Filter by department"
                          className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-700 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/15"
                        >
                          <option value="All">All Departments</option>
                          {departments.map((dept) => (
                            <option key={dept} value={dept}>
                              {dept}
                            </option>
                          ))}
                        </select>

                        <button
                          type="button"
                          onClick={handleExportCsv}
                          disabled={students.length === 0}
                          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 disabled:opacity-45 whitespace-nowrap shrink-0"
                        >
                          <Download className="h-3.5 w-3.5" />
                          <span>Export CSV</span>
                        </button>

                        <button
                          type="button"
                          onClick={handleResetSampleData}
                          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 whitespace-nowrap shrink-0"
                        >
                          <RotateCcw className="h-3.5 w-3.5" />
                          <span>Reset Sample</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => setShowDockedLog((prev) => !prev)}
                          className="hidden xl:inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 whitespace-nowrap shrink-0"
                        >
                          {showDockedLog ? (
                            <>
                              <PanelRightClose className="h-3.5 w-3.5" />
                              <span>Hide SQL Log</span>
                            </>
                          ) : (
                            <>
                              <PanelRightOpen className="h-3.5 w-3.5" />
                              <span>Show SQL Log</span>
                            </>
                          )}
                        </button>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-2.5">
                      <div className="flex flex-wrap items-center gap-1 rounded-lg bg-slate-100 p-1">
                        {(['All', 'Active', 'On Hold', 'Graduated'] as const).map((status) => {
                          const active = statusFilter === status;
                          return (
                            <button
                              key={status}
                              type="button"
                              onClick={() => setStatusFilter(status)}
                              className={`rounded-md px-3 py-1 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                                active
                                  ? 'bg-white text-slate-900 shadow-xs'
                                  : 'text-slate-600 hover:text-slate-900'
                              }`}
                            >
                              {status}
                            </button>
                          );
                        })}
                      </div>

                      {latestOperationSummary && (
                        <p className="hidden text-xs text-slate-500 sm:block">
                          Last SQL: <span className="font-mono font-medium text-slate-700">{latestOperationSummary.operation}</span>
                          <span aria-hidden="true"> · </span>
                          <span>{latestOperationSummary.rows_affected} row(s)</span>
                          <span aria-hidden="true"> · </span>
                          <span className="tabular-nums">{latestOperationSummary.duration_ms.toFixed(2)} ms</span>
                        </p>
                      )}
                    </div>
                  </div>

                  {/* Error Banner */}
                  {studentsError && (
                    <div className="flex items-center justify-between gap-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
                      <span>{studentsError}</span>
                      <button
                        type="button"
                        onClick={() => fetchStudents()}
                        className="rounded-lg border border-red-300 bg-white px-3 py-1 text-xs font-medium text-red-700 hover:bg-red-50"
                      >
                        Retry
                      </button>
                    </div>
                  )}

                  {/* Data Table */}
                  <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
                    <div className="overflow-x-auto">
                      <table className="w-full border-collapse text-left text-sm">
                        <thead>
                          <tr className="border-b border-slate-200 bg-slate-50 text-xs font-medium text-slate-500">
                            <th className="px-4 py-3">
                              <button
                                type="button"
                                onClick={() => handleSort('roll_number')}
                                className="inline-flex items-center gap-1 hover:text-slate-900 whitespace-nowrap"
                              >
                                <span>Roll No</span>
                                {renderSortIcon('roll_number')}
                              </button>
                            </th>
                            <th className="px-4 py-3">
                              <button
                                type="button"
                                onClick={() => handleSort('full_name')}
                                className="inline-flex items-center gap-1 hover:text-slate-900 whitespace-nowrap"
                              >
                                <span>Student</span>
                                {renderSortIcon('full_name')}
                              </button>
                            </th>
                            <th className="px-4 py-3">
                              <button
                                type="button"
                                onClick={() => handleSort('department')}
                                className="inline-flex items-center gap-1 hover:text-slate-900 whitespace-nowrap"
                              >
                                <span>Department & Course</span>
                                {renderSortIcon('department')}
                              </button>
                            </th>
                            <th className="px-4 py-3 text-right">
                              <button
                                type="button"
                                onClick={() => handleSort('semester')}
                                className="inline-flex items-center justify-end gap-1 hover:text-slate-900 whitespace-nowrap"
                              >
                                <span>Sem</span>
                                {renderSortIcon('semester')}
                              </button>
                            </th>
                            <th className="px-4 py-3 text-right">
                              <button
                                type="button"
                                onClick={() => handleSort('gpa')}
                                className="inline-flex items-center justify-end gap-1 hover:text-slate-900 whitespace-nowrap"
                              >
                                <span>GPA</span>
                                {renderSortIcon('gpa')}
                              </button>
                            </th>
                            <th className="px-4 py-3">
                              <button
                                type="button"
                                onClick={() => handleSort('status')}
                                className="inline-flex items-center gap-1 hover:text-slate-900 whitespace-nowrap"
                              >
                                <span>Status</span>
                                {renderSortIcon('status')}
                              </button>
                            </th>
                            <th className="px-4 py-3 text-right">Actions</th>
                          </tr>
                        </thead>

                        <tbody className="divide-y divide-slate-200">
                          {loadingStudents ? (
                            Array.from({ length: 5 }).map((_, idx) => (
                              <tr key={idx}>
                                <td className="px-4 py-3">
                                  <div className="h-4 w-24 animate-pulse rounded bg-slate-200" />
                                </td>
                                <td className="px-4 py-3">
                                  <div className="h-4 w-36 animate-pulse rounded bg-slate-200" />
                                </td>
                                <td className="px-4 py-3">
                                  <div className="h-4 w-44 animate-pulse rounded bg-slate-200" />
                                </td>
                                <td className="px-4 py-3">
                                  <div className="ml-auto h-4 w-8 animate-pulse rounded bg-slate-200" />
                                </td>
                                <td className="px-4 py-3">
                                  <div className="ml-auto h-4 w-12 animate-pulse rounded bg-slate-200" />
                                </td>
                                <td className="px-4 py-3">
                                  <div className="h-4 w-16 animate-pulse rounded bg-slate-200" />
                                </td>
                                <td className="px-4 py-3">
                                  <div className="ml-auto h-4 w-20 animate-pulse rounded bg-slate-200" />
                                </td>
                              </tr>
                            ))
                          ) : students.length === 0 ? (
                            <tr>
                              <td colSpan={7} className="px-6 py-12 text-center">
                                <p className="text-sm font-semibold text-slate-800">
                                  {hasActiveFilters
                                    ? 'No student records match your current filters'
                                    : 'No student records in the database'}
                                </p>
                                <p className="mt-1 text-xs text-slate-500">
                                  {hasActiveFilters
                                    ? 'Try adjusting your search keywords or clearing active filters.'
                                    : 'Insert your first student record or restore the sample dataset to begin.'}
                                </p>
                                <div className="mt-4 flex items-center justify-center gap-3">
                                  {hasActiveFilters ? (
                                    <button
                                      type="button"
                                      onClick={() => {
                                        setSearchQuery('');
                                        setDepartmentFilter('All');
                                        setStatusFilter('All');
                                      }}
                                      className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
                                    >
                                      Clear Filters
                                    </button>
                                  ) : (
                                    <>
                                      <button
                                        type="button"
                                        onClick={openCreateDrawer}
                                        className="rounded-lg bg-blue-600 px-4 py-2 text-xs font-medium text-white hover:bg-blue-700"
                                      >
                                        Add First Student
                                      </button>
                                      <button
                                        type="button"
                                        onClick={handleResetSampleData}
                                        className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
                                      >
                                        Restore Sample Data
                                      </button>
                                    </>
                                  )}
                                </div>
                              </td>
                            </tr>
                          ) : (
                            students.map((student) => {
                              const isHighlighted = recentlyChangedId === student.id;
                              return (
                                <tr
                                  key={student.id}
                                  className={`transition-colors hover:bg-slate-50 ${
                                    isHighlighted ? 'bg-blue-50/60' : ''
                                  }`}
                                >
                                  <td className="px-4 py-3 font-mono text-xs font-medium text-slate-800 whitespace-nowrap">
                                    {student.roll_number}
                                  </td>
                                  <td className="px-4 py-3">
                                    <p className="font-medium text-slate-900">{student.full_name}</p>
                                    <p className="text-xs text-slate-500">{student.email}</p>
                                  </td>
                                  <td className="px-4 py-3">
                                    <p className="text-slate-800">{student.department}</p>
                                    <p className="text-xs text-slate-500">{student.course}</p>
                                  </td>
                                  <td className="px-4 py-3 text-right font-mono text-xs text-slate-700 tabular-nums">
                                    {student.semester}
                                  </td>
                                  <td className="px-4 py-3 text-right font-mono text-xs font-semibold text-slate-900 tabular-nums">
                                    {student.gpa.toFixed(2)}
                                  </td>
                                  <td className="px-4 py-3 whitespace-nowrap">
                                    <StatusLabel status={student.status} />
                                  </td>
                                  <td className="px-4 py-3 text-right whitespace-nowrap">
                                    <div className="inline-flex items-center justify-end gap-1">
                                      <button
                                        type="button"
                                        onClick={() => openEditDrawer(student)}
                                        className="inline-flex items-center gap-1 rounded-md px-2.5 py-1.5 text-xs font-medium text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-900"
                                      >
                                        <Pencil className="h-3.5 w-3.5" />
                                        <span>Edit</span>
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() => setDeletingStudent(student)}
                                        className="inline-flex items-center gap-1 rounded-md px-2.5 py-1.5 text-xs font-medium text-red-600 transition-colors hover:bg-red-50 hover:text-red-700"
                                      >
                                        <Trash2 className="h-3.5 w-3.5" />
                                        <span>Delete</span>
                                      </button>
                                    </div>
                                  </td>
                                </tr>
                              );
                            })
                          )}
                        </tbody>
                      </table>
                    </div>
                  </div>
                </div>

                {/* Docked Live SQL Query Log */}
                {showDockedLog && (
                  <div className="xl:col-span-4">
                    <SqlQueryLogPanel
                      logs={logs}
                      operationFilter={logFilter}
                      onFilterChange={setLogFilter}
                      onClearLogs={handleClearLogs}
                      compact
                    />
                  </div>
                )}
              </div>
            </div>
          )}

          {activeView === 'logs' && (
            <div className="h-[calc(100vh-8.5rem)] min-h-[500px]">
              <SqlQueryLogPanel
                logs={logs}
                operationFilter={logFilter}
                onFilterChange={setLogFilter}
                onClearLogs={handleClearLogs}
              />
            </div>
          )}

          {activeView === 'schema' && (
            <SchemaView
              schema={schema}
              loading={loadingSchema}
              error={schemaError}
              onRetry={fetchSchema}
            />
          )}

          {activeView === 'group' && (
            <GroupReportView
              members={groupMembers}
              stats={stats}
              logs={logs}
              schema={schema}
              onSaveMembers={handleSaveGroupMembers}
            />
          )}
        </main>
      </div>

      {/* Create / Update Drawer */}
      <StudentFormDrawer
        isOpen={drawerOpen}
        mode={drawerMode}
        initialStudent={editingStudent}
        isSubmitting={isSubmitting}
        serverErrors={formErrors}
        onClose={() => setDrawerOpen(false)}
        onSubmit={handleDrawerSubmit}
      />

      {/* Delete Confirmation Modal */}
      <DeleteConfirmModal
        student={deletingStudent}
        isDeleting={isDeleting}
        onCancel={() => setDeletingStudent(null)}
        onConfirm={handleConfirmDelete}
      />

      {/* Toast Notification */}
      {toast && (
        <div
          role="status"
          aria-live="polite"
          className={`fixed right-5 bottom-5 z-50 flex items-center gap-2.5 rounded-lg border px-4 py-2.5 text-sm font-medium shadow-lg ${
            toast.tone === 'error'
              ? 'border-red-200 bg-red-50 text-red-800'
              : 'border-slate-200 bg-white text-slate-900'
          }`}
        >
          <CheckCircle2
            className={`h-4 w-4 shrink-0 ${
              toast.tone === 'error' ? 'text-red-600' : 'text-emerald-600'
            }`}
          />
          <span>{toast.message}</span>
        </div>
      )}
    </div>
  );
}
