import assert from "node:assert/strict";
import { test } from "node:test";
import {
  holidayClassDays,
  mapLegacyPayment,
  mergePresentDates,
  attachMissingPresentDates,
  attachFeeMonthDays,
  groupCardsByCalendarMonth,
  monthCardsFromCalendar,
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

test("an unpaid fee month still keeps its attendance dates", () => {
  const cards = paymentCardsFromSlots(
    [
      {
        slot: 3,
        year: 2026,
        month: 12,
        days: ["2026-12-11", "2026-12-18"],
        paid: false,
        payment_id: null,
        paid_on: null,
        amount: null,
      },
    ],
    "monthly",
    1500,
  );
  assert.equal(cards.length, 1);
  assert.equal(cards[0]?.status, "due");
  assert.equal(cards[0]?.amountLkr, 1500);
  assert.deepEqual(cards[0]?.dates, ["2026-12-11", "2026-12-18"]);
});

test("calendar months keep attendance with that month payment", () => {
  const cards = monthCardsFromCalendar(
    ["2026-12-04", "2026-12-11"],
    [
      {
        id: 9,
        slot: 1,
        year: 2026,
        month: 12,
        amountLkr: 1500,
        status: "paid",
        paidOn: "2026-12-11",
        dates: ["2026-12-04"],
        billingPeriod: "weekly",
        payments: [{ id: 9, slot: 1, amountLkr: 1500, status: "paid", paidOn: "2026-12-11", dates: ["2026-12-04"] }],
      },
    ],
  );
  assert.equal(cards.length, 1);
  assert.equal(cards[0]?.paidOn, "2026-12-11");
  assert.deepEqual(cards[0]?.dates, ["2026-12-04", "2026-12-11"]);
});

test("present dates missing from a payment still stay on the student page", () => {
  const cards = attachMissingPresentDates(
    [
      {
        id: 49,
        slot: 2,
        year: 2026,
        month: 12,
        amountLkr: 1500,
        status: "paid",
        paidOn: "2026-12-11",
        dates: ["2026-10-30"],
        billingPeriod: "monthly",
        payments: [{ id: 49, slot: 2, amountLkr: 1500, status: "paid", paidOn: "2026-12-11", dates: ["2026-10-30"] }],
      },
    ],
    ["2026-10-30", "2026-12-18"],
    "monthly",
    1500,
  );
  assert.equal(cards.some((card) => card.dates.includes("2026-12-18")), true);
});

test("two payments in the same calendar month stay with that month attendance", () => {
  const cards = groupCardsByCalendarMonth(
    [
      {
        id: 50,
        slot: 3,
        year: 2026,
        month: 12,
        amountLkr: 1500,
        status: "paid",
        paidOn: "2026-12-11",
        dates: [],
        billingPeriod: "weekly",
        payments: [{ id: 50, slot: 3, amountLkr: 1500, status: "paid", paidOn: "2026-12-11", dates: ["2026-12-11", "2026-12-18"] }],
      },
      {
        id: 49,
        slot: 2,
        year: 2026,
        month: 12,
        amountLkr: 1500,
        status: "paid",
        paidOn: "2026-12-11",
        dates: ["2026-12-04", "2026-12-11", "2026-12-18"],
        billingPeriod: "weekly",
        payments: [{ id: 49, slot: 2, amountLkr: 1500, status: "paid", paidOn: "2026-12-11", dates: ["2026-12-04"] }],
      },
    ],
    1500,
  );
  assert.equal(cards.length, 1);
  assert.deepEqual(cards[0]?.dates, ["2026-12-04", "2026-12-11", "2026-12-18"]);
  assert.deepEqual(
    cards[0]?.payments.map((payment) => payment.id).sort((left, right) => left - right),
    [49, 50],
  );
  assert.deepEqual(
    cards[0]?.payments.map((payment) => payment.slot).sort((left, right) => left - right),
    [2, 3],
  );
});

test("two december fee months keep their own slots and class days", () => {
  const cards = groupCardsByCalendarMonth(
    paymentCardsFromSlots(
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
      "weekly",
      1500,
    ),
    1500,
  );
  assert.equal(cards.length, 1);
  const december = cards[0];
  assert.equal(december?.payments.length, 2);
  const feeMonth2 = december?.payments.find((payment) => payment.id === 49);
  const feeMonth3 = december?.payments.find((payment) => payment.id === 50);
  assert.equal(feeMonth2?.slot, 2);
  assert.equal(feeMonth3?.slot, 3);
  assert.deepEqual(feeMonth2?.dates, ["2026-10-30", "2026-11-06", "2026-11-27", "2026-12-04"]);
  assert.deepEqual(feeMonth3?.dates, ["2026-12-11", "2026-12-18"]);
  assert.equal(feeMonth2?.paidOn, "2026-12-11");
  assert.equal(feeMonth3?.paidOn, "2026-12-11");
});

test("two calendar-month payments show the class days for each fee month", () => {
  const cards = attachFeeMonthDays(
    [
      {
        id: 49,
        slot: 2,
        year: 2026,
        month: 12,
        amountLkr: 3000,
        status: "paid",
        paidOn: "2026-12-11",
        dates: ["2026-12-04", "2026-12-11", "2026-12-18"],
        billingPeriod: "weekly",
        payments: [
          { id: 49, slot: 2, amountLkr: 1500, status: "paid", paidOn: "2026-12-11", dates: ["2026-12-04", "2026-12-11", "2026-12-18"] },
          { id: 50, slot: 3, amountLkr: 1500, status: "paid", paidOn: "2026-12-11", dates: [] },
        ],
      },
    ],
    ["2026-10-02", "2026-10-09", "2026-10-16", "2026-10-23", "2026-10-30", "2026-11-06", "2026-11-27", "2026-12-04", "2026-12-11", "2026-12-18"],
  );
  assert.deepEqual(cards[0]?.payments.find((payment) => payment.slot === 2)?.dates, [
    "2026-10-30",
    "2026-11-06",
    "2026-11-27",
    "2026-12-04",
  ]);
  assert.deepEqual(cards[0]?.payments.find((payment) => payment.slot === 3)?.dates, [
    "2026-12-11",
    "2026-12-18",
  ]);
});

test("a student can keep more than one phone number", () => {
  assert.deepEqual(parsePhoneNumbers("0771234567\n0710001111, 0771234567"), [
    "0771234567",
    "0710001111",
  ]);
});
