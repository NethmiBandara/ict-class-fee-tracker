import type { DatabaseSync } from "node:sqlite";

/** Stored at the start of classes.name. The visible name stays the same. */
export const INACTIVE_CLASS_PREFIX = "§ ";

export function classIsActive(storedName: string): boolean {
  return !storedName.startsWith(INACTIVE_CLASS_PREFIX);
}

export function classDisplayName(storedName: string): string {
  return classIsActive(storedName)
    ? storedName
    : storedName.slice(INACTIVE_CLASS_PREFIX.length);
}

export function classStoredName(displayName: string, active: boolean): string {
  const clean = classDisplayName(displayName.trim());
  return active ? clean : `${INACTIVE_CLASS_PREFIX}${clean}`;
}

export type LegacyQueryError = {
  message?: string;
  details?: string | null;
  hint?: string | null;
  code?: string | null;
};

export type LegacyQuery = (
  columns: string[],
) => Promise<{ data: unknown[] | null; error: LegacyQueryError | null }>;

type MirrorDb = Pick<DatabaseSync, "exec" | "prepare">;

export type LegacyTables = {
  classes: Record<string, unknown>[];
  students: Record<string, unknown>[];
  payments: Record<string, unknown>[];
  attendance: Record<string, unknown>[];
  holidays: Record<string, unknown>[];
};

export function legacyErrorText(error: LegacyQueryError): string {
  return [error.message, error.details, error.hint].filter(Boolean).join(" ");
}

export function missingColumnName(message: string): string | null {
  const postgrest = /could not find the '([^']+)' column/i.exec(message);
  if (postgrest?.[1]) return postgrest[1].split(".").pop() || null;
  const quoted = /column "([^"]+)"/i.exec(message);
  if (quoted?.[1]) return quoted[1].split(".").pop() || null;
  const plain = /column ([\w.]+) does not exist/i.exec(message);
  if (plain?.[1]) return plain[1].split(".").pop() || null;
  return null;
}

