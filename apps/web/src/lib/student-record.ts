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

export type StudentPaymentLine = {
  id: number;
  slot: number;
  amountLkr: number;
  status: "due" | "paid";
  paidOn: string | null;
  dates: string[];
};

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
  payments: StudentPaymentLine[];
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
  monthlyFee = 0,
): StudentPaymentCard[] {
  const cards: StudentPaymentCard[] = [];
  const seenPayments = new Set<number>();
  const seenSlots = new Set<string>();
  for (const slot of slots) {
    const slotKey = `${slot.year}-${slot.month}-${slot.slot}-${slot.days.join(",")}`;
    if (seenSlots.has(slotKey)) continue;
    if (slot.paid && slot.payment_id != null) {
      if (seenPayments.has(slot.payment_id)) continue;
      seenPayments.add(slot.payment_id);
    } else if (slot.days.length === 0) {
      continue;
    }
    seenSlots.add(slotKey);
    const paid = Boolean(slot.paid && slot.payment_id != null);
    const amountLkr = paid ? Number(slot.amount) || monthlyFee : monthlyFee;
    const status = paid ? "paid" : "due";
    const paidOn = paid ? slot.paid_on : null;
    const id = paid && slot.payment_id != null ? slot.payment_id : -(slot.slot || cards.length + 1);
    cards.push({
      id,
      slot: slot.slot,
      year: slot.year,
      month: slot.month,
      amountLkr,
      status,
      paidOn,
      dates: [...slot.days],
      billingPeriod,
      payments: [{ id, slot: slot.slot, amountLkr, status, paidOn, dates: [...slot.days] }],
    });
  }
  return cards.sort((left, right) => {
    if (right.year !== left.year) return right.year - left.year;
    if (right.month !== left.month) return right.month - left.month;
    if (right.slot !== left.slot) return right.slot - left.slot;
    return right.id - left.id;
  });
}

function monthKey(year: number, month: number): string {
  return `${year}-${String(month).padStart(2, "0")}`;
}

function cardPayments(card: StudentPaymentCard): StudentPaymentLine[] {
  if (card.payments?.length) {
    return card.payments.map((payment) => ({
      ...payment,
      slot: payment.slot ?? card.slot,
      dates: payment.dates?.length ? [...payment.dates] : [...card.dates],
    }));
  }
  return [{
    id: card.id,
    slot: card.slot,
    amountLkr: card.amountLkr,
    status: card.status,
    paidOn: card.paidOn,
    dates: [...card.dates],
  }];
}

export function groupCardsByCalendarMonth(
  cards: readonly StudentPaymentCard[],
  monthlyFee = 0,
): StudentPaymentCard[] {
  const months = new Map<string, StudentPaymentCard>();
  for (const card of cards) {
    const key = monthKey(card.year, card.month);
    const existing = months.get(key);
    if (!existing) {
      months.set(key, {
        ...card,
        dates: [...card.dates],
        payments: cardPayments(card).filter((payment) => payment.id > 0 || payment.status === "paid"),
        billingPeriod: "weekly",
      });
      continue;
    }
    for (const date of card.dates) {
      if (!existing.dates.includes(date)) existing.dates.push(date);
    }
    for (const payment of cardPayments(card)) {
      if (payment.id <= 0 && payment.status !== "paid") continue;
      if (existing.payments.some((item) => item.id === payment.id)) continue;
      existing.payments.push(payment);
    }
  }
  for (const card of months.values()) {
    card.dates.sort();
    if (card.payments.length === 0) {
      card.payments = [{
        id: card.id,
        slot: card.slot,
        amountLkr: monthlyFee || card.amountLkr,
        status: "due",
        paidOn: null,
        dates: [...card.dates],
      }];
    }
    const paid = card.payments.find((payment) => payment.status === "paid");
    card.status = paid ? "paid" : "due";
    card.paidOn = paid?.paidOn ?? null;
    card.amountLkr = card.payments.reduce((sum, payment) => sum + payment.amountLkr, 0);
    card.id = card.payments[0]?.id ?? card.id;
  }
  return [...months.values()].sort((left, right) => {
    if (right.year !== left.year) return right.year - left.year;
    if (right.month !== left.month) return right.month - left.month;
    return right.id - left.id;
  });
}

