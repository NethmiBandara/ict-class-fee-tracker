export type StudentPaymentView = {
  id: number;
  period: string;
  amountLkr: number;
  status: "due" | "paid";
  paidOn: string | null;
  note: string | null;
};

export type HolidayDay = {
  classDate: string;
  kind: "holiday";
  note: string | null;
};

export type LegacyPaymentRow = {
  id: number;
  year: number;
  month: number;
  amount: number;
  paid_on: string | null;
  note: string | null;
};

export type LegacyHolidayRow = {
  year: number;
  week: number;
  holiday_on: string | null;
  note: string | null;
};

function normalizeStudentNumber(value: string): string {
  return value.toUpperCase().replace(/[^A-Z0-9]/g, "");
}

/** Teacher class records use the numeric student id that matches the IT or ICT number. */
export function legacyStudentId(studentCode: string): number | null {
  const match = /^(ICT|IT)(\d{1,4})$/.exec(normalizeStudentNumber(studentCode));
  if (!match) return null;
  const value = Number(match[2]);
  return value >= 1 ? value : null;
}

function getISOWeekMonday(year: number, week: number): Date {
  const jan4 = new Date(Date.UTC(year, 0, 4));
  const day = jan4.getUTCDay() || 7;
  const mondayWeek1 = new Date(jan4);
  mondayWeek1.setUTCDate(jan4.getUTCDate() - day + 1);
  const monday = new Date(mondayWeek1);
  monday.setUTCDate(mondayWeek1.getUTCDate() + (week - 1) * 7);
  return monday;
}

export function paymentPeriod(year: number, month: number): string | null {
  if (!Number.isInteger(year) || !Number.isInteger(month) || month < 1 || month > 12) {
    return null;
  }
  return `${year}-${String(month).padStart(2, "0")}`;
}

export function mapLegacyPayment(row: LegacyPaymentRow): StudentPaymentView | null {
  const period = paymentPeriod(Number(row.year), Number(row.month));
  const amount = Number(row.amount);
  if (!period || !Number.isFinite(amount) || !Number.isInteger(row.id)) return null;
  return {
    id: row.id,
    period,
    amountLkr: amount,
    status: "paid",
    paidOn: row.paid_on,
    note: row.note,
  };
}

function isoDate(date: Date): string {
  return date.toISOString().slice(0, 10);
}

export function holidayClassDays(rows: LegacyHolidayRow[]): HolidayDay[] {
  const days: HolidayDay[] = [];
  const seen = new Set<string>();
  for (const row of rows) {
    if (row.holiday_on && /^\d{4}-\d{2}-\d{2}$/.test(row.holiday_on)) {
      if (seen.has(row.holiday_on)) continue;
      seen.add(row.holiday_on);
      days.push({ classDate: row.holiday_on, kind: "holiday", note: row.note });
      continue;
    }
    if (!Number.isInteger(row.year) || !Number.isInteger(row.week) || row.week < 1 || row.week > 53) {
      continue;
    }
    const monday = getISOWeekMonday(row.year, row.week);
    for (let offset = 0; offset < 7; offset += 1) {
      const date = new Date(monday);
      date.setUTCDate(monday.getUTCDate() + offset);
      const classDate = isoDate(date);
      if (seen.has(classDate)) continue;
      seen.add(classDate);
      days.push({ classDate, kind: "holiday", note: row.note });
    }
  }
  return days;
}

export function mergePresentDates(teacherDates: string[], checkInDates: string[]): string[] {
  return [...new Set([...teacherDates, ...checkInDates].filter((date) => /^\d{4}-\d{2}-\d{2}$/.test(date)))];
}
