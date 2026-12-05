import Database from 'better-sqlite3';
import fs from 'node:fs';
import path from 'node:path';

export type StudentStatus = 'Active' | 'On Hold' | 'Graduated';
export type SqlOperation = 'SELECT' | 'INSERT' | 'UPDATE' | 'DELETE';

export interface StudentRecord {
  id: number;
  roll_number: string;
  full_name: string;
  email: string;
  department: string;
  course: string;
  semester: number;
  gpa: number;
  status: StudentStatus;
  created_at: string;
  updated_at: string;
}

export interface QueryLogEntry {
  id: number;
  operation: SqlOperation;
  sql_statement: string;
  parameters: string;
  rows_affected: number;
  duration_ms: number;
  summary: string;
  executed_at: string;
}

export interface GroupMemberRecord {
  id: number;
  slot_number: number;
  member_name: string;
  roll_number: string;
  role: string;
  updated_at: string;
}

export interface RegistryStats {
  totalStudents: number;
  activeCount: number;
  onHoldCount: number;
  graduatedCount: number;
  averageGpa: number;
  departmentCount: number;
}

const dataDir = path.resolve(process.cwd(), 'data');
if (!fs.existsSync(dataDir)) {
  fs.mkdirSync(dataDir, { recursive: true });
}

const dbPath = path.join(dataDir, 'campus_ledger.sqlite');
const db = new Database(dbPath);
db.pragma('journal_mode = WAL');
db.pragma('foreign_keys = ON');

db.exec(`
  CREATE TABLE IF NOT EXISTS app_meta (
    meta_key TEXT PRIMARY KEY,
    meta_value TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS students (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    roll_number TEXT NOT NULL UNIQUE,
    full_name TEXT NOT NULL,
    email TEXT NOT NULL UNIQUE,
    department TEXT NOT NULL,
    course TEXT NOT NULL,
    semester INTEGER NOT NULL CHECK (semester >= 1 AND semester <= 8),
    gpa REAL NOT NULL CHECK (gpa >= 0.0 AND gpa <= 10.0),
    status TEXT NOT NULL CHECK (status IN ('Active', 'On Hold', 'Graduated')),
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    updated_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS query_logs (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    operation TEXT NOT NULL CHECK (operation IN ('SELECT', 'INSERT', 'UPDATE', 'DELETE')),
    sql_statement TEXT NOT NULL,
    parameters TEXT NOT NULL,
    rows_affected INTEGER NOT NULL DEFAULT 0,
    duration_ms REAL NOT NULL DEFAULT 0,
    summary TEXT NOT NULL,
    executed_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS group_members (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    slot_number INTEGER NOT NULL UNIQUE CHECK (slot_number >= 1 AND slot_number <= 5),
    member_name TEXT NOT NULL,
    roll_number TEXT NOT NULL,
    role TEXT NOT NULL,
    updated_at TEXT NOT NULL DEFAULT (datetime('now'))
  );
`);

