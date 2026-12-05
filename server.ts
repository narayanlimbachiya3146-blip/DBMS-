import express from 'express';
import path from 'node:path';
import {
  clearQueryLogs,
  createStudent,
  deleteStudent,
  getSchemaInfo,
  listGroupMembers,
  listQueryLogs,
  listStudents,
  resetSampleData,
  saveGroupMembers,
  updateStudent,
} from './server/db.ts';
import type { StudentPayload, StudentStatus } from './server/db.ts';

const ALLOWED_STATUSES: ReadonlySet<string> = new Set(['Active', 'On Hold', 'Graduated']);

function validateStudentBody(
  body: unknown
): { ok: true; data: StudentPayload } | { ok: false; errors: Record<string, string> } {
  if (!body || typeof body !== 'object') {
    return { ok: false, errors: { _form: 'Invalid request payload.' } };
  }

  const raw = body as Record<string, unknown>;
  const errors: Record<string, string> = {};

  const rollNumber = typeof raw.roll_number === 'string' ? raw.roll_number.trim().toUpperCase() : '';
  if (!rollNumber || rollNumber.length < 2 || rollNumber.length > 30) {
    errors.roll_number = 'Roll number must be 2 to 30 characters.';
  } else if (!/^[A-Z0-9-]+$/.test(rollNumber)) {
    errors.roll_number = 'Roll number may only contain letters, numbers, and hyphens.';
  }

  const fullName = typeof raw.full_name === 'string' ? raw.full_name.trim() : '';
  if (!fullName || fullName.length < 2 || fullName.length > 80) {
    errors.full_name = 'Full name must be 2 to 80 characters.';
  }

  const email = typeof raw.email === 'string' ? raw.email.trim().toLowerCase() : '';
  if (!email || email.length > 120 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    errors.email = 'Enter a valid academic email address.';
  }

  const department = typeof raw.department === 'string' ? raw.department.trim() : '';
  if (!department || department.length < 2 || department.length > 60) {
    errors.department = 'Department is required (2 to 60 characters).';
  }

  const course = typeof raw.course === 'string' ? raw.course.trim() : '';
  if (!course || course.length < 2 || course.length > 80) {
    errors.course = 'Course name is required (2 to 80 characters).';
  }

  const semesterNum = Number(raw.semester);
  if (!Number.isInteger(semesterNum) || semesterNum < 1 || semesterNum > 8) {
    errors.semester = 'Semester must be a whole number from 1 to 8.';
  }

  const gpaNum = Number(raw.gpa);
  if (!Number.isFinite(gpaNum) || gpaNum < 0 || gpaNum > 10) {
    errors.gpa = 'GPA must be between 0.00 and 10.00.';
  }

  const statusVal = typeof raw.status === 'string' ? raw.status.trim() : '';
  if (!ALLOWED_STATUSES.has(statusVal)) {
    errors.status = 'Status must be Active, On Hold, or Graduated.';
  }

  if (Object.keys(errors).length > 0) {
    return { ok: false, errors };
  }

  return {
    ok: true,
    data: {
      roll_number: rollNumber,
      full_name: fullName,
      email,
      department,
      course,
      semester: semesterNum,
      gpa: Math.round(gpaNum * 100) / 100,
      status: statusVal as StudentStatus,
    },
  };
}

function handleSqliteConstraintError(err: unknown): { status: number; errors: Record<string, string>; message: string } | null {
  if (err && typeof err === 'object' && 'code' in err && (err as { code?: string }).code === 'SQLITE_CONSTRAINT_UNIQUE') {
    const msg = String((err as { message?: string }).message ?? '');
    if (msg.includes('roll_number')) {
      return {
        status: 409,
        errors: { roll_number: 'A student with this roll number already exists.' },
        message: 'Duplicate roll number constraint violated.',
      };
    }
    if (msg.includes('email')) {
      return {
        status: 409,
        errors: { email: 'A student with this email address already exists.' },
        message: 'Duplicate email constraint violated.',
      };
    }
    return {
      status: 409,
      errors: { _form: 'A record with these unique details already exists.' },
      message: 'Unique constraint violated.',
    };
  }
  return null;
}

