import assert from "node:assert/strict";
import { test } from "node:test";
import {
  holidayClassDays,
  mapLegacyPayment,
  mergePresentDates,
  parsePhoneNumbers,
  paymentCardsFromSlots,
  paymentPeriod,
  uniquePaymentRows,
} from "./student-record.ts";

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

test("two fee-month payments keep their own attendance dates", () => {
  const cards = paymentCardsFromSlots(
    [
      {
        slot: 2,
        year: 2026,
        month: 12,
        days: ["2026-10-30", "2026-11-06", "2026-11-27", "2026-12-04"],
        paid: true,
        payment_id: 49,
        paid_on: "2026-12-11",
        amount: 1500,
      },
      {
        slot: 3,
        year: 2026,
        month: 12,
        days: ["2026-12-11", "2026-12-18"],
        paid: true,
        payment_id: 50,
        paid_on: "2026-12-11",
        amount: 1500,
      },
    ],
    "monthly",
  );
  assert.equal(cards.length, 2);
  assert.deepEqual(
    cards.find((card) => card.id === 49)?.dates,
    ["2026-10-30", "2026-11-06", "2026-11-27", "2026-12-04"],
  );
  assert.deepEqual(cards.find((card) => card.id === 50)?.dates, ["2026-12-11", "2026-12-18"]);
});

test("a repeated payment row is shown once", () => {
  const rows = uniquePaymentRows([
    { id: 49, year: 2026, month: 12, week: 0, slot: 2, amount: 1500, paid_on: "2026-12-11" },
    { id: 49, year: 2026, month: 12, week: 0, slot: 2, amount: 1500, paid_on: "2026-12-11" },
    { id: 50, year: 2026, month: 12, week: 0, slot: 3, amount: 1500, paid_on: "2026-12-11" },
  ]);
  assert.deepEqual(
    rows.map((row) => row.id),
    [49, 50],
  );
});

test("a student can keep more than one phone number", () => {
  assert.deepEqual(parsePhoneNumbers("0771234567\n0710001111, 0771234567"), [
    "0771234567",
    "0710001111",
  ]);
});