const SAMPLE_STUDENTS: Array<Omit<StudentRecord, 'id' | 'created_at' | 'updated_at'>> = [
  {
    roll_number: 'CS2026-001',
    full_name: 'Aarav Sharma',
    email: 'aarav.sharma@campus.edu',
    department: 'Computer Science',
    course: 'Database Management Systems',
    semester: 4,
    gpa: 9.15,
    status: 'Active',
  },
  {
    roll_number: 'CS2026-004',
    full_name: 'Diya Patel',
    email: 'diya.patel@campus.edu',
    department: 'Computer Science',
    course: 'Distributed Systems',
    semester: 6,
    gpa: 9.42,
    status: 'Active',
  },
  {
    roll_number: 'DS2026-012',
    full_name: 'Rohan Kulkarni',
    email: 'rohan.kulkarni@campus.edu',
    department: 'Data Science',
    course: 'Data Warehousing & Mining',
    semester: 5,
    gpa: 8.76,
    status: 'Active',
  },
  {
    roll_number: 'IT2026-018',
    full_name: 'Meera Nair',
    email: 'meera.nair@campus.edu',
    department: 'Information Technology',
    course: 'Database Management Systems',
    semester: 4,
    gpa: 8.94,
    status: 'Active',
  },
  {
    roll_number: 'CS2026-023',
    full_name: 'Kabir Verma',
    email: 'kabir.verma@campus.edu',
    department: 'Computer Science',
    course: 'Operating Systems',
    semester: 5,
    gpa: 7.85,
    status: 'On Hold',
  },
  {
    roll_number: 'DS2026-029',
    full_name: 'Ananya Iyer',
    email: 'ananya.iyer@campus.edu',
    department: 'Data Science',
    course: 'Applied Machine Learning',
    semester: 7,
    gpa: 9.61,
    status: 'Active',
  },
  {
    roll_number: 'IT2025-041',
    full_name: 'Vikram Deshmukh',
    email: 'vikram.deshmukh@campus.edu',
    department: 'Information Technology',
    course: 'Cloud Infrastructure',
    semester: 8,
    gpa: 8.58,
    status: 'Graduated',
  },
  {
    roll_number: 'EC2026-007',
    full_name: 'Sneha Joshi',
    email: 'sneha.joshi@campus.edu',
    department: 'Electronics & Computing',
    course: 'Embedded Databases',
    semester: 3,
    gpa: 8.32,
    status: 'Active',
  },
];

const DEFAULT_GROUP_MEMBERS: Array<{ slot_number: number; member_name: string; roll_number: string; role: string }> = [
  { slot_number: 1, member_name: 'Student Member 1', roll_number: 'ROLL-01', role: 'Schema & SQLite Design' },
  { slot_number: 2, member_name: 'Student Member 2', roll_number: 'ROLL-02', role: 'Backend API & Validation' },
  { slot_number: 3, member_name: 'Student Member 3', roll_number: 'ROLL-03', role: 'CRUD Table Interface' },
  { slot_number: 4, member_name: 'Student Member 4', roll_number: 'ROLL-04', role: 'Live SQL Query Inspector' },
  { slot_number: 5, member_name: 'Student Member 5', roll_number: 'ROLL-05', role: 'Testing & Final Report' },
];

export function seedInitialData(): void {
  const seededRow = db
    .prepare("SELECT meta_value FROM app_meta WHERE meta_key = 'initial_seed_done'")
    .get() as { meta_value: string } | undefined;

  if (!seededRow) {
    const insertStudent = db.prepare(`
      INSERT INTO students (roll_number, full_name, email, department, course, semester, gpa, status)
      VALUES (@roll_number, @full_name, @email, @department, @course, @semester, @gpa, @status)
    `);
    const seedTx = db.transaction(() => {
      for (const student of SAMPLE_STUDENTS) {
        insertStudent.run(student);
      }
      db.prepare("INSERT OR REPLACE INTO app_meta (meta_key, meta_value) VALUES ('initial_seed_done', '1')").run();
    });
    seedTx();
  }

  const memberCount = (db.prepare('SELECT COUNT(*) as count FROM group_members').get() as { count: number }).count;
  if (memberCount === 0) {
    const insertMember = db.prepare(`
      INSERT INTO group_members (slot_number, member_name, roll_number, role)
      VALUES (@slot_number, @member_name, @roll_number, @role)
    `);
    const memberTx = db.transaction(() => {
      for (const member of DEFAULT_GROUP_MEMBERS) {
        insertMember.run(member);
      }
    });
    memberTx();
  }
}

seedInitialData();