async function startServer() {
  const app = express();
  const PORT = 3000;

  app.use(express.json({ limit: '256kb' }));

  // READ: List students with optional search, filters, sorting
  app.get('/api/students', (req, res) => {
    try {
      const result = listStudents({
        search: typeof req.query.search === 'string' ? req.query.search : undefined,
        department: typeof req.query.department === 'string' ? req.query.department : undefined,
        status: typeof req.query.status === 'string' ? req.query.status : undefined,
        sortBy: typeof req.query.sortBy === 'string' ? req.query.sortBy : undefined,
        sortDir: typeof req.query.sortDir === 'string' ? req.query.sortDir : undefined,
        logQuery: req.query.silent !== 'true',
      });
      res.json(result);
    } catch (err) {
      console.error('GET /api/students error:', err);
      res.status(500).json({ error: 'Failed to load student records.' });
    }
  });

  // CREATE: Insert a new student record
  app.post('/api/students', (req, res) => {
    const validation = validateStudentBody(req.body);
    if (!validation.ok) {
      res.status(400).json({ error: 'Validation failed.', errors: validation.errors });
      return;
    }

    try {
      const created = createStudent(validation.data);
      res.status(201).json(created);
    } catch (err) {
      const constraintErr = handleSqliteConstraintError(err);
      if (constraintErr) {
        res.status(constraintErr.status).json({ error: constraintErr.message, errors: constraintErr.errors });
        return;
      }
      console.error('POST /api/students error:', err);
      res.status(500).json({ error: 'Failed to insert student record.' });
    }
  });

  // UPDATE: Modify an existing student record
  app.put('/api/students/:id', (req, res) => {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      res.status(400).json({ error: 'Invalid student ID.' });
      return;
    }

    const validation = validateStudentBody(req.body);
    if (!validation.ok) {
      res.status(400).json({ error: 'Validation failed.', errors: validation.errors });
      return;
    }

    try {
      const updated = updateStudent(id, validation.data);
      if (!updated.student) {
        res.status(404).json({ error: 'Student record not found.' });
        return;
      }
      res.json(updated);
    } catch (err) {
      const constraintErr = handleSqliteConstraintError(err);
      if (constraintErr) {
        res.status(constraintErr.status).json({ error: constraintErr.message, errors: constraintErr.errors });
        return;
      }
      console.error('PUT /api/students/:id error:', err);
      res.status(500).json({ error: 'Failed to update student record.' });
    }
  });

  // DELETE: Remove a student record
  app.delete('/api/students/:id', (req, res) => {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      res.status(400).json({ error: 'Invalid student ID.' });
      return;
    }

    try {
      const removed = deleteStudent(id);
      if (!removed.deleted) {
        res.status(404).json({ error: 'Student record not found.' });
        return;
      }
      res.json(removed);
    } catch (err) {
      console.error('DELETE /api/students/:id error:', err);
      res.status(500).json({ error: 'Failed to delete student record.' });
    }
  });

  // RESET: Restore default sample records for demos
  app.post('/api/students/reset', (_req, res) => {
    try {
      const result = resetSampleData();
      res.json(result);
    } catch (err) {
      console.error('POST /api/students/reset error:', err);
      res.status(500).json({ error: 'Failed to reset sample data.' });
    }
  });

  // LOGS: Fetch & clear SQL query execution history
  app.get('/api/logs', (req, res) => {
    try {
      const op = typeof req.query.operation === 'string' ? req.query.operation : undefined;
      res.json({ logs: listQueryLogs(op) });
    } catch (err) {
      console.error('GET /api/logs error:', err);
      res.status(500).json({ error: 'Failed to load SQL logs.' });
    }
  });

  app.delete('/api/logs', (_req, res) => {
    try {
      clearQueryLogs();
      res.json({ cleared: true });
    } catch (err) {
      console.error('DELETE /api/logs error:', err);
      res.status(500).json({ error: 'Failed to clear SQL logs.' });
    }
  });

  // SCHEMA: Inspect SQLite table definitions and row counts
  app.get('/api/schema', (_req, res) => {
    try {
      res.json(getSchemaInfo());
    } catch (err) {
      console.error('GET /api/schema error:', err);
      res.status(500).json({ error: 'Failed to read database schema.' });
    }
  });

  // GROUP MEMBERS: Read & update 5-student presentation team
  app.get('/api/group', (_req, res) => {
    try {
      res.json({ members: listGroupMembers() });
    } catch (err) {
      console.error('GET /api/group error:', err);
      res.status(500).json({ error: 'Failed to load group members.' });
    }
  });

  app.put('/api/group', (req, res) => {
    const rawMembers = (req.body as { members?: unknown })?.members;
    if (!Array.isArray(rawMembers) || rawMembers.length !== 5) {
      res.status(400).json({ error: 'Exactly 5 group member entries are required.' });
      return;
    }

    const cleaned: Array<{ slot_number: number; member_name: string; roll_number: string; role: string }> = [];
    for (let i = 0; i < rawMembers.length; i++) {
      const item = rawMembers[i] as Record<string, unknown>;
      const slot = Number(item?.slot_number);
      const name = typeof item?.member_name === 'string' ? item.member_name.trim().slice(0, 80) : '';
      const roll = typeof item?.roll_number === 'string' ? item.roll_number.trim().slice(0, 30) : '';
      const role = typeof item?.role === 'string' ? item.role.trim().slice(0, 80) : '';
      if (!Number.isInteger(slot) || slot < 1 || slot > 5 || !name || !roll || !role) {
        res.status(400).json({ error: `Invalid details for group member ${i + 1}.` });
        return;
      }
      cleaned.push({ slot_number: slot, member_name: name, roll_number: roll, role });
    }

    try {
      const members = saveGroupMembers(cleaned);
      res.json({ members });
    } catch (err) {
      console.error('PUT /api/group error:', err);
      res.status(500).json({ error: 'Failed to save group members.' });
    }
  });

  // Vite dev middleware or static dist serving
  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`CampusLedger DBMS server listening on http://localhost:${PORT}`);
  });
}

startServer();
