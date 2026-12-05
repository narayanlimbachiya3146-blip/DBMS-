import { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import type { StudentFormValues, StudentRecord, StudentStatus } from '../types/dbms';

interface StudentFormDrawerProps {
  isOpen: boolean;
  mode: 'create' | 'edit';
  initialStudent: StudentRecord | null;
  isSubmitting: boolean;
  serverErrors: Record<string, string>;
  onClose: () => void;
  onSubmit: (values: StudentFormValues) => Promise<void>;
}

const DEPARTMENT_SUGGESTIONS = [
  'Computer Science',
  'Data Science',
  'Information Technology',
  'Electronics & Computing',
  'Software Engineering',
];

const EMPTY_FORM: StudentFormValues = {
  roll_number: '',
  full_name: '',
  email: '',
  department: 'Computer Science',
  course: 'Database Management Systems',
  semester: '4',
  gpa: '8.50',
  status: 'Active',
};

export function StudentFormDrawer({
  isOpen,
  mode,
  initialStudent,
  isSubmitting,
  serverErrors,
  onClose,
  onSubmit,
}: StudentFormDrawerProps) {
  const [values, setValues] = useState<StudentFormValues>(EMPTY_FORM);
  const [clientErrors, setClientErrors] = useState<Record<string, string>>({});

  useEffect(() => {
    if (!isOpen) return;
    setClientErrors({});
    if (mode === 'edit' && initialStudent) {
      setValues({
        roll_number: initialStudent.roll_number,
        full_name: initialStudent.full_name,
        email: initialStudent.email,
        department: initialStudent.department,
        course: initialStudent.course,
        semester: String(initialStudent.semester),
        gpa: initialStudent.gpa.toFixed(2),
        status: initialStudent.status,
      });
    } else {
      setValues(EMPTY_FORM);
    }
  }, [isOpen, mode, initialStudent]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !isSubmitting) {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, isSubmitting, onClose]);

  if (!isOpen) return null;

  const mergedErrors = { ...clientErrors, ...serverErrors };

  const validateClient = (): boolean => {
    const next: Record<string, string> = {};
    const roll = values.roll_number.trim().toUpperCase();
    if (!roll || roll.length < 2 || !/^[A-Z0-9-]+$/.test(roll)) {
      next.roll_number = 'Use 2–30 letters, numbers, or hyphens (e.g., CS2026-015).';
    }
    if (values.full_name.trim().length < 2) {
      next.full_name = 'Enter the student full name.';
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(values.email.trim())) {
      next.email = 'Enter a valid email address.';
    }
    if (values.department.trim().length < 2) {
      next.department = 'Department is required.';
    }
    if (values.course.trim().length < 2) {
      next.course = 'Course name is required.';
    }
    const sem = Number(values.semester);
    if (!Number.isInteger(sem) || sem < 1 || sem > 8) {
      next.semester = 'Semester must be 1 to 8.';
    }
    const gpa = Number(values.gpa);
    if (!Number.isFinite(gpa) || gpa < 0 || gpa > 10) {
      next.gpa = 'GPA must be between 0.00 and 10.00.';
    }
    setClientErrors(next);
    return Object.keys(next).length === 0;
  };

  const handleFormSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!validateClient()) return;
    await onSubmit(values);
  };

  const updateField = <K extends keyof StudentFormValues>(key: K, val: StudentFormValues[K]) => {
    setValues((prev) => ({ ...prev, [key]: val }));
    if (clientErrors[key]) {
      setClientErrors((prev) => {
        const copy = { ...prev };
        delete copy[key];
        return copy;
      });
    }
  };

  const previewSql =
    mode === 'create'
      ? `INSERT INTO students (roll_number, full_name, email, department, course, semester, gpa, status) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
      : `UPDATE students SET roll_number = ?, full_name = ?, email = ?, department = ?, course = ?, semester = ?, gpa = ?, status = ?, updated_at = datetime('now') WHERE id = ${initialStudent?.id ?? '?'}`;

  return (
    <div className="fixed inset-0 z-50 flex justify-end" role="dialog" aria-modal="true" aria-labelledby="drawer-title">
      <div
        className="fixed inset-0 bg-slate-900/30 transition-opacity duration-150"
        onClick={() => !isSubmitting && onClose()}
      />
      <div className="relative z-10 flex h-full w-full max-w-lg flex-col border-l border-slate-200 bg-white shadow-xl">
        <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
          <div>
            <h2 id="drawer-title" className="text-lg font-semibold text-slate-900">
              {mode === 'create' ? 'Insert New Student Record' : 'Update Student Record'}
            </h2>
            <p className="mt-0.5 text-xs text-slate-500">
              {mode === 'create'
                ? 'CRUD Operation: Create (SQL INSERT)'
                : `CRUD Operation: Update (SQL UPDATE · ID #${initialStudent?.id})`}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={isSubmitting}
            className="rounded-lg p-2 text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-900 focus-visible:outline-2 focus-visible:outline-blue-600"
            aria-label="Close form drawer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleFormSubmit} className="flex flex-1 flex-col overflow-y-auto px-6 py-5">
          {mergedErrors._form && (
            <div className="mb-4 rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-700">
              {mergedErrors._form}
            </div>
          )}

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="roll_number" className="block text-xs font-medium text-slate-700">
                Roll Number
              </label>
              <input
                id="roll_number"
                type="text"
                value={values.roll_number}
                onChange={(e) => updateField('roll_number', e.target.value)}
                placeholder="CS2026-015"
                className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/15"
              />
              {mergedErrors.roll_number && (
                <p className="mt-1 text-xs text-red-600">{mergedErrors.roll_number}</p>
              )}
            </div>

            <div>
              <label htmlFor="status" className="block text-xs font-medium text-slate-700">
                Enrollment Status
              </label>
              <select
                id="status"
                value={values.status}
                onChange={(e) => updateField('status', e.target.value as StudentStatus)}
                className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/15"
              >
                <option value="Active">Active</option>
                <option value="On Hold">On Hold</option>
                <option value="Graduated">Graduated</option>
              </select>
              {mergedErrors.status && (
                <p className="mt-1 text-xs text-red-600">{mergedErrors.status}</p>
              )}
            </div>

            <div className="sm:col-span-2">
              <label htmlFor="full_name" className="block text-xs font-medium text-slate-700">
                Full Name
              </label>
              <input
                id="full_name"
                type="text"
                value={values.full_name}
                onChange={(e) => updateField('full_name', e.target.value)}
                placeholder="Priya Deshpande"
                className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/15"
              />
              {mergedErrors.full_name && (
                <p className="mt-1 text-xs text-red-600">{mergedErrors.full_name}</p>
              )}
            </div>

            <div className="sm:col-span-2">
              <label htmlFor="email" className="block text-xs font-medium text-slate-700">
                Academic Email
              </label>
              <input
                id="email"
                type="email"
                value={values.email}
                onChange={(e) => updateField('email', e.target.value)}
                placeholder="priya.deshpande@campus.edu"
                className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/15"
              />
              {mergedErrors.email && (
                <p className="mt-1 text-xs text-red-600">{mergedErrors.email}</p>
              )}
            </div>

            <div>
              <label htmlFor="department" className="block text-xs font-medium text-slate-700">
                Department
              </label>
              <input
                id="department"
                type="text"
                list="department-options"
                value={values.department}
                onChange={(e) => updateField('department', e.target.value)}
                placeholder="Computer Science"
                className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/15"
              />
              <datalist id="department-options">
                {DEPARTMENT_SUGGESTIONS.map((dept) => (
                  <option key={dept} value={dept} />
                ))}
              </datalist>
              {mergedErrors.department && (
                <p className="mt-1 text-xs text-red-600">{mergedErrors.department}</p>
              )}
            </div>

            <div>
              <label htmlFor="course" className="block text-xs font-medium text-slate-700">
                Primary Course
              </label>
              <input
                id="course"
                type="text"
                value={values.course}
                onChange={(e) => updateField('course', e.target.value)}
                placeholder="Database Management Systems"
                className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/15"
              />
              {mergedErrors.course && (
                <p className="mt-1 text-xs text-red-600">{mergedErrors.course}</p>
              )}
            </div>

            <div>
              <label htmlFor="semester" className="block text-xs font-medium text-slate-700">
                Semester (1–8)
              </label>
              <input
                id="semester"
                type="number"
                min={1}
                max={8}
                step={1}
                value={values.semester}
                onChange={(e) => updateField('semester', e.target.value)}
                className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono text-sm tabular-nums text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/15"
              />
              {mergedErrors.semester && (
                <p className="mt-1 text-xs text-red-600">{mergedErrors.semester}</p>
              )}
            </div>

            <div>
              <label htmlFor="gpa" className="block text-xs font-medium text-slate-700">
                GPA (0.00–10.00)
              </label>
              <input
                id="gpa"
                type="number"
                min={0}
                max={10}
                step={0.01}
                value={values.gpa}
                onChange={(e) => updateField('gpa', e.target.value)}
                className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono text-sm tabular-nums text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/15"
              />
              {mergedErrors.gpa && (
                <p className="mt-1 text-xs text-red-600">{mergedErrors.gpa}</p>
              )}
            </div>
          </div>

          <div className="mt-6 rounded-lg border border-slate-200 bg-slate-50 p-3.5">
            <p className="text-xs font-medium text-slate-600">Prepared SQL Statement Preview</p>
            <code className="mt-1.5 block break-words font-mono text-xs leading-relaxed text-slate-800">
              {previewSql}
            </code>
          </div>

          <div className="mt-auto flex items-center justify-end gap-3 border-t border-slate-200 pt-5">
            <button
              type="button"
              onClick={onClose}
              disabled={isSubmitting}
              className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50 whitespace-nowrap shrink-0"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-blue-700 disabled:opacity-60 whitespace-nowrap shrink-0"
            >
              {isSubmitting
                ? 'Saving...'
                : mode === 'create'
                  ? 'Insert Student'
                  : 'Save Changes'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