function recordQueryLog(
  operation: SqlOperation,
  sqlStatement: string,
  params: unknown,
  rowsAffected: number,
  durationMs: number,
  summary: string
): QueryLogEntry {
  const cleanSql = sqlStatement.replace(/\s+/g, ' ').trim();
  const serializedParams = JSON.stringify(params ?? []);
  const roundedDuration = Math.round(durationMs * 100) / 100;

  const info = db
    .prepare(
      `INSERT INTO query_logs (operation, sql_statement, parameters, rows_affected, duration_ms, summary)
       VALUES (?, ?, ?, ?, ?, ?)`
    )
    .run(operation, cleanSql, serializedParams, rowsAffected, roundedDuration, summary);

  db.prepare(
    `DELETE FROM query_logs WHERE id NOT IN (SELECT id FROM query_logs ORDER BY id DESC LIMIT 120)`
  ).run();

  return db
    .prepare('SELECT * FROM query_logs WHERE id = ?')
    .get(info.lastInsertRowid) as QueryLogEntry;
}

const SORT_COLUMNS: Record<string, string> = {
  id: 'id',
  roll_number: 'roll_number',
  full_name: 'full_name',
  department: 'department',
  course: 'course',
  semester: 'semester',
  gpa: 'gpa',
  status: 'status',
  updated_at: 'updated_at',
};

export interface ListStudentsQuery {
  search?: string;
  department?: string;
  status?: string;
  sortBy?: string;
  sortDir?: string;
  logQuery?: boolean;
}

export function listStudents(query: ListStudentsQuery): {
  students: StudentRecord[];
  stats: RegistryStats;
  departments: string[];
  logEntry: QueryLogEntry | null;
} {
  const conditions: string[] = [];
  const params: Array<string | number> = [];

  const search = typeof query.search === 'string' ? query.search.trim() : '';
  if (search) {
    conditions.push('(roll_number LIKE ? OR full_name LIKE ? OR email LIKE ? OR course LIKE ?)');
    const pattern = `%${search}%`;
    params.push(pattern, pattern, pattern, pattern);
  }

  const department = typeof query.department === 'string' ? query.department.trim() : '';
  if (department && department !== 'All') {
    conditions.push('department = ?');
    params.push(department);
  }

  const status = typeof query.status === 'string' ? query.status.trim() : '';
  if (status && status !== 'All') {
    conditions.push('status = ?');
    params.push(status);
  }

  const sortCol = SORT_COLUMNS[query.sortBy ?? ''] ?? 'id';
  const sortDir = query.sortDir?.toUpperCase() === 'ASC' ? 'ASC' : 'DESC';

  const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
  const sql = `SELECT * FROM students ${whereClause} ORDER BY ${sortCol} ${sortDir}`;

  const startedAt = performance.now();
  const students = db.prepare(sql).all(...params) as StudentRecord[];
  const durationMs = performance.now() - startedAt;

  const statsRow = db
    .prepare(
      `SELECT
        COUNT(*) AS totalStudents,
        COALESCE(SUM(CASE WHEN status = 'Active' THEN 1 ELSE 0 END), 0) AS activeCount,
        COALESCE(SUM(CASE WHEN status = 'On Hold' THEN 1 ELSE 0 END), 0) AS onHoldCount,
        COALESCE(SUM(CASE WHEN status = 'Graduated' THEN 1 ELSE 0 END), 0) AS graduatedCount,
        COALESCE(ROUND(AVG(gpa), 2), 0) AS averageGpa,
        COUNT(DISTINCT department) AS departmentCount
       FROM students`
    )
    .get() as RegistryStats;

  const deptRows = db
    .prepare('SELECT DISTINCT department FROM students ORDER BY department ASC')
    .all() as Array<{ department: string }>;

  let logEntry: QueryLogEntry | null = null;
  if (query.logQuery !== false) {
    const filterSummary =
      conditions.length > 0 ? `Read ${students.length} matching student record(s)` : `Read all ${students.length} student record(s)`;
    logEntry = recordQueryLog('SELECT', sql, params, students.length, durationMs, filterSummary);
  }

  return {
    students,
    stats: statsRow,
    departments: deptRows.map((d) => d.department),
    logEntry,
  };
}

