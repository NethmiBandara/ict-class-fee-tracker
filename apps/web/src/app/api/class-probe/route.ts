import { createServiceClient } from "@ict/core/server";
import { getClass, listStudentsByClass } from "@/lib/queries";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const SELECTS: Record<string, string> = {
  classes: "id,name,monthly_fee,billing_period,created_at",
  students: "id,class_id,name,phone,active,created_at",
  payments: "id,student_id,student_name,year,month,week,slot,amount,paid_on,note",
  attendance: "id,student_id,year,week,attended,attended_on",
  class_holidays: "id,class_id,year,week,holiday_on,note",
};

function messageOf(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

export async function GET() {
  const report: Record<string, unknown> = { node: process.version };

  try {
    const sqlite = await import("node:sqlite");
    report.sqliteExports = Object.keys(sqlite);
    const DatabaseSync = sqlite.DatabaseSync;
    if (typeof DatabaseSync !== "function") {
      report.sqlite = "DatabaseSync is missing";
    } else {
      const db = new DatabaseSync(":memory:");
      db.exec("CREATE TABLE t (id INTEGER PRIMARY KEY)");
      db.prepare("INSERT INTO t (id) VALUES (?)").run(1);
      report.sqlite = db.prepare("SELECT id FROM t").get();
      db.close();
    }
  } catch (error) {
    report.sqlite = messageOf(error);
  }

  const service = createServiceClient();
  if (!service) {
    report.client = "missing";
    return Response.json(report);
  }

  const tables: Record<string, unknown> = {};
  for (const [table, columns] of Object.entries(SELECTS)) {
    const result = await service.from(table).select(columns);
    tables[table] = result.error
      ? {
          message: result.error.message,
          code: result.error.code,
          details: result.error.details,
          hint: result.error.hint,
        }
      : { count: result.data?.length ?? 0 };
  }
  report.tables = tables;

  try {
    const cls = await getClass(6);
    report.class6 = cls
      ? { id: cls.id, active: cls.active, billing: cls.billing_period }
      : null;
  } catch (error) {
    report.class6 = messageOf(error);
  }

  try {
    const students = await listStudentsByClass(6, 2026, 12, 0, "2026-12-23");
    report.students = students.length;
  } catch (error) {
    report.students = messageOf(error);
  }

  return Response.json(report);
}
