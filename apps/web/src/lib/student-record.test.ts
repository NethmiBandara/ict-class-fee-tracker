import assert from "node:assert/strict";
import { test } from "node:test";
import {
  holidayClassDays,
  legacyStudentId,
  mapLegacyPayment,
  mergePresentDates,
  paymentPeriod,
} from "./student-record.ts";

test("a student number maps to the teacher class student id", () => {
  assert.equal(legacyStudentId("IT001"), 1);
  assert.equal(legacyStudentId("IT23"), 23);
  assert.equal(legacyStudentId("IT023"), 23);
  assert.equal(legacyStudentId("ICT001"), 1);
  assert.equal(legacyStudentId("nope"), null);
});

test("teacher payments keep the paid month and amount", () => {
  assert.equal(paymentPeriod(2026, 12), "2026-12");
  assert.deepEqual(
    mapLegacyPayment({
      id: 9,
      year: 2026,
      month: 12,
      amount: 1500,
      paid_on: "2026-12-11",
      note: null,
    }),
    {
      id: 9,
      period: "2026-12",
      amountLkr: 1500,
      status: "paid",
      paidOn: "2026-12-11",
      note: null,
    },
  );
});

test("a week holiday covers that ISO week", () => {
  const days = holidayClassDays([{ year: 2026, week: 43, holiday_on: null, note: null }]);
  assert.equal(days.length, 7);
  assert.equal(days[0]?.classDate, "2026-10-19");
  assert.equal(days[6]?.classDate, "2026-10-25");
  assert.equal(days.every((day) => day.kind === "holiday"), true);
});

test("classroom check-in dates stay with the teacher present dates", () => {
  assert.deepEqual(
    mergePresentDates(["2026-12-09", "2026-11-18"], ["2026-12-09", "2026-12-24"]),
    ["2026-12-09", "2026-11-18", "2026-12-24"],
  );
});
