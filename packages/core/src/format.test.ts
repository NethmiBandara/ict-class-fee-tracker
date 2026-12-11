import assert from "node:assert/strict";
import { test } from "node:test";
import { datesInPeriod } from "./format.ts";

test("a payment month keeps only the attendance dates inside it", () => {
  const dates = ["2026-12-15", "2026-12-01", "2026-11-30", "2027-01-02"];
  assert.deepEqual(datesInPeriod(dates, "2026-12"), ["2026-12-15", "2026-12-01"]);
  assert.deepEqual(datesInPeriod(dates, "2026-11"), ["2026-11-30"]);
  assert.deepEqual(datesInPeriod(dates, "2026-13"), []);
  assert.deepEqual(datesInPeriod(dates, "December"), []);
});
