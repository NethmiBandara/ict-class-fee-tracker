import assert from "node:assert/strict";
import { test } from "node:test";
import { dayStatus, tallyAttendance } from "./attendance.ts";

test("a class day with no present mark is an absence", () => {
  const tally = tallyAttendance(
    [{ classDate: "2026-12-07", kind: "class" }],
    [],
    "2026-12-07",
  );
  assert.deepEqual(tally.absentDates, ["2026-12-07"]);
  assert.deepEqual(tally.presentDates, []);
});

test("holidays are not absences", () => {
  const tally = tallyAttendance(
    [
      { classDate: "2026-12-01", kind: "class" },
      { classDate: "2026-12-02", kind: "holiday" },
      { classDate: "2026-12-03", kind: "class" },
    ],
    ["2026-12-03"],
    "2026-12-07",
  );
  assert.deepEqual(tally.absentDates, ["2026-12-01"]);
  assert.deepEqual(tally.holidayDates, ["2026-12-02"]);
  assert.deepEqual(tally.presentDates, ["2026-12-03"]);
});

test("a future class day is not an absence yet", () => {
  const tally = tallyAttendance(
    [{ classDate: "2026-12-10", kind: "class" }],
    [],
    "2026-12-07",
  );
  assert.deepEqual(tally.absentDates, []);
});

test("a day that was never opened is not an absence", () => {
  const tally = tallyAttendance([], [], "2026-12-07");
  assert.deepEqual(tally.absentDates, []);
});

test("check-in still counts when the day row is missing", () => {
  const tally = tallyAttendance([], ["2026-12-07"], "2026-12-07");
  assert.deepEqual(tally.presentDates, ["2026-12-07"]);
  assert.deepEqual(tally.absentDates, []);
});

test("today stays not-opened until a present mark or an opened class day", () => {
  assert.equal(
    dayStatus({ kind: null, date: "2026-12-07", today: "2026-12-07", present: false }),
    "not-opened",
  );
  assert.equal(
    dayStatus({ kind: null, date: "2026-12-07", today: "2026-12-07", present: true }),
    "present",
  );
  assert.equal(
    dayStatus({ kind: "holiday", date: "2026-12-07", today: "2026-12-07", present: false }),
    "holiday",
  );
});
