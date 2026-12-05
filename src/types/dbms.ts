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

export interface StudentFormValues {
  roll_number: string;
  full_name: string;
  email: string;
  department: string;
  course: string;
  semester: string;
  gpa: string;
  status: StudentStatus;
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

export interface RegistryStats {
  totalStudents: number;
  activeCount: number;
  onHoldCount: number;
  graduatedCount: number;
  averageGpa: number;
  departmentCount: number;
}

export interface GroupMemberRecord {
  id: number;
  slot_number: number;
  member_name: string;
  roll_number: string;
  role: string;
  updated_at: string;
}

export interface SchemaColumn {
  cid: number;
  name: string;
  type: string;
  notnull: number;
  dflt_value: string | null;
  pk: number;
}

export interface SchemaTable {
  name: string;
  description: string;
  columns: SchemaColumn[];
  indexes: Array<{ seq: number; name: string; unique: number }>;
  ddl: string;
}

export interface SchemaInfo {
  engine: string;
  databaseFile: string;
  rowCounts: {
    students: number;
    query_logs: number;
    group_members: number;
  };
  tables: SchemaTable[];
}
