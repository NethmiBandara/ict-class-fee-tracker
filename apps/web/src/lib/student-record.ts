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

export type StudentPaymentCard = {
  id: number;
  slot: number;
  year: number;
  month: number;
  amountLkr: number;
  status: "due" | "paid";
  paidOn: string | null;
  dates: string[];
  billingPeriod: "monthly" | "weekly" | "daily";
};

export type PaymentIdentity = {
  id: number;
  year: number;
  month: number;
  week: number;
  slot: number;
  amount: number;
  paid_on: string | null;
};

/** Keep every real payment. Drop only a second copy of the same row. */
export function uniquePaymentRows<T extends PaymentIdentity>(rows: readonly T[]): T[] {
  const seenIds = new Set<number>();
  const seenKeys = new Set<string>();
  const unique: T[] = [];
  for (const row of rows) {
    if (!Number.isInteger(row.id) || seenIds.has(row.id)) continue;
    const key = [row.year, row.month, row.week, row.slot, row.amount, row.paid_on ?? ""].join(":");
    if (seenKeys.has(key)) continue;
    seenIds.add(row.id);
    seenKeys.add(key);
    unique.push(row);
  }
  return unique;
}

export function paymentCardsFromSlots(
  slots: ReadonlyArray<{
    slot: number;
    year: number;
    month: number;
    days: string[];
    paid: boolean;
    payment_id: number | null;
    paid_on: string | null;
    amount: number | null;
  }>,
  billingPeriod: "monthly" | "weekly" | "daily",
): StudentPaymentCard[] {
  const cards: StudentPaymentCard[] = [];
  const seen = new Set<number>();
  for (const slot of slots) {
    if (!slot.paid || slot.payment_id == null || seen.has(slot.payment_id)) continue;
    seen.add(slot.payment_id);
    cards.push({
      id: slot.payment_id,
      slot: slot.slot,
      year: slot.year,
      month: slot.month,
      amountLkr: Number(slot.amount) || 0,
      status: "paid",
      paidOn: slot.paid_on,
      dates: [...slot.days],
      billingPeriod,
    });
  }
  return cards.sort((left, right) => {
    const paid = (right.paidOn ?? "").localeCompare(left.paidOn ?? "");
    if (paid) return paid;
    return right.id - left.id;
  });
}

export function parsePhoneNumbers(value: string): string[] {
  const phones: string[] = [];
  const seen = new Set<string>();
  for (const part of value.split(/[\n,;/|]+/)) {
    const phone = part.trim().replace(/\s+/g, " ");
    if (!phone) continue;
    const key = phone.replace(/[^\d+]/g, "");
    if (!key || seen.has(key)) continue;
    seen.add(key);
    phones.push(phone);
  }
  return phones;
}

export function formatPhoneNumbers(phones: readonly string[]): string {
  return phones.join(" · ");
}

export function isPhoneNumber(value: string): boolean {
  const digits = value.replace(/[^\d]/g, "");
  return digits.length >= 7 && digits.length <= 15 && value.length <= 24;
}

export function isSchoolName(value: string): boolean {
  return value.length === 0 || (value.length >= 2 && value.length <= 80);
}
