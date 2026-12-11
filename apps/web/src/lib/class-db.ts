import { DatabaseSync } from "node:sqlite";
import { cache } from "react";
import { createServiceClient } from "@ict/core/server";

export type BillingPeriod = "monthly" | "weekly" | "daily";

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

export type ClassRow = {
  id: number;
  name: string;
  monthly_fee: number;
  billing_period: BillingPeriod;
  active: number;
  created_at: string;
};

export type StudentRow = {
  id: number;
  class_id: number;
  name: string;
  phone: string | null;
  active: number;
  created_at: string;
};

export type PaymentRow = {
  id: number;
  student_id: number;
  student_name: string;
  year: number;
  month: number;
  week: number;
  slot: number;
  amount: number;
  paid_on: string;
  note: string | null;
};

export type ClassHolidayRow = {
  id: number;
  class_id: number;
  year: number;
  week: number;
  holiday_on: string | null;
  note: string | null;
};

function asInt(value: unknown): number {
  if (value === true) return 1;
  if (value === false) return 0;
  const n = Number(value);
  return Number.isFinite(n) ? n : 0;
}

function asText(value: unknown): string {
  return value == null ? "" : String(value);
}

async function openDb(): Promise<DatabaseSync> {
  const service = createServiceClient();
  if (!service) throw new Error("Supabase is not configured.");

  const [classes, students, payments, attendance, holidays] = await Promise.all([
    service.from("classes").select("id,name,monthly_fee,billing_period,created_at"),
    service.from("students").select("id,class_id,name,phone,active,created_at"),
    service.from("payments").select("id,student_id,student_name,year,month,week,slot,amount,paid_on,note"),
    service.from("attendance").select("id,student_id,year,week,attended,attended_on"),
    service.from("class_holidays").select("id,class_id,year,week,holiday_on,note"),
  ]);
  for (const result of [classes, students, payments, attendance, holidays]) {
    if (result.error) throw new Error(result.error.message);
  }

  const db = new DatabaseSync(":memory:");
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
      created_at TEXT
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
  for (const row of classes.data ?? []) {
    const storedName = asText(row.name);
    insertClass.run(
      row.id,
      classDisplayName(storedName),
      asInt(row.monthly_fee),
      row.billing_period,
      classIsActive(storedName) ? 1 : 0,
      asText(row.created_at),
    );
  }
  const insertStudent = db.prepare(
    "INSERT INTO students (id, class_id, name, phone, active, created_at) VALUES (?, ?, ?, ?, ?, ?)",
  );
  for (const row of students.data ?? []) {
    insertStudent.run(
      row.id,
      row.class_id,
      row.name,
      row.phone,
      asInt(row.active),
      asText(row.created_at),
    );
  }
  const insertPayment = db.prepare(
    "INSERT INTO payments (id, student_id, student_name, year, month, week, slot, amount, paid_on, note) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
  );
  for (const row of payments.data ?? []) {
    insertPayment.run(
      row.id,
      row.student_id,
      asText(row.student_name),
      asInt(row.year),
      asInt(row.month),
      asInt(row.week),
      asInt(row.slot),
      asInt(row.amount),
      asText(row.paid_on),
      row.note,
    );
  }
  const insertAttendance = db.prepare(
    "INSERT INTO attendance (id, student_id, year, week, attended, attended_on) VALUES (?, ?, ?, ?, ?, ?)",
  );
  for (const row of attendance.data ?? []) {
    insertAttendance.run(
      row.id,
      row.student_id,
      asInt(row.year),
      asInt(row.week),
      asInt(row.attended),
      asText(row.attended_on),
    );
  }
  const insertHoliday = db.prepare(
    "INSERT INTO class_holidays (id, class_id, year, week, holiday_on, note) VALUES (?, ?, ?, ?, ?, ?)",
  );
  for (const row of holidays.data ?? []) {
    insertHoliday.run(row.id, row.class_id, asInt(row.year), asInt(row.week), row.holiday_on, row.note);
  }

  return db;
}

const getDb = cache(openDb);

export async function sqlAll<T>(query: string, args: unknown[] = []): Promise<T[]> {
  const db = await getDb();
  return db.prepare(query).all(...(args as never[])) as T[];
}

export async function sqlGet<T>(query: string, args: unknown[] = []): Promise<T | undefined> {
  const db = await getDb();
  return db.prepare(query).get(...(args as never[])) as T | undefined;
}