export interface StudentPayload {
  roll_number: string;
  full_name: string;
  email: string;
  department: string;
  course: string;
  semester: number;
  gpa: number;
  status: StudentStatus;
}

export function createStudent(payload: StudentPayload): {
  student: StudentRecord;
  logEntry: QueryLogEntry;
} {
  const sql = `
    INSERT INTO students (roll_number, full_name, email, department, course, semester, gpa, status)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `;
  const params = [
    payload.roll_number,
    payload.full_name,
    payload.email,
    payload.department,
    payload.course,
    payload.semester,
    payload.gpa,
    payload.status,
  ];

  const startedAt = performance.now();
  const info = db.prepare(sql).run(...params);
  const durationMs = performance.now() - startedAt;

  const student = db
    .prepare('SELECT * FROM students WHERE id = ?')
    .get(info.lastInsertRowid) as StudentRecord;

  const logEntry = recordQueryLog(
    'INSERT',
    sql,
    params,
    info.changes,
    durationMs,
    `Inserted ${student.roll_number} (${student.full_name})`
  );

  return { student, logEntry };
}

export function updateStudent(
  id: number,
  payload: StudentPayload
): {
  student: StudentRecord | null;
  logEntry: QueryLogEntry | null;
} {
  const existing = db.prepare('SELECT id FROM students WHERE id = ?').get(id);
  if (!existing) {
    return { student: null, logEntry: null };
  }

  const sql = `
    UPDATE students
    SET roll_number = ?, full_name = ?, email = ?, department = ?, course = ?, semester = ?, gpa = ?, status = ?, updated_at = datetime('now')
    WHERE id = ?
  `;
  const params = [
    payload.roll_number,
    payload.full_name,
    payload.email,
    payload.department,
    payload.course,
    payload.semester,
    payload.gpa,
    payload.status,
    id,
  ];

  const startedAt = performance.now();
  const info = db.prepare(sql).run(...params);
  const durationMs = performance.now() - startedAt;

  const student = db.prepare('SELECT * FROM students WHERE id = ?').get(id) as StudentRecord;

  const logEntry = recordQueryLog(
    'UPDATE',
    sql,
    params,
    info.changes,
    durationMs,
    `Updated ${student.roll_number} (${student.full_name})`
  );

  return { student, logEntry };
}

export function deleteStudent(id: number): {
  deleted: StudentRecord | null;
  logEntry: QueryLogEntry | null;
} {
  const existing = db.prepare('SELECT * FROM students WHERE id = ?').get(id) as StudentRecord | undefined;
  if (!existing) {
    return { deleted: null, logEntry: null };
  }

  const sql = 'DELETE FROM students WHERE id = ?';
  const params = [id];

  const startedAt = performance.now();
  const info = db.prepare(sql).run(id);
  const durationMs = performance.now() - startedAt;

  const logEntry = recordQueryLog(
    'DELETE',
    sql,
    params,
    info.changes,
    durationMs,
    `Deleted ${existing.roll_number} (${existing.full_name})`
  );

  return { deleted: existing, logEntry };
}

export function resetSampleData(): {
  count: number;
  logEntry: QueryLogEntry;
} {
  const startedAt = performance.now();
  const insertStmt = db.prepare(`
    INSERT INTO students (roll_number, full_name, email, department, course, semester, gpa, status)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `);

  const tx = db.transaction(() => {
    db.prepare('DELETE FROM students').run();
    for (const s of SAMPLE_STUDENTS) {
      insertStmt.run(s.roll_number, s.full_name, s.email, s.department, s.course, s.semester, s.gpa, s.status);
    }
    db.prepare("INSERT OR REPLACE INTO app_meta (meta_key, meta_value) VALUES ('initial_seed_done', '1')").run();
  });
  tx();
  const durationMs = performance.now() - startedAt;

  const logEntry = recordQueryLog(
    'INSERT',
    'DELETE FROM students; INSERT INTO students (roll_number, full_name, email, department, course, semester, gpa, status) VALUES (...8 sample rows...)',
    ['8 sample records'],
    SAMPLE_STUDENTS.length,
    durationMs,
    `Reset database with ${SAMPLE_STUDENTS.length} sample records`
  );

  return { count: SAMPLE_STUDENTS.length, logEntry };
}