export function isMissingTableError(error: LegacyQueryError): boolean {
  const text = legacyErrorText(error);
  if (missingColumnName(text)) return false;
  if (error.code === "PGRST205") return true;
  return /could not find the table|relation ["'][\w.]+["'] does not exist/i.test(text);
}

function asRows(data: unknown[] | null): Record<string, unknown>[] {
  return (data ?? []).flatMap((row) =>
    row && typeof row === "object" ? [row as Record<string, unknown>] : [],
  );
}

/** Read a legacy table, dropping columns the live database does not have. */
export async function selectLegacyRows(
  query: LegacyQuery,
  columns: string[],
): Promise<Record<string, unknown>[]> {
  const wanted = [...columns];
  const dropped = new Set<string>();
  for (;;) {
    if (wanted.length === 0) return [];
    const result = await query(wanted);
    if (!result.error) return asRows(result.data);
    const text = legacyErrorText(result.error);
    if (isMissingTableError(result.error)) return [];
    const missing = missingColumnName(text);
    if (!missing || !wanted.includes(missing) || dropped.has(missing)) {
      throw new Error(text || "The class data could not be read.");
    }
    dropped.add(missing);
    wanted.splice(wanted.indexOf(missing), 1);
  }
}

function asInt(value: unknown, fallback = 0): number {
  if (value === true) return 1;
  if (value === false || value == null) return fallback;
  const n = Number(value);
  return Number.isFinite(n) ? Math.trunc(n) : fallback;
}

function asText(value: unknown): string {
  return value == null ? "" : String(value);
}

function nullableText(value: unknown): string | null {
  return value == null ? null : String(value);
}

function rowId(value: unknown): number | null {
  const id = Number(value);
  return Number.isInteger(id) && id > 0 ? id : null;
}

function studentActive(value: unknown): number {
  if (value == null) return 1;
  return asInt(value) ? 1 : 0;
}

function remember(insert: () => void) {
  try {
    insert();
  } catch {
    // A duplicate id stays in Supabase. Skip only this in-memory copy.
  }
}

export function fillClassMirror(db: MirrorDb, tables: LegacyTables) {
  db.exec(`
    CREATE TABLE classes (
      id INTEGER PRIMARY KEY,
      name TEXT,
      monthly_fee INTEGER,
      billing_period TEXT,
      active INTEGER,
      created_at TEXT
    );
    CREATE TABLE students (
      id INTEGER PRIMARY KEY,
      class_id INTEGER,
      name TEXT,
      phone TEXT,
      active INTEGER,
      created_at TEXT,
      login_code TEXT
    );
    CREATE TABLE payments (
      id INTEGER PRIMARY KEY,
      student_id INTEGER,
      student_name TEXT,
      year INTEGER,
      month INTEGER,
      week INTEGER,
      slot INTEGER,
      amount INTEGER,
      paid_on TEXT,
      note TEXT
    );
    CREATE TABLE attendance (
      id INTEGER PRIMARY KEY,
      student_id INTEGER,
      year INTEGER,
      week INTEGER,
      attended INTEGER,
      attended_on TEXT
    );
    CREATE TABLE class_holidays (
      id INTEGER PRIMARY KEY,
      class_id INTEGER,
      year INTEGER,
      week INTEGER,
      holiday_on TEXT,
      note TEXT
    );
  `);

  const insertClass = db.prepare(
    "INSERT INTO classes (id, name, monthly_fee, billing_period, active, created_at) VALUES (?, ?, ?, ?, ?, ?)",
  );
  for (const row of tables.classes) {
    const id = rowId(row.id);
    if (!id) continue;
    const storedName = asText(row.name);
    remember(() =>
      insertClass.run(
        id,
        classDisplayName(storedName),
        asInt(row.monthly_fee),
        asText(row.billing_period) || "monthly",
        classIsActive(storedName) ? 1 : 0,
        asText(row.created_at),
      ),
    );
  }

  const insertStudent = db.prepare(
    "INSERT INTO students (id, class_id, name, phone, active, created_at, login_code) VALUES (?, ?, ?, ?, ?, ?, ?)",
  );
  for (const row of tables.students) {
    const id = rowId(row.id);
    if (!id) continue;
    remember(() =>
      insertStudent.run(
        id,
        asInt(row.class_id),
        asText(row.name),
        nullableText(row.phone),
        studentActive(row.active),
        asText(row.created_at),
        asText(row.login_code),
      ),
    );
  }

  const insertPayment = db.prepare(
    "INSERT INTO payments (id, student_id, student_name, year, month, week, slot, amount, paid_on, note) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
  );
  for (const row of tables.payments) {
    const id = rowId(row.id);
    if (!id) continue;
    remember(() =>
      insertPayment.run(
        id,
        asInt(row.student_id),
        asText(row.student_name),
        asInt(row.year),
        asInt(row.month),
        asInt(row.week),
        asInt(row.slot),
        asInt(row.amount),
        asText(row.paid_on),
        nullableText(row.note),
      ),
    );
  }

  const insertAttendance = db.prepare(
    "INSERT INTO attendance (id, student_id, year, week, attended, attended_on) VALUES (?, ?, ?, ?, ?, ?)",
  );
  for (const row of tables.attendance) {
    const id = rowId(row.id);
    if (!id) continue;
    remember(() =>
      insertAttendance.run(
        id,
        asInt(row.student_id),
        asInt(row.year),
        asInt(row.week),
        asInt(row.attended),
        asText(row.attended_on),
      ),
    );
  }

  const insertHoliday = db.prepare(
    "INSERT INTO class_holidays (id, class_id, year, week, holiday_on, note) VALUES (?, ?, ?, ?, ?, ?)",
  );
  for (const row of tables.holidays) {
    const id = rowId(row.id);
    if (!id) continue;
    remember(() =>
      insertHoliday.run(
        id,
        asInt(row.class_id),
        asInt(row.year),
        asInt(row.week),
        nullableText(row.holiday_on),
        nullableText(row.note),
      ),
    );
  }
}
