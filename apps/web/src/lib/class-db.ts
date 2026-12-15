import { DatabaseSync } from "node:sqlite";
import { cache } from "react";
import { createServiceClient } from "@ict/core/server";
import {
  fillClassMirror,
  selectLegacyRows,
  type LegacyQueryError,
} from "./class-legacy";

export {
  INACTIVE_CLASS_PREFIX,
  classDisplayName,
  classIsActive,
  classStoredName,
} from "./class-legacy";

export type BillingPeriod = "monthly" | "weekly" | "daily";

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

function legacyError(error: {
  message: string;
  details?: string | null;
  hint?: string | null;
  code?: string | null;
}): LegacyQueryError {
  return error;
}

async function openDb(): Promise<DatabaseSync> {
  const service = createServiceClient();
  if (!service) throw new Error("Supabase is not configured.");

  const readTable = (table: string, columns: string[]) =>
    selectLegacyRows(async (selected) => {
      const result = await service.from(table).select(selected.join(","));
      return {
        data: result.data,
        error: result.error ? legacyError(result.error) : null,
      };
    }, columns);

  const [classes, students, payments, attendance, holidays] = await Promise.all([
    readTable("classes", ["id", "name", "monthly_fee", "billing_period", "created_at"]),
    readTable("students", ["id", "class_id", "name", "phone", "active", "created_at"]),
    readTable("payments", [
      "id",
      "student_id",
      "student_name",
      "year",
      "month",
      "week",
      "slot",
      "amount",
      "paid_on",
      "note",
    ]),
    readTable("attendance", ["id", "student_id", "year", "week", "attended", "attended_on"]),
    readTable("class_holidays", ["id", "class_id", "year", "week", "holiday_on", "note"]),
  ]);

  const db = new DatabaseSync(":memory:");
  fillClassMirror(db, { classes, students, payments, attendance, holidays });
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