export function monthCardsFromCalendar(
  presentDates: readonly string[],
  payments: readonly StudentPaymentCard[],
  monthlyFee = 0,
): StudentPaymentCard[] {
  const months = new Map<string, StudentPaymentCard>();
  for (const payment of payments) {
    const key = monthKey(payment.year, payment.month);
    const existing = months.get(key);
    if (!existing) {
      months.set(key, {
        ...payment,
        dates: [...payment.dates],
        payments: cardPayments(payment),
      });
      continue;
    }
    for (const date of payment.dates) {
      if (!existing.dates.includes(date)) existing.dates.push(date);
    }
    for (const line of cardPayments(payment)) {
      if (existing.payments.some((item) => item.id === line.id)) continue;
      existing.payments.push(line);
    }
  }
  for (const date of presentDates) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) continue;
    const key = date.slice(0, 7);
    const existing = months.get(key);
    if (existing) {
      if (!existing.dates.includes(date)) existing.dates.push(date);
      continue;
    }
    const [year, month] = key.split("-").map(Number);
    const id = -(year * 100 + month);
    months.set(key, {
      id,
      slot: 0,
      year,
      month,
      amountLkr: monthlyFee,
      status: "due",
      paidOn: null,
      dates: [date],
      billingPeriod: "weekly",
      payments: [{ id, slot: 0, amountLkr: monthlyFee, status: "due", paidOn: null, dates: [date] }],
    });
  }
  for (const card of months.values()) {
    card.dates.sort();
    const paid = card.payments.find((payment) => payment.status === "paid");
    card.status = paid ? "paid" : "due";
    card.paidOn = paid?.paidOn ?? null;
    card.amountLkr = card.payments.reduce((sum, payment) => sum + payment.amountLkr, 0);
  }
  return [...months.values()].sort((left, right) => {
    if (right.year !== left.year) return right.year - left.year;
    if (right.month !== left.month) return right.month - left.month;
    return right.id - left.id;
  });
}

const DAYS_PER_FEE_MONTH = 4;

export function attachFeeMonthDays(
  cards: readonly StudentPaymentCard[],
  presentDates: readonly string[],
): StudentPaymentCard[] {
  const days = [...presentDates].filter((date) => /^\d{4}-\d{2}-\d{2}$/.test(date)).sort();
  const bySlot = new Map<number, string[]>();
  for (let index = 0, slot = 1; index < days.length; slot += 1) {
    bySlot.set(slot, days.slice(index, index + DAYS_PER_FEE_MONTH));
    index += DAYS_PER_FEE_MONTH;
  }
  return cards.map((card) => ({
    ...card,
    dates: [...card.dates],
    payments: cardPayments(card)
      .map((payment) => ({
        ...payment,
        dates: payment.slot > 0 && bySlot.has(payment.slot)
          ? [...(bySlot.get(payment.slot) ?? payment.dates)]
          : [...payment.dates],
      }))
      .sort((left, right) => left.slot - right.slot || left.id - right.id),
  }));
}

export function attachMissingPresentDates(
  cards: readonly StudentPaymentCard[],
  presentDates: readonly string[],
  billingPeriod: "monthly" | "weekly" | "daily",
  monthlyFee = 0,
): StudentPaymentCard[] {
  const shown = new Set(cards.flatMap((card) => card.dates));
  const missing = presentDates.filter((date) => /^\d{4}-\d{2}-\d{2}$/.test(date) && !shown.has(date)).sort();
  if (missing.length === 0) return [...cards];
  const last = missing[missing.length - 1] ?? "";
  const year = Number(last.slice(0, 4));
  const month = Number(last.slice(5, 7));
  return [
    {
      id: -999,
      slot: 0,
      year,
      month,
      amountLkr: monthlyFee,
      status: "due",
      paidOn: null,
      dates: missing,
      billingPeriod,
      payments: [{ id: -999, slot: 0, amountLkr: monthlyFee, status: "due", paidOn: null, dates: missing }],
    },
    ...cards,
  ];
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