export function listQueryLogs(operationFilter?: string): QueryLogEntry[] {
  const allowedOps = new Set(['SELECT', 'INSERT', 'UPDATE', 'DELETE']);
  if (operationFilter && allowedOps.has(operationFilter)) {
    return db
      .prepare('SELECT * FROM query_logs WHERE operation = ? ORDER BY id DESC LIMIT 100')
      .all(operationFilter) as QueryLogEntry[];
  }
  return db.prepare('SELECT * FROM query_logs ORDER BY id DESC LIMIT 100').all() as QueryLogEntry[];
}

export function clearQueryLogs(): void {
  db.prepare('DELETE FROM query_logs').run();
}

export function getSchemaInfo() {
  const studentColumns = db.prepare('PRAGMA table_info(students)').all();
  const logColumns = db.prepare('PRAGMA table_info(query_logs)').all();
  const studentIndexes = db.prepare('PRAGMA index_list(students)').all();
  const rowCounts = {
    students: (db.prepare('SELECT COUNT(*) as count FROM students').get() as { count: number }).count,
    query_logs: (db.prepare('SELECT COUNT(*) as count FROM query_logs').get() as { count: number }).count,
    group_members: (db.prepare('SELECT COUNT(*) as count FROM group_members').get() as { count: number }).count,
  };

  return {
    engine: 'SQLite 3 (WAL mode)',
    databaseFile: 'data/campus_ledger.sqlite',
    rowCounts,
    tables: [
      {
        name: 'students',
        description: 'Primary relational table storing student academic enrollments and status.',
        columns: studentColumns,
        indexes: studentIndexes,
        ddl: `CREATE TABLE students (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  roll_number TEXT NOT NULL UNIQUE,
  full_name TEXT NOT NULL,
  email TEXT NOT NULL UNIQUE,
  department TEXT NOT NULL,
  course TEXT NOT NULL,
  semester INTEGER NOT NULL CHECK (semester BETWEEN 1 AND 8),
  gpa REAL NOT NULL CHECK (gpa BETWEEN 0.0 AND 10.0),
  status TEXT NOT NULL CHECK (status IN ('Active', 'On Hold', 'Graduated')),
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);`,
      },
      {
        name: 'query_logs',
        description: 'Audit log capturing every CRUD SQL statement, bound parameters, and timing.',
        columns: logColumns,
        indexes: [],
        ddl: `CREATE TABLE query_logs (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  operation TEXT NOT NULL CHECK (operation IN ('SELECT', 'INSERT', 'UPDATE', 'DELETE')),
  sql_statement TEXT NOT NULL,
  parameters TEXT NOT NULL,
  rows_affected INTEGER NOT NULL DEFAULT 0,
  duration_ms REAL NOT NULL DEFAULT 0,
  summary TEXT NOT NULL,
  executed_at TEXT NOT NULL DEFAULT (datetime('now'))
);`,
      },
    ],
  };
}

export function listGroupMembers(): GroupMemberRecord[] {
  return db.prepare('SELECT * FROM group_members ORDER BY slot_number ASC').all() as GroupMemberRecord[];
}

export function saveGroupMembers(
  members: Array<{ slot_number: number; member_name: string; roll_number: string; role: string }>
): GroupMemberRecord[] {
  const updateStmt = db.prepare(`
    UPDATE group_members
    SET member_name = ?, roll_number = ?, role = ?, updated_at = datetime('now')
    WHERE slot_number = ?
  `);

  const tx = db.transaction(() => {
    for (const m of members) {
      updateStmt.run(m.member_name, m.roll_number, m.role, m.slot_number);
    }
  });
  tx();

  return listGroupMembers();
}
