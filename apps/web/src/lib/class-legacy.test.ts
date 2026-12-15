import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { test } from "node:test";
import {
  fillClassMirror,
  missingColumnName,
  selectLegacyRows,
} from "./class-legacy.ts";

test("a missing column name is read from the database error", () => {
  assert.equal(
    missingColumnName(
      "Could not find the 'photo_path' column of 'profiles' in the schema cache",
    ),
    "photo_path",
  );
  assert.equal(
    missingColumnName("Could not find the 'slot' column of 'payments' in the schema cache"),
    "slot",
  );
  assert.equal(missingColumnName('column "payments.slot" does not exist'), "slot");
  assert.equal(missingColumnName("column payments.attended_on does not exist"), "attended_on");
  assert.equal(missingColumnName("permission denied for table payments"), null);
});

test("a missing column is skipped and the other rows stay", async () => {
  const payments = [
    { id: 1, student_id: 6, student_name: "A", year: 2026, month: 12, week: 0, amount: 4000, paid_on: "2026-12-01", note: null },
    { id: 2, student_id: 7, student_name: "B", year: 2026, month: 11, week: 0, amount: 4000, paid_on: "2026-11-01", note: "kept" },
  ];
  let calls = 0;
  const rows = await selectLegacyRows(async (columns) => {
    calls += 1;
    if (columns.includes("slot")) {
      return {
        data: null,
        error: { message: "Could not find the 'slot' column of 'payments' in the schema cache", code: "PGRST204" },
      };
    }
    assert.deepEqual(columns.includes("amount"), true);
    return { data: payments, error: null };
  }, ["id", "student_id", "student_name", "year", "month", "week", "slot", "amount", "paid_on", "note"]);

  assert.equal(calls, 2);
  assert.equal(rows.length, 2);
  assert.equal(rows[0]?.id, 1);
  assert.equal(rows[1]?.amount, 4000);
});

test("a missing holiday table does not wipe payments or attendance", async () => {
  const holidays = await selectLegacyRows(async () => {
    return {
      data: null,
      error: {
        message: "Could not find the table 'public.class_holidays' in the schema cache",
        code: "PGRST205",
      },
    };
  }, ["id", "class_id", "year", "week", "holiday_on", "note"]);
  assert.deepEqual(holidays, []);

  await assert.rejects(
    () =>
      selectLegacyRows(async () => {
        return { data: null, error: { message: "permission denied for table payments" } };
      }, ["id", "amount"]),
    /permission denied/,
  );
});

test("class 6 still opens when the photo column, fee slot, and holiday table are absent", () => {
  const db = new DatabaseSync(":memory:");
  fillClassMirror(db, {
    classes: [
      {
        id: 6,
        name: "§ Saturday class",
        monthly_fee: 4000,
        created_at: "2026-01-01",
      },
    ],
    students: [
      { id: 10, class_id: 6, name: "Student", phone: null, created_at: "2026-01-01" },
    ],
    payments: [
      { id: 21, student_id: 10, student_name: "Student", year: 2026, month: 12, week: 0, amount: 4000, paid_on: "2026-12-01", note: null },
      { id: 22, student_id: 10, student_name: "Student", year: 2026, month: 11, week: 0, amount: 4000, paid_on: "2026-11-01", note: null },
    ],
    attendance: [
      { id: 31, student_id: 10, year: 2026, week: 49, attended: 1, attended_on: "2026-12-01" },
      { id: 32, student_id: 10, year: 2026, week: 48, attended: 1 },
    ],
    holidays: [],
  });

  const cls = db.prepare("SELECT * FROM classes WHERE id = ?").get(6) as {
    name: string;
    active: number;
    billing_period: string;
  };
  assert.equal(cls.name, "Saturday class");
  assert.equal(cls.active, 0);
  assert.equal(cls.billing_period, "monthly");

  const students = db
    .prepare(
      `SELECT s.id, s.active
       FROM students s
       JOIN classes c ON c.id = s.class_id
       WHERE s.class_id = ? AND s.active = 1`,
    )
    .all(6) as Array<{ id: number; active: number }>;
  assert.equal(students.length, 1);
  assert.equal(students[0]?.id, 10);
  assert.equal(students[0]?.active, 1);
  const count = (table: string) =>
    (db.prepare(`SELECT COUNT(*) AS n FROM ${table}`).get() as { n: number }).n;
  assert.equal(count("payments"), 2);
  assert.equal(count("attendance"), 2);
  assert.equal(count("class_holidays"), 0);
  db.close();
});
